const textModel = '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
const embeddingModel = '@cf/baai/bge-small-en-v1.5'

export const aiScenarios = [
  { name: 'chat', status: 200 },
  { name: 'stream', status: 200, complete: true },
  { name: 'tool', status: 200 },
  { name: 'embedding', status: 200 },
  { name: 'rate-limit', status: 429 },
  { name: 'timeout', status: 504 },
  { name: 'bad-tool', status: 200, validArguments: false },
  { name: 'interrupted', status: 200, complete: false },
]

// Fixed examples for testing AI.run consumers. No model, credentials or network fallback.
export const mockAI = {
  async run(model: string, input: { text?: string[]; stream?: boolean; tools?: unknown[] }) {
    if (model === embeddingModel && input.text) {
      const data = input.text.map((_, index) => Array.from({ length: 384 }, (_, i) => Number(i === index)))
      return { shape: [data.length, 384], data }
    }
    if (model !== textModel) throw new Error('No fixture for this model')
    if (input.tools?.length) {
      return { tool_calls: [{ name: 'lookup_order', arguments: { orderId: '1048' } }] }
    }
    const chunks = ['Order 1048 ', 'has shipped.']
    if (input.stream) {
      const encoder = new TextEncoder()
      return new ReadableStream<Uint8Array>({
        start(controller) {
          for (const response of chunks) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ response })}\n\n`))
          controller.enqueue(encoder.encode('data: [DONE]\n\n'))
          controller.close()
        },
      })
    }
    return { response: chunks.join('') }
  },
}

export async function aiFixture(scenario: string): Promise<Response> {
  const headers = new Headers({ 'X-Localflare-Fixture': 'workers-ai', 'Cache-Control': 'no-store' })
  if (scenario === 'rate-limit') {
    headers.set('Retry-After', '5')
    return Response.json({ error: 'Simulated rate limit' }, { status: 429, headers })
  }
  if (scenario === 'timeout') {
    return Response.json({ error: 'Simulated upstream timeout' }, { status: 504, headers })
  }
  if (scenario === 'bad-tool') {
    return Response.json({ tool_calls: [{ name: 'lookup_order', arguments: {} }] }, { headers })
  }
  if (scenario === 'interrupted') {
    headers.set('Content-Type', 'text/event-stream')
    return new Response('data: {"response":"Order 1048 "}\n\n', { headers })
  }
  if (scenario === 'embedding') {
    return Response.json(await mockAI.run(embeddingModel, { text: ['order', 'shipment'] }), { headers })
  }
  if (!['chat', 'stream', 'tool'].includes(scenario)) {
    return Response.json({ error: 'Unknown fixture' }, { status: 404, headers })
  }
  const result = await mockAI.run(textModel, {
    stream: scenario === 'stream',
    tools: scenario === 'tool' ? [{ name: 'lookup_order' }] : undefined,
  })
  if (result instanceof ReadableStream) {
    headers.set('Content-Type', 'text/event-stream')
    return new Response(result, { headers })
  }
  return Response.json(result, { headers })
}
