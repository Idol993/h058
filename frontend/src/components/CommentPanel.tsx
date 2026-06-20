import { useState, useMemo, useRef, useEffect } from 'react'
import Fuse from 'fuse.js'
import type { Comment, User } from '../types'

interface CommentPanelProps {
  docId: number
  comments: Comment[]
  currentUser: User
  users: User[]
  onAddComment: (content: string, mentions?: number[]) => void
  onResolveComment?: (commentId: number) => void
  onDeleteComment?: (commentId: number) => void
}

function CommentPanel({ docId: _docId, comments, currentUser, users, onAddComment, onResolveComment, onDeleteComment }: CommentPanelProps) {
  const [newComment, setNewComment] = useState('')
  const [showMentionList, setShowMentionList] = useState(false)
  const [mentionQuery, setMentionQuery] = useState('')
  const [mentionStartIndex, setMentionStartIndex] = useState(-1)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const fuse = useMemo(() => {
    return new Fuse(users, {
      keys: ['username'],
      threshold: 0.4,
    })
  }, [users])

  const mentionResults = useMemo(() => {
    if (!mentionQuery) return users.slice(0, 5)
    return fuse.search(mentionQuery).map((r) => r.item)
  }, [fuse, mentionQuery, users])

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value
    setNewComment(value)

    const cursorPos = e.target.selectionStart
    const textBeforeCursor = value.slice(0, cursorPos)
    const atIndex = textBeforeCursor.lastIndexOf('@')

    if (atIndex !== -1 && (atIndex === 0 || textBeforeCursor[atIndex - 1] === ' ' || textBeforeCursor[atIndex - 1] === '\n')) {
      const query = textBeforeCursor.slice(atIndex + 1)
      if (!query.includes(' ') && !query.includes('\n')) {
        setMentionQuery(query)
        setMentionStartIndex(atIndex)
        setShowMentionList(true)
        return
      }
    }
    setShowMentionList(false)
  }

  const handleSelectMention = (user: User) => {
    if (mentionStartIndex === -1 || !textareaRef.current) return

    const before = newComment.slice(0, mentionStartIndex)
    const after = newComment.slice(mentionStartIndex + mentionQuery.length + 1)
    const newValue = `${before}@${user.username} ${after}`
    setNewComment(newValue)
    setShowMentionList(false)

    setTimeout(() => {
      if (textareaRef.current) {
        const pos = before.length + user.username.length + 2
        textareaRef.current.focus()
        textareaRef.current.setSelectionRange(pos, pos)
      }
    }, 0)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newComment.trim()) return

    const mentionRegex = /@(\w+)/g
    const mentions: number[] = []
    let match
    while ((match = mentionRegex.exec(newComment)) !== null) {
      const username = match[1]
      const user = users.find((u) => u.username === username)
      if (user) mentions.push(user.id)
    }

    onAddComment(newComment.trim(), mentions)
    setNewComment('')
    setShowMentionList(false)
  }

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.mention-dropdown')) {
        setShowMentionList(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const sortedComments = [...comments].sort((a, b) => 
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  )

  return (
    <div className="w-80 h-full flex flex-col bg-white dark:bg-gray-850 border-l border-gray-200 dark:border-gray-700">
      <div className="p-4 border-b border-gray-200 dark:border-gray-700">
        <h3 className="font-semibold text-gray-800 dark:text-gray-200">
          评论 ({comments.filter((c) => !c.resolved).length})
        </h3>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
        {sortedComments.length === 0 ? (
          <div className="text-center py-8 text-sm text-gray-400 dark:text-gray-500">
            暂无评论，添加第一条评论吧
          </div>
        ) : (
          sortedComments.map((comment) => (
            <div
              key={comment.id}
              className={`p-3 rounded-lg border ${
                comment.resolved
                  ? 'bg-gray-50 dark:bg-gray-800/50 border-gray-100 dark:border-gray-700 opacity-60'
                  : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700'
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-semibold"
                    style={{ backgroundColor: comment.user?.color || '#6b7280' }}
                  >
                    {comment.user?.username?.[0]?.toUpperCase() || 'U'}
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-800 dark:text-gray-200">
                      {comment.user?.username || '未知用户'}
                    </span>
                    <p className="text-xs text-gray-400 dark:text-gray-500">
                      {new Date(comment.createdAt).toLocaleString('zh-CN')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {onResolveComment && !comment.resolved && (
                    <button
                      onClick={() => onResolveComment(comment.id)}
                      className="p-1 text-xs text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/30 rounded"
                      title="标记已解决"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </button>
                  )}
                  {onDeleteComment && comment.userId === currentUser.id && (
                    <button
                      onClick={() => onDeleteComment(comment.id)}
                      className="p-1 text-xs text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded"
                      title="删除评论"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
              <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words">
                {comment.content.split(/(@\w+)/g).map((part, i) => {
                  if (part.startsWith('@')) {
                    return (
                      <span key={i} className="text-blue-600 dark:text-blue-400 font-medium">
                        {part}
                      </span>
                    )
                  }
                  return <span key={i}>{part}</span>
                })}
              </p>
              {comment.resolved && (
                <span className="inline-block mt-2 px-2 py-0.5 text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded">
                  已解决
                </span>
              )}
            </div>
          ))
        )}
      </div>

      <div className="p-4 border-t border-gray-200 dark:border-gray-700">
        <form onSubmit={handleSubmit} className="relative">
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={newComment}
              onChange={handleTextareaChange}
              placeholder="添加评论... 使用 @ 提及用户"
              rows={3}
              className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md resize-none bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent"
            />
            {showMentionList && mentionResults.length > 0 && (
              <div className="mention-dropdown absolute bottom-full left-0 mb-1 w-56 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-md shadow-lg z-10 max-h-48 overflow-y-auto scrollbar-thin">
                {mentionResults.map((user) => (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => handleSelectMention(user)}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 text-left"
                  >
                    <div
                      className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-semibold"
                      style={{ backgroundColor: user.color || '#6b7280' }}
                    >
                      {user.username[0]?.toUpperCase() || 'U'}
                    </div>
                    <span className="text-gray-800 dark:text-gray-200">{user.username}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="submit"
            disabled={!newComment.trim()}
            className="mt-2 w-full px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            发送评论
          </button>
        </form>
      </div>
    </div>
  )
}

export default CommentPanel
