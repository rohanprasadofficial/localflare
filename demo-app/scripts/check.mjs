import { strict as assert } from 'node:assert'
import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'

const worker = 'http://127.0.0.1:8799'
const studio = 'http://127.0.0.1:5175'
const api = '/__localflare'
const seed = process.argv.includes('--seed')

async function request(path, init = {}, expected = 200) {
  const response = await fetch(worker + path, { ...init, redirect: 'error', signal: AbortSignal.timeout(4000) })
  assert.equal(response.status, expected, `${path}: expected ${expected}, got ${response.status}`)
  return response
}

async function json(path, body, method = 'POST') {
  const init = body === undefined ? {} : {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }
  return (await request(path, init)).json()
}

async function eventually(check, attempts = 30) {
  for (let i = 1; i <= attempts; i++) {
    try {
      return await check()
    } catch (error) {
      if (i === attempts) throw error
      await wait(400)
    }
  }
}

async function verifyTarget() {
  const app = await json('/api')
  assert.equal(app.name, 'Localflare Playground')
  assert.equal(app.endpoints.aiFixtures, '/api/ai/:scenario', 'Expected a disposable playground Worker')
  const health = await request(`${api}/health`)
  assert.equal((await health.json()).status, 'ok')
  assert.equal(health.headers.get('x-localflare-agent'), `${api}/agent`)
  const session = await json(`${api}/agent`)
  assert.equal(session.schemaVersion, 1)
  assert.equal(session.mode, 'launch')
  assert.equal(session.worker, 'demo-app')
  const response = await fetch(`${studio}${api}/bindings`, { redirect: 'error', signal: AbortSignal.timeout(3000) })
  assert.equal((await response.json()).name, 'demo-app')
}

const files = [
  ['STORAGE', 'products/catalog.json', '{"items":["cup","bag"]}', 'application/json'],
  ['STORAGE', 'products/notes.txt', 'Spring collection', 'text/plain'],
  ['UPLOADS', 'inbox/notes.txt', 'Sample upload', 'text/plain'],
  ['BACKUPS', 'daily/users.csv', 'id,name\n1,Alice\n', 'text/csv'],
]

async function seedFixtures() {
  await json(`${api}/kv/CACHE/keys/cart:1048`, { value: '{"items":3}', metadata: { fixture: true } }, 'PUT')
  await json(`${api}/kv/CACHE/keys/cart:1049`, { value: '{"items":1}' }, 'PUT')
  await json(`${api}/kv/SESSIONS/keys/session:demo`, { value: 'sample-user' }, 'PUT')
  for (const [bucket, key, body, contentType] of files) {
    await request(`${api}/r2/${bucket}/objects/${key}`, { method: 'PUT', headers: { 'Content-Type': contentType }, body })
  }
  await request('/api/counter/sample/increment', { method: 'POST' })
}

