import type { PresenceUser } from '../types'
import { useAuth } from '../context/AuthContext'
import { getUserColor } from '../lib/utils'

interface PresenceAvatarsProps {
  users: PresenceUser[]
}

function PresenceAvatars({ users }: PresenceAvatarsProps) {
  const { user: currentUser } = useAuth()

  if (!currentUser) {
    return null
  }

  const otherUsers = users.filter((u) => u.id !== currentUser.id)
  const hasOtherUsers = otherUsers.length > 0

  return (
    <div className="flex items-center gap-2">
      {hasOtherUsers ? (
        <div className="flex -space-x-2">
          {otherUsers.map((user, index) => {
            const color = user.color || getUserColor(user.id)
            return (
              <div
                key={user.socketId}
                className="relative group"
                style={{ zIndex: otherUsers.length - index }}
              >
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold border-2 border-white dark:border-gray-900 shadow-sm"
                  style={{ backgroundColor: color }}
                >
                  {user.username[0]?.toUpperCase() || 'U'}
                </div>
                <div
                  className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs bg-gray-900 dark:bg-gray-700 text-white rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50"
                >
                  {user.username}
                  <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900 dark:border-t-gray-700" />
                </div>
                <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full border-2 border-white dark:border-gray-900" />
              </div>
            )
          })}
          <div
            key="current-user"
            className="relative group"
            style={{ zIndex: 0 }}
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold border-2 border-white dark:border-gray-900 shadow-sm ring-2 ring-offset-1 ring-offset-white dark:ring-offset-gray-900"
              style={{
                backgroundColor: currentUser.color || getUserColor(currentUser.id),
                boxShadow: `0 0 0 2px ${currentUser.color || getUserColor(currentUser.id)}40`,
              }}
            >
              {currentUser.username[0]?.toUpperCase() || 'U'}
            </div>
            <div
              className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs bg-gray-900 dark:bg-gray-700 text-white rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50"
            >
              {currentUser.username}（我）
              <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900 dark:border-t-gray-700" />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <div
            className="relative group"
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold border-2 border-white dark:border-gray-900 shadow-sm ring-2 ring-offset-1 ring-offset-white dark:ring-offset-gray-900"
              style={{
                backgroundColor: currentUser.color || getUserColor(currentUser.id),
                boxShadow: `0 0 0 2px ${currentUser.color || getUserColor(currentUser.id)}40`,
              }}
            >
              {currentUser.username[0]?.toUpperCase() || 'U'}
            </div>
            <div
              className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs bg-gray-900 dark:bg-gray-700 text-white rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50"
            >
              {currentUser.username}（我）
              <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900 dark:border-t-gray-700" />
            </div>
          </div>
          <span className="text-sm text-gray-500 dark:text-gray-400">
            暂无其他协作者
          </span>
        </div>
      )}
      {hasOtherUsers && (
        <span className="text-sm text-gray-500 dark:text-gray-400 ml-1">
          {otherUsers.length + 1} 人在线
        </span>
      )}
    </div>
  )
}

export default PresenceAvatars
