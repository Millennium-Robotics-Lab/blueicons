# Blue Archive icon library

Browse the [hosted icon library](https://millennium-robotics-lab.github.io/blueicons/).

Open `index.html` to browse 7,255 reusable images offline. The gallery starts with 621 UI glyphs. Search by control, screen, source filename, or English item name. Each result includes its dimensions, HTML, and source files. On a web server, the image links download the files. When opened locally, they open the image in a new tab.

## Use an icon

Copy a WebP into your site. Set one dimension to preserve its proportions. Give an icon-only button an accessible name.

```html
<button aria-label="Open furniture">
  <img src="icons/ui-glyphs/common-furniture.webp" width="24" alt="">
</button>
```

For CSS classes, copy `icons.css` and the `icons/` directory together. The base class preserves the original colors. Add `ba-mask` to use the alpha silhouette in the current text color.

```html
<link rel="stylesheet" href="icons.css">
<span class="ba-icon ba-common-gifts" aria-hidden="true"></span>
```

The nine formation and café controls also have monochrome SVG adaptations. Copy `vectors/` to use individual SVGs, its own stylesheet, or the same-origin SVG sprite.

```html
<button aria-label="Open formation presets">
  <svg width="24" height="24" aria-hidden="true">
    <use href="vectors/sprite.svg#ba-formation-presets"></use>
  </svg>
</button>
```

## Coverage

| Audited input | Coverage |
| --- | ---: |
| PNG paths under the pinned JP repository’s `uis/` directory | 15,115 |
| Standalone JP files selected and packed | 5,116 |
| Complete source sheets included | 25 of 25 |
| Individually named crops from those sheets | 1,144 |
| English Schale DB item records | 1,126 |
| Distinct Schale DB item image keys included | 1,051 of 1,051 |
| Source images and crops before pixel deduplication | 7,311 |
| Unique WebP files | 7,255 |

The source sheets cover shared menus, combat, controllers, shops, events, raids, and minigames. The crops include 622 UI glyph records, 238 combat badges, 34 emotes, and 250 item illustrations. Two glyph records have identical pixels, leaving 621 unique images in the UI glyph collection.

The standalone selection includes files with `icon` in their names, skill and buff folders, school symbols, emoticons, combat styles, equipment, item art, furniture, and named button and arrow assets. The full subtree inventory is in `sources/jp-ui-paths.json`. The selected paths and Git blob hashes are in `sources/jp-selection.json` and `sources/jp-blobs.json`. These inventories describe the JP snapshot. Character portraits, backgrounds, and effects outside the selected paths can still contain visual symbols.

### Atlas label audit

The original extraction recorded crop rectangles, excluded components and visual labels. It did not record a justification for each visual identification. The retrospective audit reads the Japanese client’s serialized atlas tables for the same game version. The gallery now displays native sprite identifiers. Existing URLs, CSS classes and search aliases retain their published identifiers.

The audit compares each published crop with the sheet at its recorded coordinates. It checks all four channels for every crop pixel with alpha ≥ 128. A sprite match covers all of the native rectangle’s foreground pixels at that threshold. A detail covers a subset. A mixed crop intersects more than one named sprite. This establishes sprite membership, not a localized button name.

| Result | Crop records |
| --- | ---: |
| One sprite, full foreground | 1,061 |
| Detail of one sprite | 80 |
| Mixed crop with two named sprites | 3 |

Each [decision record](sources/label-audit.json) includes the previous label, original published ID, crop rectangle, matched client names and foreground counts. The [native tables](sources/jp-atlas-sprites.json) retain the bundle member names, SHA-256 hashes and 2,720 sprite rectangles across all 25 sheets.

Run `python tools/audit_labels.py` to recompute the decisions offline with Pillow. To re-extract the native tables, download the catalog and its two metadata packs into one directory. Install UnityPy 1.25.4 and run `python tools/extract_sprite_names.py /path/to/packs`. The extractor checks the pinned catalog hash and each pack’s size and CRC32. [Catalog](https://prod-clientpatch.bluearchiveyostar.com/r98_m81s8lujoe758v7hx7q3/Android_PatchPack/BundlePackingInfo.json) · [Atlas pack](https://prod-clientpatch.bluearchiveyostar.com/r98_m81s8lujoe758v7hx7q3/Android_PatchPack/FullPatch_148.zip) · [Prologue pack](https://prod-clientpatch.bluearchiveyostar.com/r98_m81s8lujoe758v7hx7q3/Android_PatchPack/FullPatch_Prologue_001.zip)

Every WebP preserves its source colors and aspect ratio. The builder trims transparent margins, normalizes hidden RGB, and hashes the dimensions and RGBA pixels. Exact matches share a file and retain their aliases. Different resolutions, tints, and antialiasing remain separate. Collection counts can overlap when multiple source collections reference the same pixels.

## Sources

Read the [About & credits page](https://millennium-robotics-lab.github.io/blueicons/about.html) for the artwork and data credits.

- The JP files come from game client version `1.75.479435`, commit `2f55f4646d1d8deee083d75267cc6b439a9a0a3a`. The repository contains extracted game artwork. [JP asset snapshot](https://github.com/benx1n/BAAssetBundlesJP-Assets/tree/2f55f4646d1d8deee083d75267cc6b439a9a0a3a/uis)
- The English Schale DB snapshot supplies item IDs, names, categories, and image keys. Each key maps to `https://schaledb.com/images/item/icon/{Icon}.webp`. The local source records preserve the mapping and the downloaded image hashes. [English item data](https://schaledb.com/data/en/items.json)
- The nine existing formation and café traces come from the earlier `blue-archive-icons` reference pack. The verifier compares every visible reference PNG pixel with its location in the pinned Common sheet. [Common sheet](https://github.com/benx1n/BAAssetBundlesJP-Assets/blob/2f55f4646d1d8deee083d75267cc6b439a9a0a3a/uis/atlas/Common.png)

This is an unofficial fan resource. Blue Archive artwork belongs to its respective rights holders.

## Verify or rebuild

Run these commands from the project root. Verification requires Python and Pillow. Rebuilding also requires NumPy and OpenCV. The shipped gallery has no runtime dependencies.

```sh
python tools/verify.py
python tools/fetch.py /path/to/cache
python tools/build.py /path/to/cache/jp /path/to/cache/items
python tools/verify.py
```

The fetcher verifies cached and downloaded sources. If Schale DB replaces an image, the fetcher reports the hash mismatch. The shipped output remains usable offline. The manifest records each file’s normalized pixel hash, dimensions, aliases, source path or item key, and atlas rectangle when applicable.

With Playwright and Chromium installed, run `node tools/verify-gallery.cjs` to test local browsing. Set `BLUE_TEST_URL` to the gallery URL to test downloads over HTTP. Set `CHROME_BIN` to select a system Chrome binary.
