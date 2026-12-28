// 從 PLAKORO 非官方資料站（pla-koro.com）匯入角色與招式卡資料
//   node scripts/import-plakoro.mjs            → 更新 src/data/plakoro.json
//   node scripts/import-plakoro.mjs --images   → 另外下載角色骰圖片到 src/assets/koro/（需要 Chrome）
//
// 只以文字方式解析對方的 JS 資料檔，不執行第三方程式碼。
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://pla-koro.com';
const UA = 'Mozilla/5.0 (personal fan tool data import)';

async function fetchText(path) {
  const res = await fetch(`${BASE}${path}`, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.text();
}

/** 取出 `const NAME = [ ... ]` 的陣列文字並 JSON.parse（容許尾逗號） */
function grabArray(src, name) {
  const start = src.indexOf('[', src.indexOf(`const ${name}`));
  if (start < 0) throw new Error(`找不到 ${name}`);
  let depth = 0; let inStr = false; let i = start;
  for (; i < src.length; i++) {
    const ch = src[i];
    if (inStr) { if (ch === '\\') i++; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === '[') depth++;
    else if (ch === ']' && --depth === 0) break;
  }
  return JSON.parse(src.slice(start, i + 1).replace(/,(\s*[\]}])/g, '$1'));
}

/** 解析 `'key': { a: 'x', b: 1 }` 形式的物件 */
function grabObjectEntries(src, name) {
  const body = src.slice(src.indexOf(`const ${name}`));
  const end = body.indexOf('\n};');
  const out = {};
  for (const m of body.slice(0, end).matchAll(/'([^']+)':\s*\{([^}]*)\}/g)) {
    const o = {};
    for (const kv of m[2].matchAll(/(\w+):\s*(?:'([^']*)'|(\d+))/g)) o[kv[1]] = kv[2] ?? Number(kv[3]);
    out[m[1]] = o;
  }
  return out;
}

/** 解析 `'key': ['a', 'b', ...]` 形式的對照表 */
function grabArrayMap(src, name) {
  const body = src.slice(src.indexOf(`const ${name}`));
  const end = body.indexOf('\n};');
  const out = {};
  for (const m of body.slice(0, end).matchAll(/^\s*'((?:[^'\\]|\\.)+)':\s*\[(.*)\],?\s*$/gm)) {
    out[m[1]] = [...m[2].matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'/g)].map((x) => x[1] ?? x[2]);
  }
  return out;
}

// 資料站使用的屬性字 → App 內部代碼
const TYPE = { 草: '草', 火: '炎', 水: '水', 雷: '雷', 超: '超', 格: '闘', 惡: '悪', 鋼: '鋼', 龍: '竜', 飛: '空', 無: '無' };
const FACE = { 站立: 'up', 倒立: 'down', 仰躺: 'front', 趴臥: 'back', '橫躺（左）': 'left', '橫躺（右）': 'right' };

// 港式用語 → 台灣用語（只在資料站沒有提供台灣版時使用）
const HK_TO_TW = [
  // 朝向名稱與 App 按鈕一致
  ['橫躺（左）', '左側躺'], ['橫躺（右）', '右側躺'], ['趴臥', '趴下'],
  ['呢個', '這個'], ['嗰個', '那個'], ['嗰種', '那種'], ['嘅', '的'], ['唔係', '不是'], ['唔會', '不會'],
  ['唔可以', '不可以'], ['唔計', '不計'], ['唔', '不'], ['佢', '他'], ['冇', '沒有'], ['自己都受', '自己也受到'],
  ['仲要', '而且'], ['係', '是'], ['粒', '顆'], ['揀', '選'], ['出得最多', '擲出最多'], ['照受', '照樣承受'],
  ['照行', '照樣進行'], ['再行多一個回合', '再進行一個回合'], ['擲多一次', '再擲一次'], ['合共', '總共'],
  ['而係', '而是'], ['都', '也'],
];
const toTw = (s) => HK_TO_TW.reduce((acc, [a, b]) => acc.split(a).join(b), s);

function mapType(t) {
  if (t === '') return null;
  const v = TYPE[t];
  if (!v) throw new Error(`未知屬性：${t}`);
  return v;
}

function mapFace(f) {
  const v = FACE[f];
  if (!v) throw new Error(`未知朝向：${f}`);
  return v;
}

