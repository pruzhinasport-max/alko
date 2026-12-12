// Генерирует mp3 через ElevenLabs для всего, чего ещё нет. Пишет voice/manifest.json.
// Нужны переменные: ELEVENLABS_API_KEY, VOICE_M, VOICE_F. Необязательные: MODEL_PHRASE, MODEL_TOAST, MAX_CREDITS, ONLY (phrase|toast|all)
import fs from 'node:fs';
import crypto from 'node:crypto';
const dir = new URL('.', import.meta.url).pathname;
const KEY = process.env.ELEVENLABS_API_KEY;
const VOICE = { m: (process.env.VOICE_M || '').trim(), f: (process.env.VOICE_F || '').trim() };
const MODEL = { phrase: process.env.MODEL_PHRASE || 'eleven_v3', toast: process.env.MODEL_TOAST || 'eleven_v3' };
const COST = m => /flash|turbo/.test(m) ? 0.5 : 1; // примерная цена в кредитах за символ
const MAX = +(process.env.MAX_CREDITS || 28000);
const ONLY = process.env.ONLY || 'all';
if (!KEY) { console.error('Нет секрета ELEVENLABS_API_KEY'); process.exit(1); }
const texts = JSON.parse(fs.readFileSync(dir + 'texts.json', 'utf8'));
const file = x => {
  const v = VOICE[x.sex], m = MODEL[x.kind];
  const h = crypto.createHash('sha1').update(v + '|' + m + '|' + (x.tts || x.text)).digest('hex').slice(0, 12);
  return `${x.lang}-${x.sex}/${h}.mp3`;
};
// порядок: фразы, потом тосты ru, потом uk; берём сколько влезает в лимит, остальное — при следующем запуске
const rank = x => (x.kind === 'phrase' ? 0 : 10) + (x.lang === 'ru' ? 0 : 5);
const all = texts.filter(x => VOICE[x.sex] && (ONLY === 'all' || ONLY === x.kind) && !fs.existsSync(dir + file(x))).sort((a, b) => rank(a) - rank(b));
const cost = x => (x.tts || x.text).length * COST(MODEL[x.kind]);
let need = 0; const todo = [];
for (const x of all) { if (need + cost(x) > MAX) break; need += cost(x); todo.push(x); }
console.log(`Нужно озвучить: ${all.length} шт. Сейчас: ${todo.length} шт., примерно ${Math.ceil(need)} кредитов (лимит ${MAX}). Останется на потом: ${all.length - todo.length}`);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let done = 0, fail = 0;
async function one(x) {
  const fmt = x.kind === 'phrase' ? 'mp3_44100_64' : 'mp3_44100_32';
  for (let a = 0; a < 4; a++) {
    const r = await fetch(`${process.env.API_BASE || 'https://api.elevenlabs.io'}/v1/text-to-speech/${VOICE[x.sex]}?output_format=${fmt}`, {
      method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text: x.tts || x.text, model_id: MODEL[x.kind], ...(/flash|turbo/.test(MODEL[x.kind]) && !x.noLang ? { language_code: x.lang } : {}),
        voice_settings: /v3/.test(MODEL[x.kind]) ? { stability: 0.0, similarity_boost: 0.8, style: 0.6, use_speaker_boost: true } : { stability: 0.4, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true } })
    });
    if (r.ok) { const p = dir + file(x); fs.mkdirSync(p.replace(/[^/]+$/, ''), { recursive: true }); fs.writeFileSync(p, Buffer.from(await r.arrayBuffer())); done++; return; }
    const msg = (await r.text()).slice(0, 300);
    if (r.status === 401 || r.status === 402 || /quota|credits/i.test(msg)) { console.error('Стоп:', r.status, msg); process.exitCode = 1; throw new Error('stop'); }
    if (r.status === 400 && /language_code/.test(msg)) { x.noLang = true; }
    await sleep(2000 * (a + 1));
  }
  fail++; console.error('Не вышло:', x.lang, x.sex, x.text.slice(0, 40));
}
try {
  const q = [...todo];
  await Promise.all([0, 1].map(async () => { while (q.length) { await one(q.shift()); if (done && done % 20 === 0) console.log('…', done, 'из', todo.length); } }));
} catch (e) { if (e.message !== 'stop') throw e; }
// манифест: только то, что реально лежит на диске
const man = { voices: VOICE, models: MODEL };
for (const x of texts) { const f = file(x); if (VOICE[x.sex] && fs.existsSync(dir + f)) ((man[x.lang] ||= {})[x.sex] ||= {})[x.text] = 'voice/' + f; }
// убрать старые файлы, которых нет в манифесте (после смены голоса или текста)
const keep = new Set(Object.values(man).flatMap(l => typeof l === 'object' ? Object.values(l).flatMap(s => typeof s === 'object' ? Object.values(s) : []) : []));
if (ONLY === 'all' && !fail && !process.exitCode) for (const d of fs.readdirSync(dir)) if (/^(ru|uk)-[mf]$/.test(d)) for (const f of fs.readdirSync(dir + d)) if (!keep.has(`voice/${d}/${f}`)) fs.unlinkSync(dir + d + '/' + f);
fs.writeFileSync(dir + 'manifest.json', JSON.stringify(man));
console.log(`Готово: ${done} новых, ошибок ${fail}. В манифесте: ${keep.size}`);
