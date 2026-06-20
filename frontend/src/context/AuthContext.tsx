import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react'
import { login as apiLogin, logout as apiLogout, getMe, getToken, getCurrentUser } from '../lib/api'
import { getUserColor } from '../lib/utils'
import type { User } from '../types'

function attachColor(user: (User & { display_name?: string }) | null): User | null {
  if (!user) return null
  return {
    ...user,
    color: user.color || getUserColor(user.id),
  }
}

interface AuthContextType {
  user: User | null
  token: string | null
  loading: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

interface AuthProviderProps {
  children: ReactNode
}

const DEMO_USERNAME = 'user1'
const DEMO_PASSWORD = '123456'

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const performAutoLogin = useCallback(async () => {
    try {
      const result = await apiLogin(DEMO_USERNAME, DEMO_PASSWORD)
      setToken(result.token)
      setUser(attachColor(result.user))
    } catch (loginError) {
      console.error('Auto login failed:', loginError)
      setToken(null)
      setUser(null)
    }
  }, [])

  const validateToken = useCallback(async () => {
    const storedToken = getToken()
    const storedUser = getCurrentUser()

    if (!storedToken) {
      setLoading(true)
      await performAutoLogin()
      setLoading(false)
      return
    }

    try {
      setToken(storedToken)
      if (storedUser) {
        setUser(attachColor(storedUser))
      }

      const verifiedUser = await getMe()
      setUser(attachColor(verifiedUser))
    } catch {
      apiLogout()
      await performAutoLogin()
    } finally {
      setLoading(false)
    }
  }, [performAutoLogin])

  useEffect(() => {
    void validateToken()
  }, [validateToken])

  const login = useCallback(async (username: string, password: string) => {
    setLoading(true)
    try {
      const result = await apiLogin(username, password)
      setToken(result.token)
      setUser(attachColor(result.user))
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(() => {
    apiLogout()
    setToken(null)
    setUser(null)
  }, [])

  const value: AuthContextType = {
    user,
    token,
    loading,
    login,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
