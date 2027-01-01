import { Outlet, useLocation } from 'react-router-dom'
import { TooltipProvider } from '@cloudflare/kumo'
import { useMode } from '@/datasources'
import { hostedStudio } from '@/datasources/remote/client'
import { Sidebar } from './Sidebar'

export function Layout() {
  const { pathname } = useLocation()
  const { mode, setMode } = useMode()
  return (
    <TooltipProvider>
      <div className="studio-shell">
        <Sidebar />
        <main className="studio-main" key={`${mode}:${pathname}`}>
          {hostedStudio && mode === 'remote' ? (
            <div className="studio-setup">
              <p>Cloud Mode is unavailable on hosted Studio. Your saved settings have not been changed.</p>
              <button className="studio-button" onClick={() => setMode('local')}>Switch to Local</button>
            </div>
          ) : <Outlet />}
        </main>
      </div>
    </TooltipProvider>
  )
}
