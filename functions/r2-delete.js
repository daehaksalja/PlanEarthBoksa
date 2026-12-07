// body: { urls?: string[], paths?: string[] } -> R2 객체 삭제
import { requireAuthenticatedUser } from '../lib/pages-auth.mjs';

export const onRequest = async ({ request, env }) => {
  const origin = request.headers.get('Origin') || '';
  if (request.method === 'OPTIONS') return cors(new Response(null, { status: 204 }), origin);
  if (request.method !== 'POST')   return cors(json({ error: 'POST only' }, 405), origin);

  const authError = await requireAuthenticatedUser(request, env);
  if (authError) return cors(authError, origin);

  try {
    const body = await request.json();
    const urls  = Array.isArray(body?.urls)  ? body.urls  : [];
    const paths = Array.isArray(body?.paths) ? body.paths : [];

    const toDelete = new Set();
    for (const u of urls){ if(!u) continue; const key = urlToKey(u); if(key) toDelete.add(key); }
    for (const p of paths){ if(!p) continue; toDelete.add(String(p).replace(/^\/+/,'')); }

    const deleted = [];
    for (const key of toDelete){
      const head = await env.BUCKET.head(key);
      await env.BUCKET.delete(key);
      deleted.push({ key, existed: !!head });
    }
    return cors(json({ deleted }), origin);
  } catch (e) {
    return cors(json({ error: e?.message || 'delete fail' }, 500), origin);
  }
};

function json(obj, status=200){ return new Response(JSON.stringify(obj), { status, headers:{'Content-Type':'application/json'} }); }
function cors(res, origin){ const h=new Headers(res.headers); if(isAllowedOrigin(origin)) h.set('Access-Control-Allow-Origin', origin);
  h.set('Vary','Origin'); h.set('Access-Control-Allow-Methods','POST, OPTIONS'); h.set('Access-Control-Allow-Headers','Content-Type, Authorization');
  return new Response(res.body, { status:res.status, headers:h }); }
function isAllowedOrigin(origin){ return origin === 'https://www.planearth.co.kr' || origin === 'https://planearth.co.kr'; }
function urlToKey(u){ try{ if(/^https?:\/\//i.test(u)){ const { pathname } = new URL(u); return decodeURIComponent(pathname.replace(/^\/+/,'')); } return String(u).replace(/^\/+/, ''); }catch{ return String(u).replace(/^\/+/, ''); } }
