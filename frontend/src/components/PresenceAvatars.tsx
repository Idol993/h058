import type { PresenceUser, User } from '../types'

interface PresenceAvatarsProps {
  users: PresenceUser[]
  currentUser: User
}

const COLORS = [
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16',
  '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9',
  '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
  '#ec4899', '#f43f5e',
]

function getColorForUser(userId: number): string {
  return COLORS[userId % COLORS.length]
}

function PresenceAvatars({ users, currentUser }: PresenceAvatarsProps) {
  const allUsers = [
    {
      ...currentUser,
      socketId: 'current',
      lastActive: new Date().toISOString(),
      color: currentUser.color || getColorForUser(currentUser.id),
    },
    ...users.filter((u) => u.id !== currentUser.id),
  ]

  const maxVisible = 4
  const visibleUsers = allUsers.slice(0, maxVisible)
  const remainingCount = Math.max(0, allUsers.length - maxVisible)

  return (
    <div className="flex items-center">
      <div className="flex -space-x-2">
        {visibleUsers.map((user, index) => {
          const isCurrentUser = user.socketId === 'current'
          const color = user.color || getColorForUser(user.id)
          return (
            <div
              key={user.socketId}
              className="relative group"
              style={{ zIndex: visibleUsers.length - index }}
            >
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold border-2 border-white dark:border-gray-900 shadow-sm"
                style={{ backgroundColor: color }}
                title={`${user.username}${isCurrentUser ? ' (你)' : ''}`}
              >
                {user.username[0]?.toUpperCase() || 'U'}
              </div>
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs bg-gray-900 dark:bg-gray-700 text-white rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
                {user.username}
                {isCurrentUser && ' (你)'}
                <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900 dark:border-t-gray-700" />
              </div>
              {!isCurrentUser && (
                <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full border-2 border-white dark:border-gray-900" />
              )}
            </div>
          )
        })}
        {remainingCount > 0 && (
          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold bg-gray-300 dark:bg-gray-600 text-gray-700 dark:text-gray-200 border-2 border-white dark:border-gray-900 shadow-sm">
            +{remainingCount}
          </div>
        )}
      </div>
      <span className="ml-3 text-sm text-gray-500 dark:text-gray-400">
        {allUsers.length} 人在线
      </span>
    </div>
  )
}

export default PresenceAvatars
