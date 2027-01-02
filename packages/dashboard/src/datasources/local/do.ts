import type {
  DODataSource,
  DONamespaceInfo,
  DOInstanceInfo,
  DOFetchResult,
} from '../types'
import type { LocalClient } from './client'

export class LocalDODataSource implements DODataSource {
  private readonly opened = new Map<string, DOInstanceInfo>()

  constructor(private readonly client: LocalClient) {}

  async listNamespaces(): Promise<DONamespaceInfo[]> {
    const res = await this.client.fetch<{ durableObjects: { binding: string; class_name: string }[] }>('/do')
    return res.durableObjects.map(({ binding, class_name }) => ({ name: binding, class_name }))
  }

  async listInstances(): Promise<DOInstanceInfo[]> {
    // A namespace cannot enumerate arbitrary instances. Only show known IDs in this session.
    if (import.meta.env.MODE === 'playground' && !this.opened.size) {
      await this.getInstance('COUNTER', { name: 'sample' })
    }
    return Array.from(this.opened.values())
  }

  async getInstance(binding: string, opts: { name?: string; id?: string }): Promise<{ id: string }> {
    const result = await this.client.fetch<{ id: string; class_name?: string }>(`/do/${binding}/id`, {
      method: 'POST',
      body: JSON.stringify(opts),
    })
    // Published 0.4.2 and 0.5.0 sidecars return only the ID, not the class name.
    const className = result.class_name ?? (await this.listNamespaces()).find(ns => ns.name === binding)?.class_name
    this.opened.set(`${binding}:${result.id}`, { binding, id: result.id, class_name: className ?? binding })
    return result
  }

  async inspectStorage(binding: string, id: string): Promise<unknown> {
    if (!this.opened.has(`${binding}:${id}`)) throw new Error('Open this instance before inspecting it.')
    return this.client.fetch(`/do/${encodeURIComponent(binding)}/${encodeURIComponent(id)}/storage`, {
      cache: 'no-store', redirect: 'error',
    })
  }

  async fetch(binding: string, id: string, path: string, opts?: RequestInit): Promise<DOFetchResult> {
    const response = await this.client.fetchRaw(`/do/${binding}/${id}/fetch${path}`, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        ...opts?.headers,
      },
    })

    const body = await response.text()
    return { status: response.status, body }
  }
}
