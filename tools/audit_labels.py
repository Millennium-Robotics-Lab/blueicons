"""Trace the visible pixels of each published atlas crop to the client's named rectangles."""
from collections import Counter, defaultdict
import json
from pathlib import Path

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://prod-clientpatch.bluearchiveyostar.com/r98_m81s8lujoe758v7hx7q3/Android_PatchPack'


def read(path):
    return json.loads((ROOT / path).read_text())


def box(rect):
    x, y, w, h = rect
    return x, y, x + w, y + h


def opaque(image):
    return image.getchannel('A').point(lambda value: 255 if value >= 128 else 0)


def count(mask):
    return mask.histogram()[255]


def audit(crops):
    tables = read('sources/jp-atlas-sprites.json')
    rows = []
    for sheet, table in tables.items():
        atlas = Image.open(ROOT / 'atlas' / sheet).convert('RGBA')
        alpha = opaque(atlas)
        sprites = [(s, box(s['rect']), count(alpha.crop(box(s['rect'])))) for s in table['sprites']]
        for entry, source in crops[sheet]:
            x, y, w, h = source['rect']
            original = atlas.crop(box(source['rect']))
            with Image.open(ROOT / entry['file']) as file:
                image = file.convert('RGBA')
            if image.size != (w, h):
                # The exporter trims fully transparent borders before writing WebP.
                left, top, right, bottom = original.getchannel('A').getbbox()
                original = original.crop((left, top, right, bottom))
                x += left
                y += top
            assert original.size == image.size, entry['id']
            mask = opaque(image)
            for ch in 'RGBA':
                diff = ImageChops.difference(image.getchannel(ch), original.getchannel(ch))
                assert not ImageChops.multiply(diff, mask).getbbox(), entry['id']
            total = count(mask)
            assert total, entry['id']
            hits = []
            for sprite, (x1, y1, x2, y2), pixels in sprites:
                left, top = max(0, x1-x), max(0, y1-y)
                right, bottom = min(image.width, x2-x), min(image.height, y2-y)
                if left >= right or top >= bottom:
                    continue
                inside = count(mask.crop((left, top, right, bottom)))
                if inside:
                    hits.append(dict(sprite=sprite['name'], rect=sprite['rect'], sharedPixels=inside, spritePixels=pixels))
            hits.sort(key=lambda c: -c['sharedPixels'])
            outside = total - sum(hit['sharedPixels'] for hit in hits)
            assert outside == 0, 'Foreground must map to nonoverlapping client sprite rectangles'
            if len(hits) == 1:
                status = 'sprite' if hits[0]['sharedPixels'] == hits[0]['spritePixels'] else 'detail'
            else:
                status = 'mixed' if hits else 'unmatched'
            rows.append(dict(sheet=sheet, crop=source['rect'], file=entry['file'], previousLabel=source['name'],
                             originalId=source.get('publishedId', source['name']), status=status, visiblePixels=total, outsidePixels=outside, matches=hits))
    return rows


if __name__ == '__main__':
    crops = defaultdict(list)
    for entry in read('manifest.json'):
        for source in entry['sources']:
            if 'rect' in source:
                crops[Path(source['path']).name].append((entry, source))
    rows = audit(crops)
    assert len(rows) == sum(map(len, crops.values())) == len(read('sources/atlas-crops.json'))
    report = dict(catalog=BASE+'/BundlePackingInfo.json', alphaThreshold=128, decisions=rows)
    (ROOT / 'sources/label-audit.json').write_text(json.dumps(report, ensure_ascii=False, indent=1)+'\n')
    print(Counter(r['status'] for r in rows))
