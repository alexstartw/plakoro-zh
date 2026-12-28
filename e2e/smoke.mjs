// E2E 冒煙測試：需要先啟動 dev server，並已安裝 Google Chrome
//   npm run dev -- --port 5317   然後   npm run e2e
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.env.E2E_URL ?? 'http://localhost:5317/';
const OUT = new URL('./shots/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

// 1x1 黃色 PNG，模擬使用者上傳的角色骰照片
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/58BAAQEAf+XqL9AAAAAAElFTkSuQmCC', 'base64');

const failures = [];
const check = (name, ok, detail = '') => {
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures.push(name);
};

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

try {
  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  check('disclaimer visible', await page.locator('.disclaimer').isVisible());

  const tiles = await page.locator('.player-setup').nth(0).locator('.poke-strip .poke-tile').count();
  check('all starter pokemon listed', tiles >= 14, `${tiles} tiles`);
  const brokenImgs = await page.locator('.poke-strip img').evaluateAll((imgs) => imgs.filter((i) => !i.complete || i.naturalWidth === 0).length);
  check('character images load', brokenImgs === 0, `${brokenImgs} broken`);

  // 上傳 P1 角色骰照片
  await page.locator('.player-setup').nth(0).locator('.photo-details summary').click();
  await page.locator('.player-setup').nth(0).locator('input[type=file]').setInputFiles({ name: 'koro.png', mimeType: 'image/png', buffer: PNG });
  await page.waitForFunction(() => (localStorage.getItem('plakoro.photos.v1') ?? '{}').length > 2);
  check('photo uploaded', await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('plakoro.photos.v1') ?? '{}')).length) === 1);
  await page.screenshot({ path: `${OUT}setup.png` });

  const panels = page.locator('.player-setup');
  for (let p = 0; p < 2; p++) {
    const rows = panels.nth(p).locator('.pick-main');
    for (let i = 0; i < 4; i++) await rows.nth(i).click();
  }
  await page.locator('.chip', { hasText: '玩家 1' }).click();
  await page.locator('button', { hasText: '開始對戰' }).click();
  check('first turn rolls 2 dice', (await page.locator('.turn-dice').textContent())?.includes('×2'));
  check('battle shows photo', await page.locator('.area.p1 img.avatar').isVisible());
  await page.screenshot({ path: `${OUT}battle.png` });

  await page.locator('.area.p1 .tile.usable').first().click();
  await page.locator('.sheet .btn.ok').click();
  await page.locator('.face-btn', { hasText: '站立' }).click();
  await page.locator('.face-grid').screenshot({ path: `${OUT}faces.png` });
  await page.locator('button', { hasText: '確認，套用結果' }).click();
  check('damage applied (咬 站立 = 40)', (await page.locator('.area.p2 .hp-num').textContent()) === '80');
  check('second turn rolls 3 dice', (await page.locator('.turn-dice').textContent())?.includes('×3'));

  await page.locator('.area.p2 .tile.usable').first().click();
  await page.locator('.sheet .btn.ng').click();
  await page.locator('button', { hasText: '確認失敗' }).click();
  const locks = await page.locator('.area.p1 .tile-lock').allTextContents();
  check('last move locked', locks.includes('上回合用過'));

  await page.locator('button', { hasText: '復原' }).click();
  check('undo works', (await page.locator('.turn-pill').textContent())?.includes('玩家 2'));

  // 損毀資料不應讓 App 白屏
  await page.evaluate(() => localStorage.setItem('plakoro.game.v1', '[{"players":[1,2],"turn":"x"}]'));
  await page.reload();
  check('corrupt save falls back to setup', await page.locator('.setup').isVisible());

  // 進化流程：妙蛙種子選「進化機會！」需要再選妙蛙草、妙蛙花的招式卡
  await page.locator('.player-setup').nth(0).locator('.poke-tile', { hasText: '妙蛙種子' }).click();
  const shown = await page.locator('.player-setup').nth(0).locator('.move-picker').count();
  check('evolution pickers visible before choosing 進化機會', shown === 3, `${shown} pickers`);
  await page.locator('.player-setup').nth(0).locator('.move-picker').first().locator('.pick-main', { hasText: '進化機會' }).click();
  const pickers = await page.locator('.player-setup').nth(0).locator('.move-picker').count();
  check('evolution stages get their own pickers', pickers === 3 && (await page.locator('.player-setup').nth(0).locator('.muted-picker').count()) === 0, `${pickers} pickers`);
  await page.locator('.player-setup').nth(0).screenshot({ path: `${OUT}evolution-setup.png` });

  // 補齊 4 張＋妙蛙花的 4 張，對手也選滿，開始對戰並進化
  const p1 = page.locator('.player-setup').nth(0);
  const pickers1 = p1.locator('.move-picker');
  for (const picker of [pickers1.nth(0), pickers1.nth(2)]) {
    const rows = picker.locator('.move-pick-row:not(.on) .pick-main');
    while ((await picker.locator('.move-pick-row.on').count()) < 4) await rows.first().click();
  }
  const p2rows = page.locator('.player-setup').nth(1).locator('.move-pick-row:not(.on) .pick-main');
  while ((await page.locator('.player-setup').nth(1).locator('.move-pick-row.on').count()) < 4) await p2rows.first().click();
  await page.locator('.chip', { hasText: '玩家 1' }).click();
  await page.locator('button', { hasText: '開始對戰' }).click();
  await page.locator('.area.p1 .tile.usable', { hasText: '進化機會' }).click();
  await page.locator('.face-btn', { hasText: '倒立' }).click();
  await page.locator('.btn', { hasText: '擲出〔進化〕' }).click();
  check('evolve is optional', await page.locator('.btn', { hasText: '先不進化' }).isVisible());
  await page.locator('.sheet').screenshot({ path: `${OUT}evolve-choice.png` });
  await page.locator('.btn', { hasText: '進化！' }).click();
  await page.locator('button', { hasText: '確認，套用結果' }).click();
  check('evolved into 妙蛙草 (HP 150)', (await page.locator('.area.p1').textContent())?.includes('妙蛙草'));

  // 第二階進化：對手失敗一回合後，妙蛙草再用「進化機會！」
  await page.locator('.area.p2 .tile.usable').first().click();
  await page.locator('.sheet .btn.ng').click();
  await page.locator('button', { hasText: '確認失敗' }).click();
  await page.locator('.area.p1').screenshot({ path: `${OUT}stage1.png` });
  const evoTile = page.locator('.area.p1 .tile.usable', { hasText: '進化機會' });
  check('stage 1 has evolution move', (await evoTile.count()) === 1);
  if (await evoTile.count()) {
    await evoTile.click();
    await page.locator('.face-btn', { hasText: '倒立' }).click();
    await page.locator('.btn', { hasText: '擲出〔進化〕' }).click();
    await page.locator('button', { hasText: '確認，套用結果' }).click();
    check('evolved into 妙蛙花', (await page.locator('.area.p1').textContent())?.includes('妙蛙花'));
  }

  check('no console errors', errors.length === 0, errors.join(' | '));
} finally {
  await browser.close();
}

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log('\nall checks passed');
