/**
 * Romero's Tracker Wallets — intermediario del historial de BNB Chain (BSC).
 *
 * Guarda la clave de NodeReal (MegaNode) como secreto NODEREAL_KEY en Cloudflare y
 * reenvía SOLO consultas de transferencias de una dirección (nr_getAssetTransfers) y el
 * número de bloque actual (eth_blockNumber). Nunca devuelve la clave.
 *  - Solo acepta peticiones desde la web de la app (ALLOWED_ORIGINS).
 *  - Guarda las respuestas en la caché de Cloudflare para no gastar la cuota.
 *  - Límite de 60 consultas por minuto por usuario (aproximado).
 * Si se acaba la cuota gratuita de NodeReal, NodeReal no cobra: devuelve error y la app
 * deja de mostrar el historial de BSC hasta el mes siguiente.
 */
const ALLOWED_ORIGINS = [
  'https://romerowallets.web.app',
  'https://romero-tracker-wallets.web.app',
  'https://romero-tracker-wallets.firebaseapp.com',
];
const UPSTREAM = 'https://bsc-mainnet.nodereal.io/v1/';
const ADDR = /^0x[0-9a-fA-F]{40}$/;
const HEX = /^0x[0-9a-fA-F]{1,16}$/;
const PARAM_KEYS = new Set(['category', 'fromBlock', 'toBlock', 'fromAddress', 'toAddress', 'contractAddresses', 'order', 'maxCount', 'pageKey', 'excludeZeroValue', 'withMetadata', 'pageSize', 'pageToken']);
const hits = new Map();

/** Acepta la clave tal cual o la dirección completa (https://bsc-mainnet.nodereal.io/v1/CLAVE), sin espacios. */
function cleanKey(k) {
  let s = String(k || '').trim();
  const i = s.indexOf('/v1/');
  if (i >= 0) s = s.slice(i + 4);
  return s.replace(/[^0-9a-zA-Z]/g, '');
}
async function upstream(key, body) {
  return fetch(UPSTREAM + key, { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'rtw-bsc/1.0' }, body });
}

async function sha(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function checkParams(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return 'params';
  for (const k of Object.keys(p)) if (!PARAM_KEYS.has(k)) return 'param ' + k;
  if (!p.fromAddress && !p.toAddress) return 'address required';
  if (p.fromAddress && !ADDR.test(p.fromAddress)) return 'fromAddress';
  if (p.toAddress && !ADDR.test(p.toAddress)) return 'toAddress';
  for (const k of ['fromBlock', 'toBlock']) if (p[k] != null && p[k] !== 'latest' && !HEX.test(p[k])) return k;
  if (p.contractAddresses != null && (!Array.isArray(p.contractAddresses) || p.contractAddresses.length > 100 || !p.contractAddresses.every(a => ADDR.test(a)))) return 'contractAddresses';
  return '';
}

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get('Origin') || '';
    const ok = ALLOWED_ORIGINS.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': ok ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const KEY = cleanKey(env.NODEREAL_KEY);
    if (req.method === 'GET') {
      // Comprobación: abre la dirección del Worker en el navegador (no muestra la clave).
      let nodereal = 'sin probar';
      if (KEY) {
        try {
          const t = await upstream(KEY, JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] }));
          const txt = await t.text();
          nodereal = t.ok && txt.includes('"result"') ? 'OK' : 'ERROR ' + t.status + ' (revisa la clave)';
        } catch { nodereal = 'sin conexión'; }
      }
      return json({ ok: true, service: 'rtw-bsc', key: KEY ? 'configurada (' + KEY.length + ' caracteres)' : 'FALTA NODEREAL_KEY', nodereal });
    }
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    if (!ok) return json({ error: 'origin not allowed' }, 403);
    if (!KEY) return json({ error: 'missing NODEREAL_KEY' }, 500);

    const ip = req.headers.get('CF-Connecting-IP') || '?';
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter(t => now - t < 60000);
    if (recent.length >= 60) return json({ error: 'rate limit' }, 429);
    recent.push(now); hits.set(ip, recent);
    if (hits.size > 5000) hits.clear();

    let body;
    try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
    if (!body || !Array.isArray(body.params)) return json({ error: 'bad request' }, 400);
    let ttl = 5;
    if (body.method === 'nr_getAssetTransfers') {
      const bad = checkParams(body.params[0]);
      if (bad || body.params.length !== 1) return json({ error: 'not allowed: ' + (bad || 'params') }, 400);
      const p = body.params[0];
      // Tramos ya cerrados (con toBlock concreto) no cambian: caché de un día. El resto, 5 minutos.
      ttl = p.toBlock && p.toBlock !== 'latest' ? 86400 : p.pageKey ? 86400 : 300;
    } else if (body.method === 'eth_blockNumber') {
      if (body.params.length) return json({ error: 'not allowed' }, 400);
    } else return json({ error: 'method not allowed' }, 400);

    const clean = JSON.stringify({ jsonrpc: '2.0', id: 1, method: body.method, params: body.params });
    const cache = caches.default;
    const cacheKey = new Request('https://cache.rtw-bsc/' + (await sha(clean)));
    const hit = await cache.match(cacheKey);
    if (hit) return new Response(await hit.text(), { headers: { ...cors, 'Content-Type': 'application/json', 'X-Cache': 'HIT' } });

    let r;
    try {
      r = await upstream(KEY, clean);
    } catch {
      return json({ error: 'upstream unreachable' }, 502);
    }
    const text = (await r.text()).split(KEY).join('***');
    if (r.ok && !/"error"\s*:/.test(text)) ctx.waitUntil(cache.put(cacheKey, new Response(text, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=' + ttl } })));
    return new Response(text, { status: r.status, headers: { ...cors, 'Content-Type': 'application/json', 'X-Cache': 'MISS' } });
  },
};
