import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react'
import { io, Socket } from 'socket.io-client'
import { listNotifications, markNotificationRead, markAllNotificationsRead } from '../lib/api'
import { useAuth } from './AuthContext'
import type { NotificationItem } from '../types'

interface NotificationContextType {
  notifications: NotificationItem[]
  unreadCount: number
  loading: boolean
  refreshNotifications: () => Promise<void>
  markAsRead: (id: string) => Promise<void>
  markAllAsRead: () => Promise<void>
  addNotification: (notification: NotificationItem) => void
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined)

interface NotificationProviderProps {
  children: ReactNode
}

interface NotificationSocketPayload {
  id: string
  type: string
  title: string
  content: string
  related_id: number
  is_read: boolean
  created_at: string
}

export function NotificationProvider({ children }: NotificationProviderProps) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(false)
  const socketRef = useRef<Socket | null>(null)
  const { user, token } = useAuth()

  const unreadCount = notifications.filter((n) => !n.isRead).length

  const refreshNotifications = useCallback(async () => {
    try {
      setLoading(true)
      const data = await listNotifications()
      setNotifications(data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()))
    } catch (error) {
      console.error('加载通知失败:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  const markAsRead = useCallback(async (id: string) => {
    try {
      await markNotificationRead(id)
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true, is_read: true } : n))
      )
    } catch (error) {
      console.error('标记通知已读失败:', error)
    }
  }, [])

  const markAllAsRead = useCallback(async () => {
    try {
      await markAllNotificationsRead()
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true, is_read: true }))
      )
    } catch (error) {
      console.error('标记全部已读失败:', error)
    }
  }, [])

  const addNotification = useCallback((notification: NotificationItem) => {
    setNotifications((prev) => {
      if (prev.some((n) => n.id === notification.id)) return prev
      return [notification, ...prev]
    })
  }, [])

  useEffect(() => {
    if (!token) return
    void refreshNotifications()
  }, [refreshNotifications, token])

  useEffect(() => {
    if (!user || !token) return

    const socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      auth: { token },
    })

    socketRef.current = socket

    socket.on('notification', (data: NotificationSocketPayload) => {
      if (data && data.id && data.title) {
        const notificationItem: NotificationItem = {
          id: data.id,
          type: data.type,
          title: data.title,
          content: data.content,
          relatedId: data.related_id,
          related_id: data.related_id,
          isRead: data.is_read,
          is_read: data.is_read,
          createdAt: data.created_at,
          created_at: data.created_at,
        }
        addNotification(notificationItem)
      }
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [user, token, addNotification])

  const value: NotificationContextType = {
    notifications,
    unreadCount,
    loading,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
    addNotification,
  }

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}

export function useNotifications(): NotificationContextType {
  const context = useContext(NotificationContext)
  if (context === undefined) {
    throw new Error('useNotifications must be used within a NotificationProvider')
  }
  return context
}
