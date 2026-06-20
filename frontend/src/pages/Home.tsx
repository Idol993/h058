import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Doc, User } from '../types'

const CURRENT_USER: User = {
  id: 1,
  username: 'user1',
  color: '#3b82f6',
}

const MOCK_RECENT_DOCS: Doc[] = [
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
    content: '# 技术架构\n\n## 概述\n\n本项目采用...',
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
    content: '# 会议纪要\n\n日期：2024年1月15日...',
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
    content: '# API 文档\n\n## 用户接口\n\n### GET /api/users...',
    folderId: 2,
    createdBy: 1,
    createdAt: '2024-01-08T14:00:00Z',
    updatedAt: '2024-01-18T10:15:00Z',
    lastEditedBy: 1,
    version: 7,
  },
  {
    id: 5,
    title: '需求规格说明书',
    content: '# 需求规格\n\n## 功能需求\n\n1. 用户登录...',
    folderId: 1,
    createdBy: 1,
    createdAt: '2024-01-05T08:30:00Z',
    updatedAt: '2024-01-17T15:30:00Z',
    lastEditedBy: 3,
    version: 4,
  },
]

function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const diffTime = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))

  if (diffDays === 0) {
    const diffHours = Math.floor(diffTime / (1000 * 60 * 60))
    if (diffHours === 0) {
      const diffMins = Math.floor(diffTime / (1000 * 60))
      return diffMins <= 1 ? '刚刚' : `${diffMins} 分钟前`
    }
    return `${diffHours} 小时前`
  } else if (diffDays === 1) {
    return '昨天'
  } else if (diffDays < 7) {
    return `${diffDays} 天前`
  }
  return date.toLocaleDateString('zh-CN')
}

function Home() {
  const navigate = useNavigate()
  const [recentDocs, setRecentDocs] = useState<Doc[]>([])
  const [isDark, setIsDark] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem('recentDocs')
    if (saved) {
      try {
        setRecentDocs(JSON.parse(saved))
      } catch {
        setRecentDocs(MOCK_RECENT_DOCS)
      }
    } else {
      setRecentDocs(MOCK_RECENT_DOCS)
    }

    const isDarkMode = document.documentElement.classList.contains('dark')
    setIsDark(isDarkMode)
  }, [])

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

  const handleCreateNewDoc = () => {
    const newDoc: Doc = {
      id: Date.now(),
      title: '未命名文档',
      content: '',
      folderId: null,
      createdBy: CURRENT_USER.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      version: 1,
    }
    const updated = [newDoc, ...recentDocs]
    setRecentDocs(updated)
    localStorage.setItem('recentDocs', JSON.stringify(updated))
    navigate(`/doc/${newDoc.id}`)
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-850">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg">
              D
            </div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">协作文档编辑器</h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={toggleDarkMode}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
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
            <Link
              to="/search"
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
              title="搜索文档"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </Link>
            <div className="flex items-center gap-2 ml-2 pl-3 border-l border-gray-200 dark:border-gray-700">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-semibold"
                style={{ backgroundColor: CURRENT_USER.color }}
              >
                {CURRENT_USER.username[0]?.toUpperCase()}
              </div>
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{CURRENT_USER.username}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">欢迎回来，{CURRENT_USER.username}</h2>
          <p className="text-gray-500 dark:text-gray-400">继续编辑您的文档，或者创建一个新文档</p>
        </div>

        <div className="flex flex-wrap gap-3 mb-8">
          <button
            onClick={handleCreateNewDoc}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium shadow-sm"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            创建新文档
          </button>
          <Link
            to="/search"
            className="flex items-center gap-2 px-5 py-2.5 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors font-medium"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            搜索文档
          </Link>
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200">最近编辑的文档</h3>
            <span className="text-sm text-gray-500 dark:text-gray-400">{recentDocs.length} 个文档</span>
          </div>

          {recentDocs.length === 0 ? (
            <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
              <svg className="w-16 h-16 mx-auto text-gray-300 dark:text-gray-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-gray-500 dark:text-gray-400 mb-4">还没有任何文档</p>
              <button
                onClick={handleCreateNewDoc}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                创建第一个文档
              </button>
            </div>
          ) : (
            <div className="grid gap-3">
              {recentDocs.map((doc) => (
                <Link
                  key={doc.id}
                  to={`/doc/${doc.id}`}
                  className="group flex items-center gap-4 p-4 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-md transition-all"
                >
                  <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/50 transition-colors">
                    <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-gray-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {doc.title}
                    </h4>
                    <p className="text-sm text-gray-500 dark:text-gray-400 truncate mt-0.5">
                      {doc.content.replace(/[#*`>\-\[\]\n]/g, ' ').trim().slice(0, 80) || '暂无内容'}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm text-gray-400 dark:text-gray-500">{formatDate(doc.updatedAt)}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">v{doc.version}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

export default Home
