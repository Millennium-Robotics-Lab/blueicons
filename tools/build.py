"""Build the static library from a JP repository checkout and a Schale item image directory."""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import re

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
REV = '2f55f4646d1d8deee083d75267cc6b439a9a0a3a'


def read(name):
    return json.loads((ROOT / 'sources' / name).read_text())


def slug(value):
    value = re.sub(r'([a-z0-9])([A-Z])', r'\1-\2', value)
    return re.sub(r'[^a-z0-9]+', '-', value.lower()).strip('-')


def family(path):
    groups = {
        '02_equipment': 'Equipment', '03_nonequipment': 'Item art',
        '04_weapon': 'Weapons', '08_lobbyillust': 'Lobby art', '40_gear': 'Equipment',
        '26_shopcontent': 'Shop goods', '43_emblem': 'Emblems', '44_stickergroup': 'Stickers',
        '11_schoolicon': 'Schools', '16_cafeitem': 'Furniture', '37_friends': 'Profile art',
        '49_sns': 'Profile art', '55_frame': 'Profile art', '03_emoticon': 'Emotes',
        '35_timeattack': 'Combat effects', '04_bufficon': 'Combat effects',
    }
    for part in path.parts:
        if part in groups:
            return groups[part]
    if 'skillicon' in str(path).lower():
        return 'Skills'
    if path.stem.lower().startswith('item_icon'):
        return 'Item art'
    return 'Interface assets'


def crops():
    by_sheet = defaultdict(list)
    for record in read('atlas-crops.json'):
        by_sheet[record['sheet']].append(record)
    for sheet, records in by_sheet.items():
        pixels = np.array(Image.open(ROOT / 'atlas' / sheet).convert('RGBA'))
        _, labels, stats, _ = cv2.connectedComponentsWithStats((pixels[:, :, 3] > 12).astype('uint8'))
        components = defaultdict(list)
        for i, stat in enumerate(stats[1:], 1):
            components[tuple(stat[:4])].append(i)
        for r in records:
            x, y, w, h = r['rect']
            data = pixels[y:y+h, x:x+w].copy()
            remove = [i for box in r['omit'] for i in components[tuple(box)]]
            data[np.isin(labels[y:y+h, x:x+w], remove)] = 0
            img = Image.fromarray(data)
            name = r.get('reference', r['name'])
            source = dict(path='uis/atlas/' + sheet, rect=r['rect'], motif=r['name'])
            if 'publishedId' in r:
                source['publishedId'] = r['publishedId']
            if 'reference' in r:
                img = Image.open(ROOT / 'sources/reference' / (name + '.png'))
                source['vector'] = 'vectors/icons/' + name + '.svg'
                # These reference files also preserve detached pieces from the same control.
                source['rect'] = reference_box(r['rect'], pixels, img)
            group = 'Emotes' if sheet == 'Emoji.png' else 'UI glyphs'
            yield img, slug(Path(sheet).stem) + '-' + name, r.get('group', group), source


def reference_box(rect, sheet, image):
    # Match opaque source pixels to place the previously traced control on its sheet.
    img = np.array(image.convert('RGBA'))
    opaque = (img[:, :, 3] > 127).astype('uint8')
    x0, y0, w, h = rect
    left, top = max(0, x0 - 70), max(0, y0 - 70)
    region = sheet[top:y0+h+70, left:x0+w+70, :3]
    scores = cv2.matchTemplate(region, img[:, :, :3], cv2.TM_SQDIFF, mask=opaque)
    y, x = np.unravel_index(np.nanargmin(scores), scores.shape)
    return [left + int(x), top + int(y), image.width, image.height]


