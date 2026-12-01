'use strict';
const byId = id => document.getElementById(id);
const collection = byId('collection');
const query = byId('query');
const grid = byId('grid');
const dialog = byId('details');
const pageSize = 72;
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
const normalized = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');
for (const icon of [...icons, ...atlasIcons]) {
  icon.search = normalized([icon.id, icon.tags, ...icon.origins].join(' '));
}
const common = icon => icon.id.startsWith('common-') && icon.groups.includes('UI glyphs');
icons.sort((a, b) => Number(common(b)) - Number(common(a)) || a.id.localeCompare(b.id, 'en'));
let current = 0;
let matches = [];
function filter() {
  current = 0;
  const group = collection.value;
  const tokens = normalized(query.value).trim().split(/\s+/);
  const source = group === atlasGroup ? atlasIcons : icons;
  matches = source.filter(icon =>
    (group === all || icon.groups.includes(group)) && tokens.every(t => icon.search.includes(t))
  );
  render();
}
function render() {
  const pages = Math.ceil(matches.length / pageSize);
  byId('count').textContent = matches.length.toLocaleString() + ' ' +
    (collection.value === atlasGroup ? 'sheets' : 'icons');
  byId('page').textContent = pages ? (current + 1) + ' / ' + pages : 'No matches';
  byId('previous').disabled = current === 0;
  byId('next').disabled = current + 1 >= pages;
  grid.replaceChildren();
  for (const icon of matches.slice(current * pageSize, (current + 1) * pageSize)) {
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
    caption.textContent = icon.id;
    button.append(thumb, caption);
    button.onclick = () => show(icon);
    grid.append(button);
  }
}
function show(icon) {
  const sample = byId('sample');
  const isSheet = !icon.size;
  byId('sheet-tools').hidden = !isSheet;
  const fields = ['cx', 'cy', 'cw', 'ch'].map(byId);
  function crop() {
    const [x, y, w, h] = fields.map(input => Number(input.value));
    const valid = fields.every(input => input.value && input.checkValidity()) &&
      x + w <= sample.naturalWidth && y + h <= sample.naturalHeight;
    const preview = byId('crop-preview').firstElementChild;
    preview.hidden = !valid;
    const style = valid ? 'display:inline-block;width:' + w + 'px;height:' + h +
      'px;background:url(' + icon.file + ') -' + x + 'px -' + y + 'px no-repeat' : '';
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
  byId('name').textContent = icon.id;
  byId('meta').textContent = [...icon.groups, ...(icon.size ? [icon.size.join(' × ') + ' px'] : [])].join(' · ');
  byId('snippet').value = '<img src="' + icon.file + '" width="24" alt="">';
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
  byId('origins').replaceChildren(...icon.origins.map(path => {
    const li = document.createElement('li');
    li.textContent = path;
    return li;
  }));
  dialog.showModal();
}
query.oninput = collection.onchange = filter;
byId('filters').onsubmit = event => event.preventDefault();
byId('previous').onclick = () => { current--; render(); grid.scrollIntoView(); };
byId('next').onclick = () => { current++; render(); grid.scrollIntoView(); };
byId('light').onchange = event => document.body.classList.toggle('light', event.target.checked);
dialog.querySelector('.close').onclick = () => dialog.close();
byId('snippet').onclick = event => event.target.select();
filter();
