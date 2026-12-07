// FormData(file, workId, slug, kind='cover'|'gallery', seq?) -> 업로드 후 퍼블릭 URL
import { requireAuthenticatedUser } from '../lib/pages-auth.mjs';

export const onRequest = async ({ request, env }) => {
  const origin = request.headers.get('Origin') || '';
  if (request.method === 'OPTIONS') return cors(new Response(null, { status: 204 }), origin);
  if (request.method !== 'POST')   return cors(json({ error: 'POST only' }, 405), origin);

  const authError = await requireAuthenticatedUser(request, env);
  if (authError) return cors(authError, origin);

  try {
    const form = await request.formData();
    const file   = form.get('file');
    const workId = String(form.get('workId')||'').trim();
    const slug   = String(form.get('slug')||'').trim();
    const kind   = String(form.get('kind')||'cover');
    const seq    = form.get('seq') ? Number(form.get('seq')) : null;

    if (!file)   return cors(json({ error:'file 누락' },400), origin);
    if (!workId) return cors(json({ error:'workId 누락' },400), origin);
    if (!slug)   return cors(json({ error:'slug 누락' },400), origin);
    if (kind!=='cover' && kind!=='gallery') return cors(json({ error:'kind 값은 cover|gallery' },400), origin);

    const ext  = extFromFile(file) || 'jpg';
    const mime = contentTypeFromExt(ext);
    const id4  = workId.padStart(4,'0');

    const name = (kind==='cover')
      ? `${id4}_${slug}.${ext}`
      : `${id4}_${slug}_${String(seq ?? 0).padStart(4,'0')}.${ext}`;

    const path = (kind==='cover') ? `works/${name}` : `images/${name}`;

    await env.BUCKET.put(path, file.stream(), { httpMetadata: { contentType: mime } });

    const url = joinUrl(env.R2_PUBLIC_URL, path);
    return cors(json({ url, path }), origin);
  } catch (e) {
    return cors(json({ error: e?.message || 'upload fail' }, 500), origin);
  }
};

function json(obj, status=200){ return new Response(JSON.stringify(obj), { status, headers:{'Content-Type':'application/json'} }); }
function cors(res, origin){ const h=new Headers(res.headers); if(isAllowedOrigin(origin)) h.set('Access-Control-Allow-Origin', origin);
  h.set('Vary','Origin'); h.set('Access-Control-Allow-Methods','POST, OPTIONS'); h.set('Access-Control-Allow-Headers','Content-Type, Authorization');
  return new Response(res.body, { status:res.status, headers:h }); }
function isAllowedOrigin(origin){ return origin === 'https://www.planearth.co.kr' || origin === 'https://planearth.co.kr'; }
function extFromFile(file){
  const n=(file.name||'').toLowerCase();
  const m=n.match(/\.(jpg|jpeg|png|webp|gif|avif)$/i);
  if(m) return (m[1]==='jpeg'?'jpg':m[1]).toLowerCase();
  const t=(file.type||'').toLowerCase();
  if(t.includes('jpeg')) return 'jpg'; if(t.includes('png')) return 'png'; if(t.includes('webp')) return 'webp';
  if(t.includes('gif')) return 'gif'; if(t.includes('avif')) return 'avif'; return null;
}
function contentTypeFromExt(ext){
  switch(ext){ case 'jpg':return 'image/jpeg'; case 'png':return 'image/png'; case 'webp':return 'image/webp'; case 'gif':return 'image/gif'; case 'avif':return 'image/avif'; default:return 'application/octet-stream'; }
}
function joinUrl(prefix, path){ return `${String(prefix||'').replace(/\/+$/,'')}/${String(path||'').replace(/^\/+/,'')}`; }
