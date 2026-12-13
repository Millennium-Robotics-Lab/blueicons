'use strict';
const byId = id => document.getElementById(id);
const collection = byId('collection');
const query = byId('query');
const grid = byId('grid');
const gallery = grid.closest('main');
const dialog = byId('details');
// Tabs can still have the pagination markup during a Pages deployment.
const oldPager = document.querySelector('nav[aria-label="Result pages"]');
const emptyMessage = byId('empty') || document.createElement('p');
if (oldPager) {
  emptyMessage.id = 'empty';
  emptyMessage.textContent = 'No matches. Try another search or collection.';
  oldPager.replaceWith(emptyMessage);
}
const batchSize = 72;
const groups = [...new Set(icons.flatMap(icon => icon.groups))].sort();
const atlasGroup = 'Source sheets';
const all = 'All icons';
for (const group of ['UI glyphs', ...groups.filter(name => name !== 'UI glyphs'), all, atlasGroup]) {
  collection.add(new Option(group));
}
const atlasIcons = sheets.map(sheet => ({
  id: sheet.slice(0, -4), file: 'atlas/' + sheet, groups: [atlasGroup],
  tags: sheet, origins: ['uis/atlas/' + sheet]
}));
const categoryButtons = new Map();
for (const label of [all, 'UI glyphs', ...groups.filter(g => g !== 'UI glyphs'), atlasGroup]) {
  const button = document.createElement('button');
  const total = label === atlasGroup ? sheets.length : label === all ? icons.length :
    icons.filter(icon => icon.groups.includes(label)).length;
  const count = document.createElement('small');
  count.textContent = total.toLocaleString();
  button.append(label, count);
  button.onclick = () => { collection.value = label; filter(); };
  byId('categories').append(button);
  categoryButtons.set(label, button);
}
// Reviewed against the seven exported JP images. The anniversary badges identify the editions.
// Character references: https://logos.fandom.com/wiki/Blue_Archive/Icons
// Fifth anniversary icon change: https://www.youtube.com/watch?v=ByxsLHLbq7g
const appIconCaptions = new Map([
  ['app-icon-shiroko', 'Shiroko app icon'],
  ['app-icon-shiroko-old', 'Arona app icon (1st anniversary)'],
  ['app-icon-shiroko-2nd', 'Shiroko*Terror app icon (2nd anniversary)'],
  ['app-icon-shiroko-3rd', 'Hina app icon (3rd anniversary)'],
  ['app-icon-shiroko-4th', 'Seia app icon (4th anniversary)'],
  ['app-icon-shiroko-5th', 'Kei app icon (5th anniversary)'],
  ['app-icon-shiroko-r62', 'Shiroko app icon (Railgun collaboration)'],
]);
const normalized = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');
for (const icon of [...icons, ...atlasIcons]) {
  const sprite = icon.spriteNames?.[0];
  if (sprite) {
    const words = sprite.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replaceAll('_', ' ');
    icon.label = icon.cropStatus === 'mixed' ? 'Mixed sprite crop' :
      words + (icon.cropStatus === 'detail' ? ' (detail)' : '');
  }
  if (appIconCaptions.has(icon.id)) {
    icon.label = appIconCaptions.get(icon.id);
    icon.search = normalized(icon.label);
  } else {
    icon.search = normalized([icon.id, icon.tags, icon.label, ...icon.origins].join(' '));
  }
}
const common = icon => icon.id.startsWith('common-') && icon.groups.includes('UI glyphs');
icons.sort((a, b) => Number(common(b)) - Number(common(a)) || a.id.localeCompare(b.id, 'en'));
let matches = [];
const moreResults = new IntersectionObserver(entries => {
  if (entries.some(entry => entry.isIntersecting && entry.target === grid.lastElementChild)) {
    appendBatch();
  }
}, {root: gallery, rootMargin: '0px 0px 400px 0px'});

function filter() {
  moreResults.disconnect();
  grid.replaceChildren();
  gallery.scrollTo(0, 0);
  const group = collection.value;
  byId('active-group').textContent = group;
  for (const [label, button] of categoryButtons) {
    button.setAttribute('aria-pressed', String(label === group));
  }
  const tokens = normalized(query.value).trim().split(/\s+/);
  const source = group === atlasGroup ? atlasIcons : icons;
  matches = source.filter(icon =>
    (group === all || icon.groups.includes(group)) && tokens.every(t => icon.search.includes(t))
  );
  byId('count').textContent = matches.length.toLocaleString() + ' ' +
    (collection.value === atlasGroup ? 'sheets' : 'icons');
  emptyMessage.hidden = matches.length > 0;
  appendBatch();
}

