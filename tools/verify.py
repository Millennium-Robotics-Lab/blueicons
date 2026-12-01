"""Verify published images, pixel deduplication, source coverage, and reference controls."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import xml.etree.ElementTree as ET

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def read(name):
    return json.loads((ROOT / name).read_text())


def verify():
    manifest = read('manifest.json')
    files, ids, hashes = set(), set(), set()
    jp, schale, crops = [], [], []
    atlas = Image.open(ROOT / 'atlas/Common.png').convert('RGBA')
    sprite = ET.parse(ROOT / 'vectors/sprite.svg')
    for e in manifest:
        path = e['file']
        assert path not in files and e['id'] not in ids, path
        files.add(path)
        ids.add(e['id'])
        with Image.open(ROOT / path) as f:
            im = f.convert('RGBA')
        assert im.size == (e['width'], e['height']) and im.getchannel('A').getbbox(), path
        im.paste((0, 0, 0, 0), mask=im.getchannel('A').point(lambda v: 255 if v == 0 else 0))
        sha = hashlib.sha256(f'{im.width}x{im.height}:'.encode() + im.tobytes()).hexdigest()
        assert sha == e['pixelHash'] and sha not in hashes, path
        hashes.add(sha)
        for s in e['sources']:
            if 'schale' in s:
                schale.extend(i['Id'] for i in s['items'])
            elif 'rect' in s:
                crops.append((s['path'], s['name']))
            else:
                jp.append(s['path'])
            if 'vector' in s:
                svg = ROOT / s['vector']
                ref = Image.open(ROOT / 'sources/reference' / (svg.stem + '.png')).convert('RGBA')
                x, y, w, h = s['rect']
                original = atlas.crop((x, y, x+w, y+h))
                assert ref.size == im.size == original.size
                for src, packed, restored in zip(ref.getdata(), original.getdata(), im.getdata()):
                    if src[3]:
                        assert src == packed == restored, s['name']
                assert ET.parse(svg).find('.//{*}path') is not None
                assert sprite.find(f".//*[@id='ba-{svg.stem}']") is not None
    assert files == {p.relative_to(ROOT).as_posix() for p in (ROOT / 'icons').rglob('*.webp')}
    assert Counter(jp) == Counter(p for p in read('sources/jp-selection.json') if '/atlas/' not in p)
    assert Counter(schale) == Counter(item['Id'] for item in read('sources/items.json'))
    assert len(crops) == len(read('sources/atlas-crops.json'))
    for e in read('sources/atlas-tree.json')['tree']:
        data = (ROOT / 'atlas' / e['path']).read_bytes()
        assert hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest() == e['sha']
    print(f'Verified {len(files)} unique images, {len(jp)} standalone JP sources, '
          f'{len(crops)} crops and {len(schale)} item records.')


if __name__ == '__main__':
    verify()
