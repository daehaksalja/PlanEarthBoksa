const AUTH_HEADER_PATTERN = /^Bearer\s+(.+)$/i;

export async function requireAuthenticatedUser(request, env) {
  const authorization = request.headers.get('Authorization') || '';
  const match = authorization.match(AUTH_HEADER_PATTERN);

  if (!match?.[1]) {
    return jsonError('Authentication required', 401);
  }

  const supabaseUrl = String(env.SUPABASE_URL || '').replace(/\/+$/, '');
  const publishableKey = String(env.SUPABASE_PUBLISHABLE_KEY || '');
  if (!supabaseUrl || !publishableKey) {
    return jsonError('Authentication is not configured', 500);
  }

  let response;
  try {
    response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${match[1]}`,
      },
    });
  } catch {
    return jsonError('Authentication service unavailable', 503);
  }

  if (response.status === 401 || response.status === 403) {
    return jsonError('Invalid or expired session', 401);
  }
  if (!response.ok) {
    return jsonError('Authentication service unavailable', 503);
  }

  let user;
  try {
    user = await response.json();
  } catch {
    return jsonError('Invalid authentication response', 503);
  }

  if (!user?.id || user.role !== 'authenticated') {
    return jsonError('Authenticated user required', 403);
  }

  return null;
}

function jsonError(error, status) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
