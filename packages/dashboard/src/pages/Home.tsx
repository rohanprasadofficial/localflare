import { Link } from "react-router-dom"
import { ArrowRightIcon, ChartBarIcon, GlobeIcon, TerminalIcon } from "@phosphor-icons/react"
import { useBindings } from "@/hooks"
import { useMode } from "@/datasources"
import { localAddress, studioPath } from "@/datasources/local/client"
import { DataTableLoading } from "@/components/ui/data-table"
import { CopyText, LandingPage } from "@/components/landing/LandingPage"
import { ArchitectureDiagram, getBindingGroups } from "@/components/architecture/ArchitectureView"
import { PlaygroundAI } from "@/components/ai/PlaygroundAI"

export function Home() {
  const { mode } = useMode()
  const { data, isLoading, error, refetch } = useBindings()
  const playground = import.meta.env.MODE === "playground"
  if (isLoading) return <div className="p-8"><DataTableLoading /></div>
  if (error || !data) {
    if (mode === "remote" || playground) {
      return (
        <div className="studio-setup">
          <p>{playground ? "Start pnpm playground at the repository root." : "Cloud connection failed. Check your account or switch to Local."}</p>
          <button onClick={() => refetch()} className="studio-button">Retry</button>
        </div>
      )
    }
    return <LandingPage onRetry={() => refetch()} />
  }

  const groups = getBindingGroups(data.bindings)
  const resources = groups.filter(group => group.path !== "#variables")
  const count = resources.reduce((sum, group) => sum + group.items.length, 0)
  return (
    <div className="studio-canvas">
      <div className="studio-frame">
        <header className="studio-heading">
          <span className="studio-tag">
            {playground ? "Playground · Disposable fixtures" : mode === "remote" ? "Cloud · Live resources" : `Local session · ${localAddress}`}
          </span>
          <h1>{data.name || "Your Worker"}</h1>
          <p>{count} resource bindings · {data.bindings.vars.length} variables</p>
        </header>
        {playground && (
          <section className="studio-setup">
            <div>
              <strong>Run the local checks</strong>
              <p>Run <code>pnpm -s playground:check</code> at the repository root. Inspect the results below. Analytics uses mock data.</p>
            </div>
            <CopyText text="pnpm -s playground:check" label="Copy command" />
          </section>
        )}
        {playground && <PlaygroundAI />}
        <section className="studio-architecture" aria-label="Worker bindings">
          {groups.length
            ? <ArchitectureDiagram workerName={data.name} groups={groups} />
            : <p>No bindings found. Check the selected project and configuration.</p>}
        </section>
        <nav aria-label="Inspect activity" className="studio-help-grid">
          {mode === "local" && <>
            <Link to={studioPath("/network")}><GlobeIcon />Network <ArrowRightIcon /></Link>
            <Link to={studioPath("/logs")}><TerminalIcon />Tail logs <ArrowRightIcon /></Link>
          </>}
          <Link to={studioPath("/analytics")}><ChartBarIcon />Analytics Explorer <ArrowRightIcon /></Link>
        </nav>
        {data.bindings.vars.length > 0 && (
          <section id="variables" className="studio-vars">
            <h2>Environment variables</h2>
            {data.bindings.vars.map(variable => (
              <div key={variable.key}>
                <code>{variable.key}</code>
                <code>{variable.isSecret ? "••••••••" : JSON.stringify(variable.value)}</code>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  )
}
