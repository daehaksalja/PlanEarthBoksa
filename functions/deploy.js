import { requireAuthenticatedUser } from '../lib/pages-auth.mjs';

// functions/deploy.js
export const onRequestOptions = ({ request }) =>
  new Response(null, {
    headers: corsHeaders(request)
  });

export const onRequestPost = async ({ request, env }) => {
  const authError = await requireAuthenticatedUser(request, env);
  if (authError) return withCors(authError, request);

  try {
    // (선택) 세션 검증 로직 추가 가능
    const r = await fetch(env.DEPLOY_HOOK_URL, { method: 'POST' });
    if (!r.ok) throw new Error('deploy hook failed');
    return withCors(json({ ok: true }), request);
  } catch (e) {
    return withCors(json({ ok: false, error: e.message }, 500), request);
  }
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function withCors(response, request) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders(request))) headers.set(key, value);
  return new Response(response.body, { status: response.status, headers });
}

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const headers = {
    'Access-Control-Allow-Methods': 'POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin',
  };
  if (origin === 'https://www.planearth.co.kr' || origin === 'https://planearth.co.kr') {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}
