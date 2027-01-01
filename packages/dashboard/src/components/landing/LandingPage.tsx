import { ArrowsClockwiseIcon, ArrowUpRightIcon, CopyIcon, CheckIcon } from "@phosphor-icons/react"
import { useState } from "react"
import { localAddress, localPort } from "@/datasources/local/client"
import { StudioMark } from "../layout/StudioMark"

export function CopyText({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt("Copy this text", text)
    }
  }
  return (
    <button className="studio-button" onClick={copy} aria-live="polite">
      {copied ? <CheckIcon /> : <CopyIcon />}{copied ? "Copied" : label}
    </button>
  )
}

export function LandingPage({ onRetry }: { onRetry: () => void }) {
  const prompt = `Start Localflare for my Worker using https://localflare.dev/llms.txt. Use API port ${localPort} if available. Verify local bindings, run a safe local smoke test and return the results and Studio URL. Stop if the target is unclear or remote.`
  return (
    <div className="studio-canvas">
      <div className="studio-frame studio-welcome">
        <header>
          <div className="studio-hub"><StudioMark size={42} /></div>
          <span className="studio-tag">Waiting on {localAddress}</span>
          <h1>Connect your Worker.</h1>
          <p>Give your coding agent the prompt below or start Localflare from your Wrangler project. Keep the terminal open while you use Studio.</p>
          <button onClick={onRetry} className="studio-button secondary"><ArrowsClockwiseIcon />Check connection</button>
        </header>
        <section className="studio-setup">
          <div>
            <span className="studio-label">Coding agent prompt</span>
            <p>{prompt}</p>
          </div>
          <CopyText text={prompt} label="Copy prompt" />
        </section>
        <section className="studio-setup">
          <div>
            <span className="studio-label">Terminal</span>
            <p><code>npx localflare --port {localPort}</code></p>
          </div>
          <CopyText text={`npx localflare --port ${localPort}`} label="Copy command" />
        </section>
        <section className="studio-help-grid">
          <a href="https://localflare.dev/docs/playground">Try the playground <ArrowUpRightIcon /></a>
          <a href="https://localflare.dev/docs/cli-attach-mode">Attach a dev server <ArrowUpRightIcon /></a>
          <a href="https://localflare.dev/docs/browser-issues">Browser permissions <ArrowUpRightIcon /></a>
        </section>
        <p>If the port is correct, check local network permissions for studio.localflare.dev. For Safari or Brave, try another browser to isolate connection issues.</p>
      </div>
    </div>
  )
}
