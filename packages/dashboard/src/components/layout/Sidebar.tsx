import { useState } from "react"
import { NavLink } from "react-router-dom"
import {
  DatabaseIcon,
  HardDriveIcon,
  FolderIcon,
  StackIcon,
  QueueIcon,
  GlobeIcon,
  TerminalIcon,
  ChartBarIcon,
  CaretLeftIcon,
  CaretRightIcon,
  HouseIcon,
  SunIcon,
  MoonIcon,
  CaretDownIcon,
  BookOpenIcon,
  type Icon,
} from "@phosphor-icons/react"
import { Surface, Button, cn } from "@cloudflare/kumo"
import { useBindings } from "@/hooks"
import { useMode } from "@/datasources"
import { useTheme } from "@/components/layout/ThemeProvider"
import { ModeToggle } from "./ModeToggle"
import { localAddress, studioPath } from "@/datasources/local/client"
import { hostedStudio } from "@/datasources/remote/client"
import { StudioMark } from "./StudioMark"

interface NavItem {
  icon: Icon
  label: string
  path: string
}

interface NavGroup {
  title: string
  items: NavItem[]
  defaultOpen?: boolean
}

const navGroups: NavGroup[] = [
  {
    title: "Storage",
    defaultOpen: true,
    items: [
      { icon: DatabaseIcon, label: "D1 Databases", path: "/d1" },
      { icon: HardDriveIcon, label: "KV Namespaces", path: "/kv" },
      { icon: FolderIcon, label: "R2 Buckets", path: "/r2" },
    ],
  },
  {
    title: "Compute",
    defaultOpen: true,
    items: [
      { icon: StackIcon, label: "Durable Objects", path: "/do" },
      { icon: QueueIcon, label: "Queues", path: "/queues" },
    ],
  },
  {
    title: "Monitoring",
    defaultOpen: true,
    items: [
      { icon: GlobeIcon, label: "Network", path: "/network" },
      { icon: TerminalIcon, label: "Tail Logs", path: "/logs" },
    ],
  },
]

