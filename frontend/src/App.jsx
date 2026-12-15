import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Navbar from './components/Navbar'
import LandingPage from './pages/LandingPage'
import AuthPage from './pages/AuthPage'
import RestaurantDashboard from './pages/RestaurantDashboard'
import WelfareDashboard from './pages/WelfareDashboard'
import ImpactPage from './pages/ImpactPage'

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth()
  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Restoring session...</div>
  }
  if (!user) return <Navigate to="/auth" replace />
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'restaurant' ? '/restaurant' : '/welfare'} replace />
  }
  return children
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-slate-50">
          <Navbar />
          <main>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/impact" element={<ImpactPage />} />
              <Route
                path="/restaurant"
                element={
                  <ProtectedRoute allowedRoles={['restaurant']}>
                    <RestaurantDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/welfare"
                element={
                  <ProtectedRoute allowedRoles={['welfare']}>
                    <WelfareDashboard />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  )
}
