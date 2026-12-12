// Пробные варианты голосов: voice/test.json -> voice/test/<name>.mp3
import fs from 'node:fs';
const dir = new URL('.', import.meta.url).pathname;
const KEY = process.env.ELEVENLABS_API_KEY;
const T = JSON.parse(fs.readFileSync(dir + 'test.json', 'utf8'));
fs.mkdirSync(dir + 'test', { recursive: true });
for (const x of T) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${x.voice}?output_format=mp3_44100_64`, {
    method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text: x.text, model_id: x.model, voice_settings: x.settings })
  });
  if (r.ok) { fs.writeFileSync(dir + 'test/' + x.name + '.mp3', Buffer.from(await r.arrayBuffer())); console.log('OK', x.name); }
  else console.log('ERR', x.name, r.status, (await r.text()).slice(0, 300));
}
