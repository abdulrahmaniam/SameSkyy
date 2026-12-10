/**
 * Optional Cloudflare Pages Function for the in-game reply form.
 *
 * Set these environment variables in the Pages project:
 *   DISCORD_WEBHOOK_URL  - required
 *   ALLOWED_ORIGINS      - optional comma-separated extra origins
 *
 * Same-origin requests are allowed automatically. Leave the function
 * deployed only if you want the reply form. The frontend hides the
 * form when CONFIG.replyEndpoint is empty.
 */

const LOCAL_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:4174',
  'http://127.0.0.1:4174',
]);

const EXPECTED_NAME = 'Message';
const MAX_MESSAGE_LENGTH = 2000;
const MAX_CONTEXT_LENGTH = 80;

function allowedOrigins(env) {
  const configured = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  return new Set([...LOCAL_ORIGINS, ...configured]);
}

function originAllowed(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (!origin) return true;

  try {
    if (origin === new URL(request.url).origin) return true;
  } catch {
    return false;
  }

  return allowedOrigins(env).has(origin);
}

function corsHeaders(request, env) {
  const headers = new Headers({
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  });

  const origin = request.headers.get('Origin');
  if (origin && originAllowed(request, env)) {
    headers.set('Access-Control-Allow-Origin', origin);
  }

  return headers;
}

function jsonResponse(request, env, status, body) {
  const headers = corsHeaders(request, env);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(body), { status, headers });
}

export async function onRequestOptions({ request, env }) {
  if (!originAllowed(request, env)) {
    return new Response(null, { status: 403, headers: corsHeaders(request, env) });
  }

  return new Response(null, { status: 204, headers: corsHeaders(request, env) });
}

export async function onRequestPost({ request, env }) {
  if (!originAllowed(request, env)) {
    return jsonResponse(request, env, 403, { error: 'Origin is not allowed.' });
  }

  const contentLength = Number(request.headers.get('Content-Length') || 0);
  if (contentLength > 16000) {
    return jsonResponse(request, env, 413, { error: 'Reply is too large.' });
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(request, env, 400, { error: 'Request must contain valid JSON.' });
  }

  const context = typeof payload?.context === 'string' ? payload.context.trim() : '';

  if (
    !payload ||
    payload.name !== EXPECTED_NAME ||
    !context ||
    context.length > MAX_CONTEXT_LENGTH ||
    typeof payload.message !== 'string' ||
    !payload.message.trim() ||
    payload.message.length > MAX_MESSAGE_LENGTH
  ) {
    return jsonResponse(request, env, 400, { error: 'Reply fields are invalid.' });
  }

  if (!env.DISCORD_WEBHOOK_URL) {
    return jsonResponse(request, env, 503, { error: 'Reply delivery is not configured.' });
  }

  let webhookUrl;
  try {
    webhookUrl = new URL(env.DISCORD_WEBHOOK_URL);
  } catch {
    return jsonResponse(request, env, 503, { error: 'Reply delivery is not configured.' });
  }

  if (
    webhookUrl.protocol !== 'https:' ||
    webhookUrl.hostname !== 'discord.com' ||
    !webhookUrl.pathname.startsWith('/api/webhooks/')
  ) {
    return jsonResponse(request, env, 503, { error: 'Reply delivery is not configured.' });
  }

  try {
    const discordResponse = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: payload.name,
        embeds: [
          {
            title: context,
            description: payload.message,
            color: 0xb72f56,
            timestamp: new Date().toISOString(),
          },
        ],
        allowed_mentions: { parse: [] },
      }),
    });

    if (!discordResponse.ok) {
      console.error('Discord webhook returned HTTP', discordResponse.status);
      return jsonResponse(request, env, 502, { error: 'Discord could not accept the reply.' });
    }

    return jsonResponse(request, env, 200, { ok: true });
  } catch {
    console.error('Discord reply delivery failed.');
    return jsonResponse(request, env, 502, { error: 'Reply could not be delivered.' });
  }
}