def build(jp, items):
    entries = {}
    used_ids = set()

    def add(image, name, group, source):
        rgba = image.convert('RGBA')
        bounds = rgba.getchannel('A').getbbox()
        if not bounds:
            raise ValueError(f'Empty image {source}')
        arr = np.array(rgba.crop(bounds))
        arr[arr[:, :, 3] == 0] = 0
        height, width = arr.shape[:2]
        digest = hashlib.sha256(f'{width}x{height}:'.encode() + arr.tobytes()).hexdigest()
        source.update(name=name, group=group)
        if digest in entries:
            entries[digest]['sources'].append(source)
            return
        icon_id = name
        if icon_id in used_ids:
            icon_id += '-' + digest[:8]
        used_ids.add(icon_id)
        file_id = source.get('publishedId', icon_id)
        path = f'icons/{slug(group)}/{file_id}.webp'
        dest = ROOT / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(arr).save(dest, lossless=True, method=2)
        entries[digest] = dict(id=icon_id, group=group, file=path, width=width, height=height,
                               pixelHash=digest, sources=[source])

    for args in crops():
        add(*args)
    for key, vals in sorted(group_items().items()):
        with Image.open(items / (key + '.webp')) as image:
            add(image, slug(vals[0]['Name']) + '-' + str(vals[0]['Id']), 'Item art',
                dict(schale=key, items=vals))
    for path in read('jp-selection.json'):
        if path.startswith('uis/atlas/'):
            continue
        with Image.open(jp / path) as image:
            add(image, slug(Path(path).stem), family(Path(path)), dict(path=path))

    catalog = list(entries.values())
    (ROOT / 'manifest.json').write_text(json.dumps(catalog, ensure_ascii=False, indent=1))
    publish_index(catalog)


def publish_index(catalog):
    decisions = {(r['sheet'], tuple(r['crop'])): r for r in read('label-audit.json')['decisions']}
    index = []
    for entry in catalog:
        sources = entry['sources']
        names = {s['name'] for s in sources}
        names.update(i['Name'] for s in sources for i in s.get('items', []))
        trace = {}
        for source in sources:
            if 'rect' not in source:
                continue
            decision = decisions[Path(source['path']).name, tuple(source['rect'])]
            assert decision['file'] == entry['file'] and decision['previousLabel'] == source['name']
            sprite_names = [match['sprite'] for match in decision['matches']]
            names.update(sprite_names)
            if source is sources[0]:
                trace = dict(spriteNames=sprite_names, cropStatus=decision['status'])
        tags = ' '.join(sorted(names | {s.get('motif', '') for s in sources} |
                               {s.get('schale', '') for s in sources}))
        index.append(dict(**trace, id=entry['id'], file=entry['file'], tags=tags.strip(),
                          groups=sorted({s['group'] for s in sources}),
                          size=[entry['width'], entry['height']],
                          origins=[s.get('path') or 'Schale DB / ' + s['schale'] for s in sources],
                          vector=next((s['vector'] for s in sources if 'vector' in s), None)))
    css = [
        '.ba-icon { display:inline-block; width:1em; height:1em; vertical-align:-.125em; '
        'background:var(--ba-image) center / contain no-repeat; }',
        '.ba-icon.ba-mask { background:currentColor; mask:var(--ba-image) center / contain no-repeat; }',
    ]
    for entry in catalog:
        names = {s['name'] for s in entry['sources'] if s['group'] == 'UI glyphs'}
        names.update(s['publishedId'] for s in entry['sources'] if 'publishedId' in s and s['group'] == 'UI glyphs')
        for name in sorted(names):
            css.append(f'.ba-{name} {{ --ba-image:url("{entry["file"]}"); }}')
    (ROOT / 'icons.css').write_text('\n'.join(css) + '\n')
    atlas = [v['path'] for v in read('atlas-tree.json')['tree']]
    (ROOT / 'catalog.js').write_text('const icons = ' + json.dumps(index, ensure_ascii=False)
                                    + ';\nconst sheets = ' + json.dumps(atlas) + ';\n')
    print(len(catalog), 'unique images;', sum(len(e['sources']) for e in catalog), 'source records')
    print(Counter(e['group'] for e in catalog))


def group_items():
    result = defaultdict(list)
    for item in read('items.json'):
        result[item['Icon']].append(item)
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('jp', type=Path)
    parser.add_argument('items', type=Path)
    args = parser.parse_args()
    build(args.jp, args.items)
