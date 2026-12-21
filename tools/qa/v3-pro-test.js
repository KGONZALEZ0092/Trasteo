// PRO en modo pruebas: solo en dispositivos marcados con ?modo-pruebas=1 el interruptor de Ajustes activa
// el PRO sin pagar, en la app actual y en la v3, y las dos lo comparten. Sin la marca, todo sigue como antes.
const { chromium, devices } = require('playwright');
const { routes } = require('./lib');
const SONGS = [{ id: 1, title: 'Prueba', artist: 'X', content: '[C]Hola', key: 'C', created_at: '2026-01-01' }];
let ok = 0, bad = 0;
const check = (name, cond, extra = '') => { if (cond) { ok++; console.log('✓', name); } else { bad++; console.log('✗', name, extra); } };

async function openV3Settings(page) {
  if (await page.locator('#settings-header-btn').isVisible()) await page.click('#settings-header-btn');
  else { await page.click('#bottom-nav [data-bn="me"]'); await page.waitForTimeout(250); await page.click('#bn-sheet .bn-panel > div:last-child > button:last-child'); }
  await page.waitForTimeout(400);
  return page.locator('[role=dialog]').filter({ hasText: 'Tamaño' }).count();
}
(async () => {
  const b = await chromium.launch();
  for (const [label, opts] of [['escritorio', { viewport: { width: 1280, height: 900 } }], ['iPhone 13', devices['iPhone 13']]]) {
    const ctx = await b.newContext(opts); const page = await ctx.newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
    await routes(page, SONGS);
    const proLegacy = () => page.evaluate(() => isProMode);
    const openLegacySettings = () => page.evaluate(() => openSettingsModal());

    // 1. App actual sin marca: el interruptor abre el plan de pago, no da PRO.
    await page.goto('http://app.local/Trasteo/'); await page.waitForTimeout(1200);
    await openLegacySettings(); await page.click('#pro-mode-toggle-btn'); await page.waitForTimeout(400);
    check(`${label} · app actual sin marca: no activa PRO`, (await proLegacy()) === false);
    check(`${label} · app actual sin marca: abre el plan de pago`, await page.evaluate(() => !document.getElementById('pro-modal')?.classList.contains('hidden')));

    // 2. v3 sin marca: no hay interruptor de pruebas.
    await page.goto('http://app.local/Trasteo/v3/'); await page.waitForTimeout(1200);
    check(`${label} · v3 sin marca: Ajustes abierto`, (await openV3Settings(page)) > 0);
    check(`${label} · v3 sin marca: sin interruptor PRO`, (await page.locator('#settings-pro-row').count()) === 0);

    // 3. App actual con ?modo-pruebas=1: el interruptor activa y desactiva el PRO.
    await page.goto('http://app.local/Trasteo/?modo-pruebas=1'); await page.waitForTimeout(1200);
    await openLegacySettings();
    check(`${label} · app actual marcada: texto de modo pruebas`, /Modo pruebas/.test(await page.textContent('#settings-pro-sub')));
    await page.click('#pro-mode-toggle-btn'); await page.waitForTimeout(600);
    check(`${label} · app actual marcada: PRO activado`, (await proLegacy()) === true);
    check(`${label} · app actual marcada: píldora PRO`, (await page.textContent('#settings-pro-pill')).trim() === 'PRO');

    // 4. La v3 (sin parámetro: la marca ya está guardada) ve el PRO y puede apagarlo.
    await page.goto('http://app.local/Trasteo/v3/'); await page.waitForTimeout(1200);
    await openV3Settings(page);
    check(`${label} · v3 marcada: muestra el interruptor`, (await page.locator('#settings-pro-row').count()) === 1);
    check(`${label} · v3 marcada: ve el PRO activado en la app actual`, (await page.textContent('#settings-pro-pill')).trim() === 'PRO');
    await page.locator('#settings-pro-row [role="switch"], #settings-pro-row button').first().click(); await page.waitForTimeout(400);
    check(`${label} · v3 marcada: lo desactiva`, (await page.textContent('#settings-pro-pill')).trim() !== 'PRO');

    // 5. La app actual ve que se desactivó; ?modo-pruebas=0 quita la marca.
    await page.goto('http://app.local/Trasteo/'); await page.waitForTimeout(1200);
    check(`${label} · app actual ve el PRO desactivado desde la v3`, (await proLegacy()) === false);
    await page.goto('http://app.local/Trasteo/v3/'); await page.waitForTimeout(800);
    await openV3Settings(page);
    await page.locator('#settings-pro-row button').first().click(); await page.waitForTimeout(300);
    await page.goto('http://app.local/Trasteo/?modo-pruebas=0'); await page.waitForTimeout(1200);
    check(`${label} · ?modo-pruebas=0 quita la marca y el PRO`, (await proLegacy()) === false && await page.evaluate(() => localStorage.getItem('trasteo_test_device_v1') === null));
    // 6. Sin enlace: cinco toques en «Plan Trasteo» (app actual) y en el título de Ajustes (v3) marcan el dispositivo.
    await page.goto('http://app.local/Trasteo/'); await page.waitForTimeout(1200);
    await openLegacySettings();
    for (let i = 0; i < 5; i++) await page.click('#settings-pro-title');
    await page.waitForTimeout(2500);
    await openLegacySettings(); await page.click('#pro-mode-toggle-btn'); await page.waitForTimeout(600);
    check(`${label} · app actual: 5 toques en «Plan Trasteo» permiten activar el PRO`, (await proLegacy()) === true);
    await page.goto('http://app.local/Trasteo/?modo-pruebas=0'); await page.waitForTimeout(1000);
    await page.goto('http://app.local/Trasteo/v3/'); await page.waitForTimeout(1200);
    await openV3Settings(page);
    check(`${label} · v3: sin marca no hay interruptor`, (await page.locator('#settings-pro-row').count()) === 0);
    for (let i = 0; i < 5; i++) await page.click('#settings-title');
    await page.waitForTimeout(300);
    await page.locator('#settings-pro-row button').first().click(); await page.waitForTimeout(300);
    check(`${label} · v3: 5 toques en el título de Ajustes muestran el interruptor y activan el PRO`, (await page.textContent('#settings-pro-pill')).trim() === 'PRO');
    await page.goto('http://app.local/Trasteo/?modo-pruebas=0'); await page.waitForTimeout(800);

    check(`${label} · sin errores de JavaScript`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(`\n${ok}/${ok + bad} comprobaciones`);
  process.exit(bad ? 1 : 0);
})();
