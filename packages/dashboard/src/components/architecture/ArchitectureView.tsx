import { Link } from "react-router-dom"
import { DatabaseIcon, FolderIcon, HardDriveIcon, KeyIcon, QueueIcon, StackIcon } from "@phosphor-icons/react"
import type { BindingsResponse } from "@/datasources/types"
import { studioPath } from "@/datasources/local/client"
import { StudioMark } from "../layout/StudioMark"

export function getBindingGroups(bindings: BindingsResponse["bindings"]) {
  return [
    { label: "D1 Databases", icon: DatabaseIcon, path: "/d1", items: bindings.d1.map(d => ({ name: d.binding, detail: d.database_name })) },
    { label: "KV Namespaces", icon: HardDriveIcon, path: "/kv", items: bindings.kv.map(k => ({ name: k.binding, detail: "" })) },
    { label: "R2 Buckets", icon: FolderIcon, path: "/r2", items: bindings.r2.map(b => ({ name: b.binding, detail: b.bucket_name })) },
    { label: "Durable Objects", icon: StackIcon, path: "/do", items: bindings.durableObjects.map(d => ({ name: d.binding, detail: d.class_name })) },
    { label: "Queues", icon: QueueIcon, path: "/queues", items: bindings.queues.producers.map(q => ({ name: q.binding, detail: q.queue })) },
    { label: "Variables", icon: KeyIcon, path: "#variables", items: bindings.vars.map(v => ({ name: v.key, detail: v.isSecret ? "secret" : "" })) },
  ].filter(group => group.items.length)
}

type Groups = ReturnType<typeof getBindingGroups>

function Branch({ groups }: { groups: Groups }) {
  return (
    <div className="studio-branch">
      {groups.map(({ label, path, items, icon: Icon }) => (
        <Link
          key={path}
          to={studioPath(path)}
          className="studio-node"
          onClick={path === "#variables" ? () => document.getElementById("variables")?.scrollIntoView() : undefined}
        >
          <strong><Icon size={17} />{label}<span>{items.length}</span></strong>
          {items.slice(0, 4).map(({ name, detail }) => (
            <span key={name} title={detail || name}><code>{name}</code><small>{detail}</small></span>
          ))}
          {items.length > 4 && <small>+{items.length - 4} more</small>}
        </Link>
      ))}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {groups.map(({ path }, index) => {
          const y = (index + .5) * 100 / groups.length
          const curve = `M0 ${y} C50 ${y} 50 50 100 50`
          return (
            <g key={path}>
              <path d={curve} vectorEffect="non-scaling-stroke" />
              <path d={curve} pathLength="100" vectorEffect="non-scaling-stroke" className="studio-signal" />
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function ArchitectureDiagram({ workerName, groups }: { workerName: string; groups: Groups }) {
  const split = Math.ceil(groups.length / 2)
  return (
    <div className="studio-map">
      <Branch groups={groups.slice(0, split)} />
      <div className="studio-hub">
        <StudioMark size={37} />
        <strong>{workerName}</strong>
      </div>
      <Branch groups={groups.slice(split)} />
    </div>
  )
}
