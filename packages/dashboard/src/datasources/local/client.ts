// Keep the port selected by the launcher even after client-side navigation.
const initialPort = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('port')
const sessionPort = initialPort && /^\d{1,5}$/.test(initialPort) && Number(initialPort) > 0 && Number(initialPort) <= 65535
  ? initialPort
  : null
export const localPort = import.meta.env.MODE === 'playground' ? '8799' : sessionPort ?? '8788'
const hostname = typeof window !== 'undefined' ? window.location.hostname : ''
const localStudio = ['localhost', '127.0.0.1', '[::1]'].includes(hostname) && window.location.port === '5174'
export const localAddress = `${localStudio ? hostname : 'localhost'}:${localPort}`

export function studioPath(path: string): string {
  if (!sessionPort) return path
  return path.startsWith('#') ? `/?port=${sessionPort}${path}` : `${path}?port=${sessionPort}`
}

export function getApiBase(): string {
  if (import.meta.env.MODE === 'playground') return '/__localflare'
  if (hostname === 'studio.localflare.dev' || localStudio) {
    return `http://${localAddress}/__localflare`
  }

  return '/__localflare'
}

export class LocalClient {
  private readonly baseUrl: string

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl ?? getApiBase()
  }

  getBaseUrl(): string {
    return this.baseUrl
  }

  async fetch<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }))
      throw new Error(error.error || `HTTP ${response.status}`)
    }

    return response.json()
  }

  async fetchRaw(endpoint: string, options?: RequestInit): Promise<Response> {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }

    return response
  }
}
