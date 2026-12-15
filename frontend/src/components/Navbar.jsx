import { Link, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, Leaf, LogOut, MapPin, UtensilsCrossed } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Navbar() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/auth')
  }

  const navLinkClass = (path) =>
    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
      location.pathname === path
        ? 'bg-emerald-50 text-emerald-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-slate-900">HarvestBridge</span>
            <span className="hidden text-xs text-slate-500 sm:block">Surplus Food Rescue Network</span>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-2">
          {user?.role === 'welfare' && (
            <Link to="/welfare" className={navLinkClass('/welfare')}>
              <MapPin className="h-4 w-4" />
              <span>Live Rescue Feed</span>
            </Link>
          )}
          {user?.role === 'restaurant' && (
            <Link to="/restaurant" className={navLinkClass('/restaurant')}>
              <UtensilsCrossed className="h-4 w-4" />
              <span>Kitchen Console</span>
            </Link>
          )}
          <Link to="/impact" className={navLinkClass('/impact')}>
            <BarChart3 className="h-4 w-4" />
            <span>Impact Analytics</span>
          </Link>

          {user ? (
            <div className="ml-2 flex items-center gap-2 border-l border-slate-200 pl-3">
              <div className="hidden text-right sm:block">
                <p className="text-xs font-semibold text-slate-800">{user.full_name}</p>
                <p className="text-[11px] uppercase tracking-wide text-emerald-700">
                  {user.role === 'restaurant'
                    ? user.restaurant_profile?.name || 'Kitchen'
                    : user.welfare_profile?.organization_name || 'Welfare Partner'}
                </p>
              </div>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="ml-2 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Sign In
            </Link>
          )}
        </nav>
      </div>
    </header>
  )
}
