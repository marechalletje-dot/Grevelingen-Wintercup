// v68: iPad en aanraakschermen. Gebruik: node tests/ipad.e2e.cjs http://localhost:8767/
// Controleert per toestel: geen horizontale overloop (pagina niet breder dan het scherm), kaart zichtbaar en binnen beeld,
// zoomknoppen ≥ 44 px, tabbalk scrollt en houdt de actieve tab in beeld, invoervelden ≥ 16 px (geen inzoomen in iOS).
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8767/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const DEVS = ['iPad Mini', 'iPad Mini landscape', 'iPad (gen 7)', 'iPad (gen 7) landscape', 'iPad Pro 11', 'iPad Pro 11 landscape', 'iPhone 13'];
(async () => {
  const b = await chromium.launch();
  for (const d of DEVS) {
    const ctx = await b.newContext({ ...devices[d], deviceScaleFactor: 1 }); await ctx.route(/service\.pdok|fonts\./, r => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.waitForSelector('#lpBody tr');
    const W = devices[d].viewport.width;
    for (const t of ['Kaart', 'Race', 'Boot', 'Uitslag', 'Uitleg']) {
      await p.click('#tb' + t); await p.waitForTimeout(400);
      const sw = await p.evaluate(() => document.documentElement.scrollWidth);
      ok(sw <= W + 1, `${d}: ${t} niet breder dan scherm (${sw} ≤ ${W})`);
      if (t === 'Kaart' || t === 'Race') {
        const m = await p.locator('#map').boundingBox();
        ok(m && m.width > 300 && m.height > 300 && m.x >= 0 && m.x + m.width <= W + 1, `${d}: ${t} kaart zichtbaar ${m && Math.round(m.width)}x${m && Math.round(m.height)}`);
      }
      if (t === 'Uitleg') {
        const r = await p.evaluate(() => { const n = document.querySelector('nav.tabs').getBoundingClientRect(), b = document.querySelector('#tbUitleg').getBoundingClientRect(); return { l: b.left - n.left, r: n.right - b.right }; });
        await p.waitForTimeout(600);
        const r2 = await p.evaluate(() => { const n = document.querySelector('nav.tabs').getBoundingClientRect(), b = document.querySelector('#tbUitleg').getBoundingClientRect(); return { l: b.left - n.left, r: n.right - b.right }; });
        ok(r2.l >= -1 && r2.r >= -1, `${d}: actieve tab (Uitleg) in beeld in de tabbalk`);
      }
    }
    await p.click('#tbKaart'); await p.waitForTimeout(300);
    const tb = await p.evaluate(() => [...document.querySelectorAll('.tools button')].filter(e => e.offsetWidth).map(e => Math.min(e.offsetWidth, e.offsetHeight)));
    ok(tb.length && Math.min(...tb) >= 44, `${d}: kaartknoppen ≥ 44 px (min ${Math.min(...tb)})`);
    const fs = await p.evaluate(() => [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]),select')].map(e => parseFloat(getComputedStyle(e).fontSize)));
    ok(Math.min(...fs) >= 16, `${d}: invoervelden ≥ 16 px (min ${Math.min(...fs)})`);
    ok(errs.length === 0, `${d}: geen scriptfouten ${errs.join(' | ')}`);
    await ctx.close();
  }
  // muis/desktop: niets veranderd aan de knopmaat
  { const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }); await ctx.route(/service\.pdok|fonts\./, r => r.abort());
    const p = await ctx.newPage(); await p.goto(URL); await p.waitForSelector('#lpBody tr');
    const h = await p.evaluate(() => document.querySelector('.tools button').offsetHeight); ok(h === 34, `desktop: kaartknop blijft 34 px (${h})`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 1400, 'desktop: niet breder dan scherm'); await ctx.close(); }
  await b.close(); console.log(fails ? `\n${fails} FOUT` : '\nalles ok'); process.exit(fails ? 1 : 0);
})();