export function Sidebar() {
  const [isCollapsed, setIsCollapsed] = useState(() => window.matchMedia("(max-width: 760px)").matches)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(navGroups.map((g) => [g.title, g.defaultOpen ?? true]))
  )
  const { mode: themeMode, toggle } = useTheme()
  const { mode: dsMode } = useMode()

  const { data: bindings, isError, isLoading } = useBindings()

  const connectionStatus = hostedStudio && dsMode === 'remote' ? 'disconnected'
    : isLoading ? "connecting" : isError ? "disconnected" : "connected"

  const toggleGroup = (title: string) => {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }))
  }

  return (
    <Surface
      as="aside"
      data-sidebar-open={!isCollapsed}
      className={cn(
        "studio-side flex shrink-0 flex-col border-r border-kumo-line bg-kumo-base",
        isCollapsed ? "w-14" : "w-60"
      )}
    >
      {/* Header */}
      <div className="flex h-16 shrink-0 items-center border-b border-kumo-line px-3">
        {!isCollapsed && (
          <NavLink to={studioPath("/")} className="flex items-center gap-2 font-semibold tracking-tight">
            <StudioMark />
            Localflare <span className="text-kumo-strong font-normal">Studio</span>
          </NavLink>
        )}
        <div className={cn("ml-auto", isCollapsed && "mx-auto")}>
          <Button
            variant="ghost"
            shape="square"
            size="xs"
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setIsCollapsed(!isCollapsed)}
          >
            {isCollapsed ? <CaretRightIcon size={14} /> : <CaretLeftIcon size={14} />}
          </Button>
        </div>
      </div>

      {/* Mode Toggle */}
      {!isCollapsed && (
        <div className="px-4 py-4 border-b border-kumo-line">
          <div className="studio-label mb-1">Project</div>
          <div className="mb-3 truncate font-mono text-sm">{bindings?.name ?? "No project"}</div>
          {import.meta.env.MODE === 'playground'
            ? <span className="studio-tag">Local playground</span>
            : <ModeToggle />}
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3" aria-label="Studio" onClick={event => {
        if ((event.target as Element).closest('a') && window.matchMedia("(max-width: 760px)").matches) setIsCollapsed(true)
      }}>
        {/* Home */}
        <div className="px-2">
          <SidebarLink
            to="/"
            end
            icon={HouseIcon}
            label="Overview"
            isCollapsed={isCollapsed}
          />
        </div>

        {/* Groups */}
        {navGroups.map((group) => (
          <div key={group.title} className="mt-3">
            {!isCollapsed && (
              <button
                onClick={() => toggleGroup(group.title)}
                className="studio-label flex w-full items-center justify-between px-4 py-1.5"
                aria-expanded={openGroups[group.title]}
              >
                {group.title}
                <CaretDownIcon
                  size={10}
                  className={cn(
                    "transition-transform",
                    !openGroups[group.title] && "-rotate-90"
                  )}
                />
              </button>
            )}
            {(isCollapsed || openGroups[group.title]) && (
              <div className="mt-0.5 px-2 space-y-px">
                {group.items.map((item) => (
                  <SidebarLink
                    key={item.path}
                    to={item.path}
                    icon={item.icon}
                    label={item.label}
                    isCollapsed={isCollapsed}
                  />
                ))}
              </div>
            )}
          </div>
        ))}

        {/* Analytics */}
        <div className="mt-3 px-2">
          <SidebarLink
            to="/analytics"
            icon={ChartBarIcon}
            label="Analytics Explorer"
            isCollapsed={isCollapsed}
          />
        </div>
      </nav>

      {/* Footer */}
      <a className="studio-help" href="https://localflare.dev/docs" target="_blank" rel="noreferrer" aria-label="Documentation">
        <BookOpenIcon size={16} />{!isCollapsed && "Documentation"}
      </a>
      <div className="border-t border-kumo-line p-2">
        <div className={cn("flex items-center gap-2", isCollapsed ? "justify-center" : "px-2")}>
          <span
            className={cn(
              "size-1.5 rounded-full shrink-0",
              connectionStatus === "connected" && "bg-green-500",
              connectionStatus === "connecting" && "bg-yellow-500 animate-pulse",
              connectionStatus === "disconnected" && "bg-red-500"
            )}
          />
          {!isCollapsed && (
            <span className="flex-1 text-[11px] text-kumo-subtle truncate">
              {connectionStatus === "connected" && (
                dsMode === 'remote' ? 'Remote' : localAddress
              )}
              {connectionStatus === "connecting" && "Connecting..."}
              {connectionStatus === "disconnected" && "Disconnected"}
            </span>
          )}
          <Button
            variant="ghost"
            shape="square"
            size="xs"
            aria-label={themeMode === "light" ? "Switch to dark mode" : "Switch to light mode"}
            onClick={toggle}
          >
            {themeMode === "light" ? <MoonIcon size={14} /> : <SunIcon size={14} />}
          </Button>
        </div>
      </div>
    </Surface>
  )
}

interface SidebarLinkProps {
  to: string
  end?: boolean
  icon: Icon
  label: string
  isCollapsed: boolean
}

function SidebarLink({ to, end, icon: IconComponent, label, isCollapsed }: SidebarLinkProps) {
  return (
    <NavLink
      to={studioPath(to)}
      aria-label={label}
      title={isCollapsed ? label : undefined}
      end={end}
      className={({ isActive }) =>
        cn(
          "studio-nav-link flex items-center gap-2.5 px-2.5 py-2 text-[13px] transition-colors",
          isCollapsed && "justify-center px-2",
          isActive
            ? "bg-kumo-tint text-kumo-default font-medium"
            : "text-kumo-strong hover:bg-kumo-tint/60 hover:text-kumo-default"
        )
      }
    >
      <IconComponent size={16} className="shrink-0" />
      {!isCollapsed && <span className="truncate">{label}</span>}
    </NavLink>
  )
}
