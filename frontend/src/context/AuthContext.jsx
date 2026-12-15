import { createContext, useContext, useEffect, useState } from 'react'
import { authApi } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('hb_token')
    if (!token) {
      setLoading(false)
      return
    }
    authApi
      .me()
      .then((u) => setUser(u))
      .catch(() => {
        localStorage.removeItem('hb_token')
        setUser(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = async (email, password) => {
    const res = await authApi.login({ email, password })
    localStorage.setItem('hb_token', res.access_token)
    setUser(res.user)
    return res.user
  }

  const register = async (payload) => {
    const res = await authApi.register(payload)
    localStorage.setItem('hb_token', res.access_token)
    setUser(res.user)
    return res.user
  }

  const refreshMe = async () => {
    const u = await authApi.me()
    setUser(u)
    return u
  }

  const logout = () => {
    localStorage.removeItem('hb_token')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, refreshMe, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
