"""Fetch pinned build inputs into a user-supplied cache. Uses standard HTTPS proxy variables."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import time
from urllib.parse import quote
from urllib.request import urlopen

SOURCES = Path(__file__).resolve().parents[1] / 'sources'
REV = '2f55f4646d1d8deee083d75267cc6b439a9a0a3a'


def digest(data, git_blob):
    if git_blob:
        return hashlib.sha1(f'blob {len(data)}\0'.encode() + data).hexdigest()
    return hashlib.sha256(data).hexdigest()


def fetch(task):
    url, path, expected, git_blob = task
    if path.is_file() and digest(path.read_bytes(), git_blob) == expected:
        return
    for attempt in range(4):
        try:
            with urlopen(url, timeout=45) as response:
                data = response.read()
            if digest(data, git_blob) != expected:
                raise ValueError(f'Content changed at {url}')
            path.parent.mkdir(parents=True, exist_ok=True)
            temp = path.with_suffix(path.suffix + '.part')
            temp.write_bytes(data)
            temp.replace(path)
            return
        except OSError:
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    args = parser.parse_args()
    jp = json.loads((SOURCES / 'jp-blobs.json').read_text())
    items = json.loads((SOURCES / 'item-hashes.json').read_text())
    tasks = [(f'https://raw.githubusercontent.com/benx1n/BAAssetBundlesJP-Assets/{REV}/' + quote(p),
              args.cache / 'jp' / p, sha, True) for p, sha in jp.items()]
    tasks.extend(('https://schaledb.com/images/item/icon/' + quote(key) + '.webp',
                  args.cache / 'items' / (key + '.webp'), sha, False) for key, sha in items.items())
    with ThreadPoolExecutor(max_workers=10) as pool:
        for _ in pool.map(fetch, tasks):
            pass


if __name__ == '__main__':
    main()
