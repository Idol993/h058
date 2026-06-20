import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import Editor from '../components/Editor'
import Sidebar from '../components/Sidebar'
import CommentPanel from '../components/CommentPanel'
import PresenceAvatars from '../components/PresenceAvatars'
import { useSocket } from '../hooks/useSocket'
import type { Folder, Doc, Comment, User, PresenceUser } from '../types'

const CURRENT_USER: User = {
  id: 1,
  username: 'user1',
  color: '#3b82f6',
}

const MOCK_USERS: User[] = [
  CURRENT_USER,
  { id: 2, username: 'user2', color: '#ef4444' },
  { id: 3, username: 'user3', color: '#22c55e' },
  { id: 4, username: 'alice', color: '#a855f7' },
  { id: 5, username: 'bob', color: '#f59e0b' },
]

const MOCK_FOLDERS: Folder[] = [
  {
    id: 1,
    name: '项目文档',
    parentId: null,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-20T00:00:00Z',
    children: [
      {
        id: 3,
        name: '设计文档',
        parentId: 1,
        createdAt: '2024-01-02T00:00:00Z',
        updatedAt: '2024-01-15T00:00:00Z',
      },
    ],
  },
  {
    id: 2,
    name: '技术文档',
    parentId: null,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-18T00:00:00Z',
  },
]

const MOCK_DOCS: Doc[] = [
  {
    id: 1,
    title: '项目计划文档',
    content: '# 项目计划\n\n这是项目的整体规划...',
    folderId: null,
    createdBy: 1,
    createdAt: '2024-01-15T10:30:00Z',
    updatedAt: '2024-01-20T14:20:00Z',
    lastEditedBy: 1,
    version: 3,
  },
  {
    id: 2,
    title: '技术架构设计',
    content: '# 技术架构\n\n## 概述\n\n本项目采用前后端分离架构，前端使用 React，后端使用 Node.js。\n\n## 技术栈\n\n- 前端：React 18 + TypeScript + Vite\n- 后端：Node.js + Express\n- 数据库：PostgreSQL\n- 实时协作：Yjs + Socket.io',
    folderId: 1,
    createdBy: 1,
    createdAt: '2024-01-10T09:00:00Z',
    updatedAt: '2024-01-19T16:45:00Z',
    lastEditedBy: 2,
    version: 5,
  },
  {
    id: 3,
    title: '会议纪要 - 第一周',
    content: '# 会议纪要\n\n日期：2024年1月15日\n\n## 议题\n\n1. 项目进度汇报\n2. 下周计划安排',
    folderId: null,
    createdBy: 2,
    createdAt: '2024-01-15T11:00:00Z',
    updatedAt: '2024-01-15T12:30:00Z',
    lastEditedBy: 1,
    version: 1,
  },
  {
    id: 4,
    title: 'API 接口文档',
    content: '# API 文档\n\n## 用户接口\n\n### GET /api/users\n\n获取用户列表。',
    folderId: 2,
    createdBy: 1,
    createdAt: '2024-01-08T14:00:00Z',
    updatedAt: '2024-01-18T10:15:00Z',
    lastEditedBy: 1,
    version: 7,
  },
]

function EditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [folders, setFolders] = useState<Folder[]>(MOCK_FOLDERS)
  const [docs, setDocs] = useState<Doc[]>(MOCK_DOCS)
  const [comments, setComments] = useState<Comment[]>([])
  const [isDark, setIsDark] = useState(false)

  const docId = id

  const { onlineUsers, connected } = useSocket(docId, CURRENT_USER.id, CURRENT_USER.username)

  const currentDoc = docs.find((d) => d.id === parseInt(id || '0'))

  useEffect(() => {
    const saved = localStorage.getItem(`comments_${id}`)
    if (saved) {
      try {
        setComments(JSON.parse(saved))
      } catch {
        setComments([])
      }
    }

    const isDarkMode = document.documentElement.classList.contains('dark')
    setIsDark(isDarkMode)
  }, [id])

  useEffect(() => {
    localStorage.setItem(`comments_${id}`, JSON.stringify(comments))
  }, [comments, id])

  const toggleDarkMode = () => {
    const root = document.documentElement
    if (root.classList.contains('dark')) {
      root.classList.remove('dark')
      setIsDark(false)
    } else {
      root.classList.add('dark')
      setIsDark(true)
    }
  }

  const handleSave = (content: string, title: string) => {
    if (!currentDoc) return
    setDocs((prev) =>
      prev.map((d) =>
        d.id === currentDoc.id
          ? { ...d, content, title, updatedAt: new Date().toISOString(), version: d.version + 1 }
          : d
      )
    )
  }

  const handleCreateDoc = (folderId: number | null) => {
    const newDoc: Doc = {
      id: Date.now(),
      title: '未命名文档',
      content: '',
      folderId,
      createdBy: CURRENT_USER.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      version: 1,
    }
    setDocs((prev) => [newDoc, ...prev])
    navigate(`/doc/${newDoc.id}`)
  }

  const handleCreateFolder = (parentId: number | null) => {
    const name = prompt('请输入文件夹名称：')
    if (!name) return
    const newFolder: Folder = {
      id: Date.now(),
      name,
      parentId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      children: [],
    }
    if (parentId === null) {
      setFolders((prev) => [...prev, newFolder])
    } else {
      const addChild = (folders: Folder[]): Folder[] => {
        return folders.map((f) => {
          if (f.id === parentId) {
            return { ...f, children: [...(f.children || []), newFolder] }
          }
          if (f.children) {
            return { ...f, children: addChild(f.children) }
          }
          return f
        })
      }
      setFolders(addChild)
    }
  }

  const handleAddComment = (content: string, _mentions?: number[]) => {
    const newComment: Comment = {
      id: Date.now(),
      docId: parseInt(id || '0'),
      userId: CURRENT_USER.id,
      user: CURRENT_USER,
      content,
      resolved: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    setComments((prev) => [...prev, newComment])
  }

  const handleResolveComment = (commentId: number) => {
    setComments((prev) =>
      prev.map((c) => (c.id === commentId ? { ...c, resolved: true, updatedAt: new Date().toISOString() } : c))
    )
  }

  const handleDeleteComment = (commentId: number) => {
    setComments((prev) => prev.filter((c) => c.id !== commentId))
  }

  return (
    <div className="h-screen flex flex-col bg-gray-50 dark:bg-gray-900">
      <header className="flex items-center justify-between px-4 py-2 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-850">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
            title="返回首页"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
          </Link>
          <div className="h-6 w-px bg-gray-200 dark:bg-gray-700" />
          <PresenceAvatars users={onlineUsers as PresenceUser[]} currentUser={CURRENT_USER} />
          <span
            className={`text-xs px-2 py-0.5 rounded-full ${
              connected ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
            }`}
          >
            {connected ? '已连接' : '未连接'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/search"
            className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
            title="搜索文档"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </Link>
          <button
            onClick={toggleDarkMode}
            className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
            title={isDark ? '切换到浅色模式' : '切换到深色模式'}
          >
            {isDark ? (
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
              </svg>
            )}
          </button>
          <div className="h-6 w-px bg-gray-200 dark:bg-gray-700 mx-1" />
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-semibold"
            style={{ backgroundColor: CURRENT_USER.color }}
          >
            {CURRENT_USER.username[0]?.toUpperCase()}
          </div>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          folders={folders}
          docs={docs}
          onCreateDoc={handleCreateDoc}
          onCreateFolder={handleCreateFolder}
        />

        <main className="flex-1 overflow-hidden">
          {currentDoc && docId ? (
            <Editor
              docId={docId}
              initialContent={currentDoc.content}
              initialTitle={currentDoc.title}
              onSave={handleSave}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-gray-400 dark:text-gray-500">
              请选择一个文档进行编辑
            </div>
          )}
        </main>

        {docId && (
          <CommentPanel
            docId={parseInt(docId)}
            comments={comments}
            currentUser={CURRENT_USER}
            users={MOCK_USERS}
            onAddComment={handleAddComment}
            onResolveComment={handleResolveComment}
            onDeleteComment={handleDeleteComment}
          />
        )}
      </div>
    </div>
  )
}

export default EditorPage