function convertMove(w, effectTw, extraGroups = []) {
  const tw = (hk) => (hk ? effectTw[hk]?.[0] ?? toTw(hk) : '');
  return {
    id: w.id,
    nameZh: w.name,
    nameJa: w.nameJp,
    original: Boolean(w.org),
    pokemon: w.pokemon,
    type: mapType(w.type),
    cost: w.cost.filter(Boolean).map(mapType),
    damage: w.damage === '' ? null : Number(w.damage),
    effectHk: w.effect || '',
    effectZh: tw(w.effect),
    effectJa: w.effectJp || '',
    koro: (w.diceRows ?? []).map((r) => ({
      faces: r.dirs.map(mapFace),
      textHk: r.effect,
      textZh: tw(r.effect),
      textJa: r.effectJp || '',
    })),
    groups: [...(w.groups ?? []), ...extraGroups],
  };
}

async function importData() {
  const [wazaSrc, charaSrc, effectSrc, i18nSrc] = await Promise.all([
    fetchText('/js/waza.js'), fetchText('/js/chara.js'), fetchText('/js/waza-i18n.js'), fetchText('/js/i18n-data.js'),
  ]);
  const waza = grabArray(wazaSrc, 'WAZA');
  const promo = grabArray(wazaSrc, 'PROMO');
  const chara = grabObjectEntries(charaSrc, 'CHARA');
  const effectTw = grabArrayMap(effectSrc, 'EFFECT_I18N');
  const poke = grabArrayMap(i18nSrc, 'POKE');

  const moves = waza.map((w) => convertMove(w, effectTw));
  const seen = new Set(moves.map((m) => m.id));
  for (const g of promo) {
    for (const c of g.cards ?? []) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      moves.push(convertMove({ ...c, groups: [] }, effectTw, [g.group]));
    }
  }

  const pokemon = Object.entries(chara).map(([nameZh, c]) => {
    const [nameJa, en] = poke[nameZh] ?? [];
    if (!nameJa || !en) throw new Error(`缺少 ${nameZh} 的日文／英文名`);
    return {
      id: en.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      nameZh, nameJa, nameEn: en,
      type: mapType(c.type), hp: c.hp, weakness: mapType(c.weak),
      dice: c.dice ?? 3,
      evolvesFrom: c.from ?? null,
      evolvesTo: c.evo ?? null,
    };
  });

  const unknownPokemon = [...new Set(moves.flatMap((m) => m.pokemon))].filter((n) => !chara[n]);
  if (unknownPokemon.length) throw new Error(`招式卡上有未知寶可夢：${unknownPokemon.join('、')}`);

  const out = {
    source: `${BASE}（PLAKORO 非官方資料站）`,
    importedAt: new Date().toISOString().slice(0, 10),
    pokemon,
    moves,
  };
  writeFileSync(join(ROOT, 'src/data/plakoro.json'), JSON.stringify(out, null, 1) + '\n');
  console.log(`寶可夢 ${pokemon.length}、招式卡 ${moves.length} → src/data/plakoro.json`);
  return out;
}

async function importImages(pokemon) {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage();
  await page.goto(`${BASE}/dex`, { waitUntil: 'networkidle' });
  const imgs = await page.evaluate(() => [...document.querySelectorAll('img')].map((i) => ({
    src: i.currentSrc || i.src,
    alt: i.alt,
    text: (i.closest('a,li,article,div')?.textContent ?? '').replace(/\s+/g, ' '),
  })));
  await browser.close();

  const dir = join(ROOT, 'src/assets/koro');
  mkdirSync(dir, { recursive: true });
  const have = new Set(readdirSync(dir).map((f) => f.replace(/\.[^.]+$/, '')));
  for (const p of pokemon) {
    if (have.has(p.id)) continue;
    const candidates = imgs.filter((i) => i.alt === `${p.nameZh} 角色骰子`);
    const pick = candidates.find((i) => i.text.includes('原色')) ?? candidates[0];
    if (!pick) { console.warn(`找不到 ${p.nameZh} 的圖片`); continue; }
    const res = await fetch(pick.src, { headers: { 'User-Agent': UA } });
    if (!res.ok) { console.warn(`${p.nameZh}: HTTP ${res.status}`); continue; }
    const file = join(dir, `${p.id}.jpg`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    execFileSync('sips', ['-Z', '320', '-s', 'format', 'jpeg', '-s', 'formatOptions', '82', file], { stdio: 'ignore' });
    console.log(`下載 ${p.nameZh} → ${p.id}.jpg`);
    await new Promise((r) => setTimeout(r, 400));
  }
}

const data = await importData();
if (process.argv.includes('--images')) await importImages(data.pokemon);
