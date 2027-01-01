import { Outlet, useLocation } from 'react-router-dom'
import { TooltipProvider } from '@cloudflare/kumo'
import { Sidebar } from './Sidebar'

export function Layout() {
  const { pathname } = useLocation()
  return (
    <TooltipProvider>
      <div className="studio-shell">
        <Sidebar />
        <main className="studio-main" key={pathname}>
          <Outlet />
        </main>
      </div>
    </TooltipProvider>
  )
}
