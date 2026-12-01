"""Recover native atlas records from the pinned JP catalog and its two metadata packs."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile
from zlib import crc32

import UnityPy

ROOT = Path(__file__).resolve().parents[1]
CATALOG_HASH = '512d6788dc01768b0653caa3fb3699315eb4945eebdcba3f283afeccde515f20'


def extract(directory):
    data = (directory / 'BundlePackingInfo.json').read_bytes()
    assert hashlib.sha256(data).hexdigest() == CATALOG_HASH
    packs = {record['PackName']: record for record in json.loads(data)['FullPatchPacks']}
    tables = {}
    for name in ['FullPatch_148.zip', 'FullPatch_Prologue_001.zip']:
        pack = directory / name
        assert pack.stat().st_size == packs[name]['PackSize']
        assert crc32(pack.read_bytes()) == packs[name]['Crc']
        with ZipFile(pack) as archive:
            for member in archive.namelist():
                if 'uis-atlas' not in member or '-materials-' in member or '-textures-' in member:
                    continue
                blob = archive.read(member)
                for obj in UnityPy.load(blob).objects:
                    if obj.type.name != 'MonoBehaviour':
                        continue
                    tree = obj.read_typetree()
                    if 'mSprites' not in tree:
                        continue
                    sheet = tree['m_Name'] + '.png'
                    assert sheet not in tables
                    sprites = [dict(name=r['name'], rect=[r[k] for k in ('x','y','width','height')])
                               for r in tree['mSprites']]
                    tables[sheet] = dict(pack=name, member=member, sha256=hashlib.sha256(blob).hexdigest(),
                                         sprites=sprites)
    assert set(tables) == {p.name for p in (ROOT / 'atlas').glob('*.png')}
    return tables


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pack_directory', type=Path)
    tables = extract(parser.parse_args().pack_directory)
    (ROOT / 'sources/jp-atlas-sprites.json').write_text(json.dumps(tables, indent=1)+'\n')
