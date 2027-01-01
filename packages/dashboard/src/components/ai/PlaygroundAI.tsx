import { useState } from 'react'

const scenarios = [
  ['chat', 'Chat response'],
  ['stream', 'Streaming text'],
  ['tool', 'Tool call'],
  ['embedding', 'Embeddings'],
  ['rate-limit', 'Rate limit'],
  ['timeout', 'Timeout'],
  ['bad-tool', 'Invalid arguments'],
  ['interrupted', 'Interrupted stream'],
]

export function PlaygroundAI() {
  const [result, setResult] = useState('')
  const [loading, setLoading] = useState(false)

  async function run(scenario: string) {
    setLoading(true)
    try {
      const response = await fetch(`/api/ai/${scenario}`, { redirect: 'error' })
      if (response.headers.get('x-localflare-fixture') !== 'workers-ai') throw new Error()
      const text = await response.text()
      setResult(`${response.status} · ${scenario}\n${text}`)
    } catch {
      setResult('Could not reach the sample Worker. Check that pnpm playground is running.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="studio-setup">
      <div>
        <strong>Workers AI · Offline fixtures</strong>
        <p>Inspect sample responses in Network. No inference, tool execution or billable calls.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {scenarios.map(([key, label]) => (
            <button key={key} type="button" className="studio-button secondary" disabled={loading} onClick={() => run(key)}>
              {label}
            </button>
          ))}
        </div>
        {result && <pre role="status" className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap break-all text-xs">{result}</pre>}
      </div>
    </section>
  )
}
