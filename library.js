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
function show(icon) {
  const sample = byId('sample');
  const isSheet = !icon.size;
  const assetUrl = location.protocol === 'file:' ? icon.file : new URL(icon.file, location.href).href;
  byId('copy').textContent = 'Copy HTML';
  byId('sheet-tools').hidden = !isSheet;
  const fields = ['cx', 'cy', 'cw', 'ch'].map(byId);
  function crop() {
    const [x, y, w, h] = fields.map(input => Number(input.value));
    const valid = fields.every(input => input.value && input.checkValidity()) &&
      x + w <= sample.naturalWidth && y + h <= sample.naturalHeight;
    const preview = byId('crop-preview').firstElementChild;
    preview.hidden = !valid;
    const style = valid ? 'display:inline-block;width:' + w + 'px;height:' + h +
      'px;background:url(' + assetUrl + ') -' + x + 'px -' + y + 'px no-repeat' : '';
    preview.style.cssText = style;
    byId('snippet').value = valid ? '<span aria-hidden="true" style="' + style + '"></span>' :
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
  byId('download').href = icon.file;
  for (const [id, format] of [['download', 'image'], ['vector', 'SVG']]) {
    const link = byId(id);
    if (location.protocol === 'file:') {
      link.removeAttribute('download');
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'Open ' + format;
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
byId('scale').oninput = event => document.body.style.setProperty('--size', event.target.value + 'px');
document.addEventListener('keydown', event => {
  if (!dialog.open && event.key === '/' && !event.ctrlKey && !event.metaKey &&
      !['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName)) {
    event.preventDefault();
    query.focus();
  }
});
byId('copy').onclick = async () => {
  const input = byId('snippet');
  try {
    await navigator.clipboard.writeText(input.value);
    byId('copy').textContent = 'Copied';
  } catch {
    input.focus();
    input.select();
    byId('copy').textContent = 'Press Ctrl+C or ⌘C';
  }
};
query.oninput = collection.onchange = filter;
byId('filters').onsubmit = event => event.preventDefault();
byId('light').onchange = event => document.body.classList.toggle('light', event.target.checked);
dialog.querySelector('.close').onclick = () => dialog.close();
byId('snippet').onclick = event => event.target.select();
filter();
