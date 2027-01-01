import { useState } from 'react'
import { Button, Dialog } from '@cloudflare/kumo'
import { useAuth } from '@/datasources'
import { CloudflareClient, hostedStudio } from '@/datasources/remote/client'

interface AuthDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AuthDialog({ open, onOpenChange }: AuthDialogProps) {
  const { credentials, setCredentials, clearCredentials, isAuthenticated } = useAuth()
  const [apiToken, setApiToken] = useState(credentials?.apiToken ?? '')
  const [tokenKind, setTokenKind] = useState<'user' | 'account'>(credentials?.tokenKind ?? 'user')
  const [accountId, setAccountId] = useState(credentials?.accountId ?? '')
  const [r2AccessKeyId, setR2AccessKeyId] = useState(credentials?.r2AccessKeyId ?? '')
  const [isValidating, setIsValidating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!apiToken.trim() || !accountId.trim()) {
      setError('Both fields are required.')
      return
    }

    setIsValidating(true)

    try {
      const client = new CloudflareClient({ apiToken: apiToken.trim(), accountId: accountId.trim() })
      const { valid } = await client.validate(tokenKind)

      if (!valid) {
        setError('Invalid API token. Please check your token and try again.')
        return
      }

      setCredentials({
        apiToken: apiToken.trim(),
        tokenKind,
        accountId: accountId.trim(),
        r2AccessKeyId: r2AccessKeyId.trim() || undefined,
      })
      onOpenChange(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not reach the Cloud Mode connector.')
    } finally {
      setIsValidating(false)
    }
  }

  const handleDisconnect = () => {
    clearCredentials()
    setApiToken('')
    setAccountId('')
    setR2AccessKeyId('')
    setError(null)
    onOpenChange(false)
  }

  // Only the Vite dev server has a /cf-api proxy. Do not send tokens to the hosted SPA.
  if (hostedStudio) {
    return (
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog className="max-w-md p-6">
          <Dialog.Title className="text-lg font-semibold">Cloud Mode is unavailable here</Dialog.Title>
          <Dialog.Description className="my-4 text-sm text-kumo-strong">
            Hosted Studio does not have a Cloudflare API connector. Use Local mode, or run the Studio
            development server for Cloud Mode. No token is needed for local inspection.
          </Dialog.Description>
          <div className="flex items-center justify-between">
            {isAuthenticated && <Button variant="ghost" onClick={handleDisconnect}>Disconnect</Button>}
            <Button onClick={() => onOpenChange(false)}>Close</Button>
          </div>
        </Dialog>
      </Dialog.Root>
    )
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog className="max-w-md p-6">
        <Dialog.Title className="text-lg font-semibold text-kumo-default">Connect to Cloudflare</Dialog.Title>
        <Dialog.Description className="text-sm text-kumo-strong mt-1">
          Enter your Cloudflare API token and Account ID to access remote bindings.
        </Dialog.Description>

        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          <div className="space-y-2">
            <label htmlFor="account-id" className="text-sm font-medium text-kumo-default">
              Account ID
            </label>
            <input
              id="account-id"
              type="text"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              placeholder="e.g. 023e105f4ecef8ad9ca31a8372d0c353"
              className="w-full rounded-md border border-kumo-line bg-kumo-base px-3 py-2 text-sm text-kumo-default placeholder:text-kumo-subtle focus:border-kumo-brand focus:outline-none focus:ring-1 focus:ring-kumo-brand"
            />
            <p className="text-xs text-kumo-subtle">
              Found in Cloudflare Dashboard &gt; Workers & Pages &gt; Account ID
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="token-kind" className="text-sm font-medium">Token type</label>
            <select id="token-kind" value={tokenKind} onChange={event => setTokenKind(event.target.value === 'account' ? 'account' : 'user')}
              className="w-full rounded-md border border-kumo-line bg-kumo-base px-3 py-2 text-sm">
              <option value="user">User API token</option>
              <option value="account">Account API token</option>
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="api-token" className="text-sm font-medium text-kumo-default">
              API Token
            </label>
            <input
              id="api-token"
              type="password"
              value={apiToken}
              onChange={(e) => setApiToken(e.target.value)}
              placeholder="Your Cloudflare API token"
              className="w-full rounded-md border border-kumo-line bg-kumo-base px-3 py-2 text-sm text-kumo-default placeholder:text-kumo-subtle focus:border-kumo-brand focus:outline-none focus:ring-1 focus:ring-kumo-brand"
            />
            <p className="text-xs text-kumo-subtle">
              Use the narrowest permissions needed for your selected account and operation.
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="r2-access-key" className="text-sm font-medium text-kumo-default">
              R2 Access Key ID <span className="text-kumo-subtle font-normal">(optional)</span>
            </label>
            <input
              id="r2-access-key"
              type="text"
              value={r2AccessKeyId}
              onChange={(e) => setR2AccessKeyId(e.target.value)}
              placeholder="e.g. 1a2b3c4d5e6f7g8h9i0j"
              className="w-full rounded-md border border-kumo-line bg-kumo-base px-3 py-2 text-sm text-kumo-default placeholder:text-kumo-subtle focus:border-kumo-brand focus:outline-none focus:ring-1 focus:ring-kumo-brand"
            />
            <p className="text-xs text-kumo-subtle">
              Required for R2 object operations. Create at Cloudflare Dashboard &gt; R2 &gt; Manage API Tokens.
            </p>
          </div>

          {error && (
            <div className="rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 px-3 py-2">
              <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            {isAuthenticated ? (
              <Button
                type="button"
                variant="ghost"
                onClick={handleDisconnect}
                className="text-red-600 dark:text-red-400"
              >
                Disconnect
              </Button>
            ) : (
              <div />
            )}

            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isValidating}>
                {isValidating ? 'Validating...' : isAuthenticated ? 'Update' : 'Connect'}
              </Button>
            </div>
          </div>
        </form>
      </Dialog>
    </Dialog.Root>
  )
}