function appendBatch() {
  moreResults.disconnect();
  const start = grid.childElementCount;
  const batch = document.createDocumentFragment();
  for (const icon of matches.slice(start, start + batchSize)) {
    const button = document.createElement('button');
    button.className = 'card' + (icon.size ? '' : ' atlas');
    const thumb = document.createElement('span');
    thumb.className = 'thumb';
    const image = new Image();
    image.alt = '';
    image.loading = 'lazy';
    image.src = icon.file;
    thumb.append(image);
    const caption = document.createElement('span');
    caption.className = 'caption';
    const label = icon.id.replace(/^common-/, '').replaceAll('-', ' ');
    caption.textContent = icon.label || label[0].toUpperCase() + label.slice(1);
    button.title = icon.label || icon.id;
    button.append(thumb, caption);
    button.onclick = () => show(icon);
    batch.append(button);
  }
  grid.append(batch);
  if (grid.childElementCount < matches.length) moreResults.observe(grid.lastElementChild);
}
const cdnBase = 'https://cdn.jsdelivr.net/gh/Millennium-Robotics-Lab/blueicons@main/';
const pagesBase = 'https://millennium-robotics-lab.github.io/blueicons/';
const isLocal = location.protocol === 'file:';
const menus = [...dialog.querySelectorAll('.menu')];
const flashTimers = new WeakMap();
let activeIcon = null;

