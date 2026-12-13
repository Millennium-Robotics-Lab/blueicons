const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {createHash} = require('node:crypto');
const {pathToFileURL} = require('node:url');
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || undefined,headless:true});
  try {
    const page = await browser.newPage({acceptDownloads:true});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(process.env.BLUE_TEST_URL || pathToFileURL(process.cwd()+'/index.html').href);
    for (const asset of ['catalog.js','library.js','library.css','theme.js']) {
      const digest = createHash('sha256').update(readFileSync(asset)).digest('hex').slice(0,12);
      const reference = asset.endsWith('.js') ? 'script[src]' : 'link[href]';
      assert.ok(await page.locator(reference).evaluateAll((nodes, name) =>
        nodes.some(node => (node.getAttribute('src') || node.getAttribute('href')) === name),
        asset + '?v=' + digest), 'Update the asset version in index.html for ' + asset);
    }
    const toggle = page.getByRole('switch', {name:'Dark mode'});
    await page.emulateMedia({colorScheme:'dark'});
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    assert.ok(await toggle.isChecked());
    await toggle.uncheck();
    await page.reload();
    assert.equal(await toggle.isChecked(), false);
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    const cards = page.locator('.card');
    const total = parseInt(await page.locator('#count').innerText(), 10);
    const brand = page.locator('.brand');
    const collections = page.locator('aside h2');
    const initialBrand = await brand.boundingBox();
    const initialCollections = await collections.boundingBox();
    const firstCard = await cards.first().elementHandle();
    let rendered = await cards.count();
    assert.ok(rendered > 0 && rendered < total);
    while (rendered < total) {
      await cards.last().scrollIntoViewIfNeeded();
      await page.waitForFunction(previous => document.querySelector('#grid').childElementCount > previous, rendered);
      rendered = await cards.count();
    }
    assert.equal(rendered, total);
    assert.ok(await page.locator('main').evaluate(main => main.scrollTop > 0));
    assert.deepEqual(await brand.boundingBox(), initialBrand);
    assert.deepEqual(await collections.boundingBox(), initialCollections);
    assert.equal(await firstCard.evaluate(node => node === document.querySelector('.card')), true);
    assert.equal(await cards.evaluateAll(nodes => new Set(nodes.map(node => node.querySelector('img').src)).size), total);
    await page.locator('#query').fill('quick formation');
    await page.locator('.card').click();
    await page.locator('#sample').evaluate(img => img.decode());
    assert.equal(await page.locator('#name').innerText(),'Common_Icon_Formation_Edit');
    assert.equal(await page.locator('#sample').evaluate(img=>img.naturalWidth),85);
    if (!process.env.BLUE_TEST_URL) {
      const pop = page.waitForEvent('popup');
      await page.locator('#vector').click();
      const file = await pop;
      await file.waitForLoadState();
      assert.equal(await file.locator('svg').count(), 1);
      await file.close();
    } else {
    assert.match(await page.locator('#snippet').inputValue(), /cdn\.jsdelivr\.net\/gh\/Millennium-Robotics-Lab\/blueicons@main\//);
    const pngSave = page.waitForEvent('download');
    await page.locator('#download-png').click();
    assert.equal((await pngSave).suggestedFilename(), 'common-quick-formation.png');
    const save = page.waitForEvent('download');
    await page.locator('#vector').click();
    assert.equal((await save).suggestedFilename(),'quick-formation.svg');
    }
    await page.locator('#cdn-menu > summary').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#cdn-menu').evaluate(d => d.open), false);
    assert.equal(await page.locator('#details').evaluate(d => d.open), true);
    await page.keyboard.press('Escape');
    await page.locator('#query').fill('zzzzmissing');
    assert.equal(await page.locator('.card').count(),0);
    await page.locator('#categories button').filter({hasText:'Item art'}).click();
    await page.locator('#query').fill('Keystone Piece');
    assert.ok(await page.locator('.card').count());
    await page.locator('#categories button').filter({hasText:'Source sheets'}).click();
    await page.locator('#query').fill('Common');
    await page.locator('.card').click();
    await page.locator('#sample').evaluate(img => img.decode());
    await page.locator('#cx').fill('2091');
    await page.locator('#cy').fill('673');
    await page.locator('#cw').fill('79');
    await page.locator('#ch').fill('83');
    assert.match(await page.locator('#snippet').inputValue(),/-2091px -673px/);
    await page.keyboard.press('Escape');
    await page.locator('#categories button').filter({hasText:'UI glyphs'}).click();
    await page.locator('#query').fill('');
    await page.setViewportSize({width:360,height:780});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=360));
    await toggle.check();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    await page.locator('#light').check();
    const mask = await page.evaluate(async () => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'icons.css';
      await new Promise((resolve,reject) => {
        link.onload = resolve;
        link.onerror = reject;
        document.head.append(link);
      });
      const span = document.createElement('span');
      span.className = 'ba-icon ba-mask ba-common-gifts';
      document.body.append(span);
      return getComputedStyle(span).maskImage;
    });
    assert.match(mask,/common-gifts.webp/);
    const count=await page.evaluate(async()=>{
      const files = [...icons.map(i=>i.file),...icons.flatMap(i=>i.vector?[i.vector]:[]),...sheets.map(s=>'atlas/'+s)];
      for(let i=0;i<files.length;i+=40){
        await Promise.all(files.slice(i,i+40).map(async file=>{
          const img=new Image();img.src=file;await img.decode();
          if(!img.naturalWidth)throw Error(file);
        }));
      }
      return files.length;
    });
    assert.deepEqual(errors,[]);
    console.log('Chrome decoded',count,'images. Search, item names, infinite scroll, dialog, SVG access, CSS mask, atlas crop and mobile layout passed.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
