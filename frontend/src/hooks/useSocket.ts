import { useEffect, useRef, useState, useCallback } from 'react'
import { io, Socket } from 'socket.io-client'
import type { PresenceUser } from '../types'

export function useSocket(docId: string | undefined, userId: number, username: string) {
  const socketRef = useRef<Socket | null>(null)
  const [connected, setConnected] = useState(false)
  const [onlineUsers, setOnlineUsers] = useState<PresenceUser[]>([])

  useEffect(() => {
    if (!docId) return

    const socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      query: {
        docId,
        userId,
        username,
      },
    })

    socketRef.current = socket

    socket.on('connect', () => {
      setConnected(true)
    })

    socket.on('disconnect', () => {
      setConnected(false)
    })

    socket.on('presence:update', (users: PresenceUser[]) => {
      setOnlineUsers(users)
    })

    socket.on('presence:join', (user: PresenceUser) => {
      setOnlineUsers((prev) => {
        if (prev.find((u) => u.socketId === user.socketId)) return prev
        return [...prev, user]
      })
    })

    socket.on('presence:leave', (socketId: string) => {
      setOnlineUsers((prev) => prev.filter((u) => u.socketId !== socketId))
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
      setConnected(false)
      setOnlineUsers([])
    }
  }, [docId, userId, username])

  const emit = useCallback((event: string, data?: unknown) => {
    if (socketRef.current && socketRef.current.connected) {
      socketRef.current.emit(event, data)
    }
  }, [])

  const on = useCallback((event: string, callback: (...args: unknown[]) => void) => {
    if (socketRef.current) {
      socketRef.current.on(event, callback)
    }
  }, [])

  const off = useCallback((event: string, callback?: (...args: unknown[]) => void) => {
    if (socketRef.current) {
      socketRef.current.off(event, callback)
    }
  }, [])

  return {
    socket: socketRef.current,
    connected,
    onlineUsers,
    emit,
    on,
    off,
  }
}
