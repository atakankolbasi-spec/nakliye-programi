// Cloudflare yayın girişi: /api/asistan isteklerini asistana verir, kalan her şey site dosyalarıdır.
import { handle, sinirci, MODEL } from './asistan-api.mjs';
const izin = sinirci();
let baglanti, ayarOnbellek = { t: 0, deger: null };
// Veritabanı adresi ve herkese açık anahtar yayındaki giriş ayarından okunur; gizli anahtar kullanılmaz.
async function baglan(env, kok) {
  if (baglanti) return baglanti;
  const r = await env.ASSETS.fetch(new Request(kok + '/src/nt-public.js'));
  const m = (await r.text()).match(/=\s*(\{.*\})\s*;/s);
  const { url, key } = JSON.parse(m[1]);
  if (!/^https:\/\//.test(url) || !key) throw Error('ayar');
  return (baglanti = { url, key });
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname !== '/api/asistan') return env.ASSETS.fetch(req);
    return handle(req, {
      izin,
      async ayar() {
        if (Date.now() - ayarOnbellek.t < 60000) return ayarOnbellek.deger;
        const { url, key } = await baglan(env, u.origin);
        const r = await fetch(url + '/rest/v1/rpc/asistan_ayar', { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(4000) });
        ayarOnbellek = { t: Date.now(), deger: r.ok ? await r.json() : null };
        return ayarOnbellek.deger;
      },
      async ai(messages) {
        if (!env.AI?.run) throw Error('yz_yok');
        const c = await env.AI.run(MODEL, { temperature: 0.5, max_tokens: 450, messages });
        return typeof c === 'string' ? c : c?.response ?? '';
      },
    });
  },
};
