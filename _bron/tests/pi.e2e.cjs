// End-to-end test v68: de app als Signal K-webapp op de Pi, bekeken op een iPad.
// Vereist: Signal K-server met voorbeelddata en het pakket geïnstalleerd via signalk/install.sh, bv.:
//   (cd dist/github && python3 -m http.server 8768) &
//   WC_BASE=http://localhost:8768 SIGNALK_DIR=/tmp/skhome/.signalk sh dist/github/signalk/install.sh
//   signalk-server -c /tmp/skhome/.signalk --sample-nmea0183-data &
// Gebruik: node tests/pi.e2e.cjs http://localhost:3000/wintercup-banenkaart/ [http://localhost:8768/]
const { chromium, devices } = require('playwright');
const URL = process.argv[2] || 'http://localhost:3000/wintercup-banenkaart/', GH = process.argv[3] || 'http://localhost:8768/';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  // webapp-lijst van de server
  const list = await (await fetch(new globalThis.URL('/skServer/webapps', URL))).json().catch(() => []);
  ok(list.some(x => x.name === 'wintercup-banenkaart' && x.signalk && x.signalk.displayName), 'Signal K kent de webapp: ' + list.map(x => x.name).join(', '));
  for (const d of ['iPad (gen 7) landscape', 'iPad (gen 7)', 'iPad Pro 11 landscape', 'iPad Mini']) {
    const ctx = await b.newContext({ ...devices[d] });
    await ctx.route(/service\.pdok|fonts\.|open-meteo/, r => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await p.waitForSelector('#lpBody tr');
    const W = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
    ok(W[0] === devices[d].viewport.width && W[1] === W[0], `${d}: pagina past op het scherm (${W[0]} / ${W[1]} px)`);
    ok(await p.evaluate(() => __store.state.skAuto && __store.state.skGps), `${d}: op de Pi standaard automatisch verbinden en GPS van de boot`);
    await p.click('#tbRace'); await p.waitForSelector('#gIns:not([hidden])', { timeout: 15000 }).catch(() => {});
    ok((await p.getAttribute('#skDot', 'class')).includes('ok'), `${d}: verbonden met Signal K zonder adres in te vullen`);
    const dp = await p.innerText('#iDp'), tws = await p.innerText('#iTws');
    ok(/^\d/.test(dp) && /^\d/.test(tws), `${d}: TWS ${tws} kn, diepte ${dp} m`);
    const fs = await p.$eval('#iTws', e => parseFloat(getComputedStyle(e).fontSize));
    ok(fs >= 28, `${d}: instrumentcijfers groot genoeg voor de iPad (${fs}px)`);
    const tb = await p.$$eval('nav.tabs button', a => a.map(x => x.getBoundingClientRect()).filter(r => r.width).every(r => r.right <= innerWidth + 1));
    ok(tb, `${d}: alle tabs zichtbaar binnen het scherm`);
    await p.waitForTimeout(2500);
    ok(/°/.test(await p.innerText('#gPos')), `${d}: positie van de boot: ${await p.innerText('#gPos')}`);
    ok(!errs.length, `${d}: geen scriptfouten ${errs.join(' | ')}`);
    await ctx.close();
  }
  // GitHub-versie: geen automatische verbinding
  if (GH) {
    const ctx = await b.newContext({ ...devices['iPad (gen 7)'] }); await ctx.route(/service\.pdok|fonts\.|open-meteo/, r => r.abort());
    const p = await ctx.newPage(); await p.goto(GH); await p.waitForSelector('#lpBody tr');
    ok(await p.evaluate(() => !__store.state.skAuto && !__store.state.skGps), 'GitHub-versie: niet automatisch verbinden, GPS van het toestel');
    await ctx.close();
  }
  await b.close(); console.log(fails ? `${fails} FOUT(EN)` : 'alles ok'); process.exit(fails ? 1 : 0);
})();