function closeMenus(except) {
  for (const menu of menus) {
    if (menu !== except) menu.open = false;
  }
}
function closeMenu(menu) {
  menu.open = false;
  menu.firstElementChild.focus();
}
function flash(button, message, restore, icon = activeIcon) {
  if (activeIcon !== icon) return;
  clearTimeout(flashTimers.get(button));
  button.textContent = message;
  flashTimers.set(button, setTimeout(() => { button.textContent = restore; }, 1600));
}
async function copyText(text, button, restore, icon = activeIcon) {
  try {
    await navigator.clipboard.writeText(text);
    flash(button, 'Copied', restore, icon);
  } catch {
    if (button === byId('copy')) {
      const input = byId('snippet');
      input.focus();
      input.select();
      flash(button, 'Press Ctrl+C or ⌘C', restore, icon);
      return;
    }
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    dialog.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    button.focus();
    flash(button, ok ? 'Copied' : 'Failed', restore, icon);
  }
}
async function copyAsyncText(textPromise, button, restore, icon) {
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({'text/plain': textPromise.then(t => new Blob([t], {type: 'text/plain'}))})
      ]);
      flash(button, 'Copied', restore, icon);
      return;
    }
    await copyText(await textPromise, button, restore, icon);
  } catch {
    try {
      await copyText(await textPromise, button, restore, icon);
    } catch {
      flash(button, 'Failed', restore, icon);
    }
  }
}
async function fetchOk(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(response.status);
  return response;
}
async function imageToPngBlob(img) {
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext('2d').drawImage(img, 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG export failed')), 'image/png')
  );
}
function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function show(icon) {
  activeIcon = icon;
  closeMenus();
  const sample = byId('sample');
  const isSheet = !icon.size;
  const assetUrl = isLocal ? icon.file : cdnBase + icon.file;
  byId('copy').textContent = 'Copy HTML';
  byId('cdn-menu').firstElementChild.textContent = 'Copy CDN';
  byId('copy-menu').firstElementChild.textContent = 'Copy';
  byId('sheet-tools').hidden = !isSheet;
  const fields = ['cx', 'cy', 'cw', 'ch'].map(byId);
  function crop() {
    const [x, y, w, h] = fields.map(input => Number(input.value));
    const valid = fields.every(input => input.value && input.checkValidity()) &&
      x + w <= sample.naturalWidth && y + h <= sample.naturalHeight;
    const preview = byId('crop-preview').firstElementChild;
    preview.hidden = !valid;
    const cropCss = url => 'display:inline-block;width:' + w + 'px;height:' + h +
      'px;background:url(' + url + ') -' + x + 'px -' + y + 'px no-repeat';
    preview.style.cssText = valid ? cropCss(icon.file) : '';
    byId('snippet').value = valid ? '<span aria-hidden="true" style="' + cropCss(assetUrl) + '"></span>' :
      'Enter a rectangle inside the sheet.';
  }
  fields.forEach((field, i) => { field.oninput = crop; field.value = i < 2 ? 0 : 64; });
  const picker = byId('sheet-picker');
  if (isSheet) picker.src = icon.file;
  picker.onclick = event => {
    fields[0].value = Math.floor(event.offsetX);
    fields[1].value = Math.floor(event.offsetY);
    crop();
  };
  sample.onload = isSheet ? () => {
    byId('meta').textContent = 'Source sheet · ' + sample.naturalWidth + ' × ' + sample.naturalHeight + ' px';
    crop();
  } : null;
  sample.src = icon.file;
  byId('name').textContent = icon.spriteNames ?
    (icon.cropStatus === 'mixed' ? 'Mixed sprite crop' : icon.spriteNames[0]) : (icon.label || icon.id);
  const origin = icon.origins[0];
  const labelSource = icon.spriteNames ?
    ({sprite: 'JP client sprite name', detail: 'Detail of a JP client sprite', mixed: 'Contains multiple JP client sprites'})[icon.cropStatus] :
    appIconCaptions.has(icon.id) ? 'Character identified from app artwork' :
    origin.startsWith('Schale DB / ') ? 'Schale DB item name' : 'Source filename';
  byId('meta').textContent = [...icon.groups, ...(icon.size ? [icon.size.join(' × ') + ' px'] : []), labelSource].join(' · ');
  byId('snippet').value = '<img src="' + assetUrl + '" width="24" alt="">';
  const hasCssClass = !isSheet && icon.groups.includes('UI glyphs');
  byId('copy-css').hidden = !hasCssClass;
  byId('copy-image').hidden = isLocal;
  byId('copy-data-url').hidden = isLocal;
  byId('copy-svg').hidden = isLocal || !icon.vector;
  byId('copy-menu').hidden = isLocal && !hasCssClass;
  byId('download').href = icon.file;
  byId('download-png').hidden = isLocal || isSheet;
  const webpLabel = isSheet ? 'PNG' : 'WebP';
  for (const [id, format] of [['download', webpLabel], ['vector', 'SVG']]) {
    const link = byId(id);
    if (isLocal) {
      link.removeAttribute('download');
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'Open ' + format;
    } else {
      link.setAttribute('download', '');
      link.textContent = 'Save ' + format;
    }
  }
  byId('vector').hidden = !icon.vector;
  if (icon.vector) byId('vector').href = icon.vector;
  const records = [...icon.origins, ...(icon.spriteNames || [])];
  byId('origins').replaceChildren(...records.map(path => {
    const li = document.createElement('li');
    li.textContent = path;
    return li;
  }));
  dialog.showModal();
}
for (const menu of menus) {
  menu.addEventListener('toggle', () => { if (menu.open) closeMenus(menu); });
}
dialog.addEventListener('click', event => {
  const menu = event.target.closest('.menu');
  if (!menu) closeMenus();
  else if (event.target.closest('summary')) closeMenus(menu);
});
dialog.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const open = menus.find(menu => menu.open);
  if (open) {
    event.preventDefault();
    closeMenu(open);
  }
});
dialog.addEventListener('close', () => closeMenus());
byId('copy-jsdelivr').onclick = () => {
  const icon = activeIcon;
  closeMenu(byId('cdn-menu'));
  if (icon) copyText(cdnBase + icon.file, byId('cdn-menu').firstElementChild, 'Copy CDN', icon);
};
byId('copy-pages').onclick = () => {
  const icon = activeIcon;
  closeMenu(byId('cdn-menu'));
  if (icon) copyText(pagesBase + icon.file, byId('cdn-menu').firstElementChild, 'Copy CDN', icon);
};
byId('copy-css').onclick = () => {
  const icon = activeIcon;
  closeMenu(byId('copy-menu'));
  if (icon) copyText('<span class="ba-icon ba-' + icon.id + '" aria-hidden="true"></span>', byId('copy-menu').firstElementChild, 'Copy', icon);
};
byId('copy-image').onclick = async () => {
  const icon = activeIcon;
  const trigger = byId('copy-menu').firstElementChild;
  closeMenu(byId('copy-menu'));
  if (!icon) return;
  try {
    await navigator.clipboard.write([new ClipboardItem({'image/png': imageToPngBlob(byId('sample'))})]);
    flash(trigger, 'Copied', 'Copy', icon);
  } catch {
    flash(trigger, 'Unsupported', 'Copy', icon);
  }
};
byId('copy-data-url').onclick = () => {
  const icon = activeIcon;
  const trigger = byId('copy-menu').firstElementChild;
  closeMenu(byId('copy-menu'));
  if (!icon) return;
  const promise = fetchOk(icon.file).then(r => r.blob()).then(blobToDataUrl);
  copyAsyncText(promise, trigger, 'Copy', icon);
};
byId('copy-svg').onclick = () => {
  const icon = activeIcon;
  const trigger = byId('copy-menu').firstElementChild;
  closeMenu(byId('copy-menu'));
  if (!icon?.vector) return;
  const promise = fetchOk(icon.vector).then(r => r.text());
  copyAsyncText(promise, trigger, 'Copy', icon);
};
byId('download-png').onclick = async () => {
  const icon = activeIcon;
  const button = byId('download-png');
  if (!icon) return;
  try {
    const blob = await imageToPngBlob(byId('sample'));
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = icon.file.split('/').pop().replace(/\.[^.]+$/, '') + '.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    flash(button, 'Failed', 'Save PNG', icon);
  }
};
byId('scale').oninput = event => document.body.style.setProperty('--size', event.target.value + 'px');
document.addEventListener('keydown', event => {
  if (!dialog.open && event.key === '/' && !event.ctrlKey && !event.metaKey &&
      !['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName)) {
    event.preventDefault();
    query.focus();
  }
});
byId('copy').onclick = () => copyText(byId('snippet').value, byId('copy'), 'Copy HTML');
query.oninput = collection.onchange = filter;
byId('filters').onsubmit = event => event.preventDefault();
byId('light').onchange = event => document.body.classList.toggle('light', event.target.checked);
dialog.querySelector('.close').onclick = () => dialog.close();
byId('snippet').onclick = event => event.target.select();
filter();
