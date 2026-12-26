import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/worker.js';

const url = 'https://counterthyme.com/api/events';

async function send({ body = '{"name":"dish_added"}', method = 'POST', headers = {}, success = true, path = url } = {}) {
  const points = [];
  const env = {
    ASSETS: { fetch: async () => new Response('page') },
    EVENTS: { writeDataPoint: point => points.push(point) },
    RL_EVENTS: { limit: async () => ({ success }) },
  };
  const request = new Request(path, {
    method, headers: { Origin: 'https://counterthyme.com', ...headers }, body: method === 'POST' ? body : undefined,
  });
  return { response: await worker.fetch(request, env), points };
}

test('records only the action name', async () => {
  const { response, points } = await send({ headers: { 'CF-Connecting-IP': '192.0.2.7' } });
  assert.equal(response.status, 204);
  assert.deepEqual(points, [{ indexes: ['dish_added'], blobs: ['dish_added'], doubles: [1] }]);
});

test('rejects anything else without recording it', async () => {
  const cases = [
    [400, { body: '{"name":"dish_added","dish":"Stew"}' }],
    [400, { body: '{"name":"Stew"}' }],
    [400, { body: 'null' }],
    [400, { body: 'not json' }],
    [403, { headers: { Origin: 'https://example.com' } }],
    [403, { headers: { 'Sec-Fetch-Site': 'cross-site' } }],
    [405, { method: 'GET' }],
    [429, { success: false }],
  ];
  for (const [status, options] of cases) {
    const { response, points } = await send(options);
    assert.equal(response.status, status, JSON.stringify(options));
    assert.deepEqual(points, []);
  }
});

test('hands every other address to the planner files', async () => {
  const { response } = await send({ method: 'GET', path: 'https://counterthyme.com/recipes' });
  assert.equal(await response.text(), 'page');
});