const checks = {
  async workersAI() {
    const chat = await request('/api/ai/chat')
    assert.equal(chat.headers.get('x-localflare-fixture'), 'workers-ai')
    assert.equal((await chat.json()).response, 'Order 1048 has shipped.')
    const stream = await request('/api/ai/stream')
    assert.match(stream.headers.get('content-type'), /text\/event-stream/)
    const frames = (await stream.text()).trim().split('\n\n')
    assert.equal(frames.pop(), 'data: [DONE]')
    assert.equal(frames.map(frame => JSON.parse(frame.slice(6)).response).join(''), 'Order 1048 has shipped.')
    const tool = await json('/api/ai/tool')
    assert.equal(tool.tool_calls[0].arguments.orderId, '1048')
    const vector = await json('/api/ai/embedding')
    assert.deepEqual(vector.shape, [2, 384])
    assert.deepEqual(vector.data.map(row => row.length), [384, 384])
    const limited = await request('/api/ai/rate-limit', {}, 429)
    assert.equal(limited.headers.get('retry-after'), '5')
    await request('/api/ai/timeout', {}, 504)
    const invalid = await json('/api/ai/bad-tool')
    assert.equal(invalid.tool_calls[0].arguments.orderId, undefined)
    const partial = await request('/api/ai/interrupted')
    assert.match(partial.headers.get('content-type'), /text\/event-stream/)
    const text = await partial.text()
    assert.match(text, /^data: /)
    assert.doesNotMatch(text, /\[DONE\]/)
    await request('/api/ai/unknown', {}, 404)
  },
  async d1() {
    const { results } = await json(`${api}/d1/DB/query`, {
      sql: 'SELECT users.name FROM comments JOIN users ON users.id = comments.user_id',
    })
    assert.ok(results.length >= 3, 'Missing sample users or comments')
    assert.ok((await json('/api/posts')).length > 0, 'Worker cannot read seeded posts')
  },
  async kv() {
    assert.equal((await json('/api/kv/cart:1048')).value, '{"items":3}')
    const cart = await json(`${api}/kv/CACHE/keys/cart:1048?type=json`)
    assert.equal(cart.value.items, 3)
    const first = await json(`${api}/kv/CACHE/keys?limit=1&prefix=cart:`)
    assert.ok(first.cursor, 'Missing KV continuation cursor')
    const second = await json(`${api}/kv/CACHE/keys?prefix=cart:&cursor=${encodeURIComponent(first.cursor)}`)
    assert.equal(second.keys[0].name, 'cart:1049')
    assert.equal((await json(`${api}/kv/SESSIONS/keys/session:demo`)).value, 'sample-user')
  },
  async r2() {
    const first = await json(`${api}/r2/STORAGE/objects?limit=1&prefix=products/`)
    assert.ok(first.cursor, 'Missing R2 continuation cursor')
    const second = await json(`${api}/r2/STORAGE/objects?prefix=products/&cursor=${encodeURIComponent(first.cursor)}`)
    assert.equal(second.objects[0].key, 'products/notes.txt')
    for (const [bucket, key, body] of files) {
      const file = await request(`${api}/r2/${bucket}/objects/${key}`)
      assert.equal(await file.text(), body)
    }
  },
  async durableObjects() {
    const { id } = await json(`${api}/do/COUNTER/id`, { name: 'sample' })
    const fromStudio = await json(`${api}/do/COUNTER/${id}/fetch/storage`)
    const fromWorker = await json('/api/counter/sample')
    assert.equal(typeof fromStudio.value, 'number')
    assert.equal(fromStudio.value, fromWorker.value)
  },
  async queues() {
    const message = { type: 'playground.check', run: randomUUID() }
    await json(`${api}/queues/TASKS/send`, { message })
    await eventually(async () => {
      const { results } = await json(`${api}/d1/DB/query`, {
        sql: 'SELECT id FROM queue_receipts WHERE payload = ? LIMIT 1',
        params: [JSON.stringify(message)],
      })
      assert.ok(results.length, 'Queue consumer did not write its receipt')
    })
  },
  async network() {
    await request('/api/users/not-found', {}, 404)
    const { requests } = await json(`${api}/requests`)
    assert.ok(requests.some(r => r.path === '/api/users/not-found' && r.response?.status === 404), 'Expected a captured 404')
  },
  async logs() {
    const { logs } = await json(`${api}/logs`)
    assert.ok(logs.some(log => log.source === 'request' && log.level === 'error'), 'Missing error log')
  },
}

const results = {}
try {
  await eventually(verifyTarget, seed ? 60 : 1)
  if (seed) await seedFixtures()
  for (const [name, check] of Object.entries(checks)) {
    try {
      await check()
      results[name] = { passed: true }
    } catch (error) {
      results[name] = { passed: false, reason: error.message }
      process.exitCode = 1
    }
  }
} catch (error) {
  results.setup = { passed: false, reason: error.message, hint: 'Start pnpm playground at the repository root.' }
  process.exitCode = 1
}

console.log(JSON.stringify({ passed: !process.exitCode, studio, worker, results, mocked: ['analytics', 'workersAI'] }))
if (seed && !process.exitCode) console.log(`Playground ready: ${studio} | pnpm playground:check to repeat`)
