// Serves the planner's files and records anonymous action counts.
const ACTIONS = ['meal_started', 'dish_added', 'preset_loaded', 'cooking_started'];
const MAX_BODY = 100;

function reply(status, headers = {}) {
  return new Response(null, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...headers } });
}

function sameOrigin(request) {
  const site = request.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin') return false;
  return request.headers.get('Origin') === new URL(request.url).origin;
}

async function readAction(request) {
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) return null;
  try {
    const body = await request.json();
    return Object.keys(body).length === 1 && ACTIONS.includes(body.name) ? body.name : null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/events') return env.ASSETS.fetch(request);
    if (request.method !== 'POST') return reply(405, { Allow: 'POST' });
    if (!sameOrigin(request)) return reply(403);
    const { success } = await env.RL_EVENTS.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' });
    if (!success) return reply(429, { 'Retry-After': '60' });
    const action = await readAction(request);
    if (!action) return reply(400);
    env.EVENTS.writeDataPoint({ indexes: [action], blobs: [action], doubles: [1] });
    return reply(204);
  },
};
