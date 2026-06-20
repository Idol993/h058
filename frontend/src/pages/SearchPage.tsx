import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Fuse from 'fuse.js'
import type { Doc, Folder, User, SearchResult } from '../types'

const CURRENT_USER: User = {
  id: 1,
  username: 'user1',
  color: '#3b82f6',
}

const MOCK_DOCS: Doc[] = [
  {
    id: 1,
    title: '项目计划文档',
    content: '# 项目计划\n\n这是项目的整体规划，包含时间线、里程碑和资源分配。',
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
    content: '# 技术架构\n\n## 概述\n\n本项目采用前后端分离架构，前端使用 React，后端使用 Node.js。',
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
    content: '# API 文档\n\n## 用户接口\n\n### GET /api/users\n\n获取用户列表。\n\n### POST /api/users\n\n创建新用户。',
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
    content: '# 需求规格\n\n## 功能需求\n\n1. 用户登录和注册\n2. 文档创建和编辑\n3. 多人实时协作',
    folderId: 1,
    createdBy: 1,
    createdAt: '2024-01-05T08:30:00Z',
    updatedAt: '2024-01-17T15:30:00Z',
    lastEditedBy: 3,
    version: 4,
  },
  {
    id: 6,
    title: '数据库设计文档',
    content: '# 数据库设计\n\n## 数据表\n\n### users 表\n\n存储用户信息。',
    folderId: 1,
    createdBy: 1,
    createdAt: '2024-01-06T10:00:00Z',
    updatedAt: '2024-01-16T09:00:00Z',
    lastEditedBy: 1,
    version: 2,
  },
]

const MOCK_FOLDERS: Folder[] = [
  {
    id: 1,
    name: '项目文档',
    parentId: null,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-20T00:00:00Z',
  },
  {
    id: 2,
    name: '技术文档',
    parentId: null,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-18T00:00:00Z',
  },
]

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function SearchPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const queryParam = searchParams.get('q') || ''

  const [query, setQuery] = useState(queryParam)
  const [docs, setDocs] = useState<Doc[]>(MOCK_DOCS)
  const [folders, setFolders] = useState<Folder[]>(MOCK_FOLDERS)
  const [isDark, setIsDark] = useState(false)

  useEffect(() => {
    const isDarkMode = document.documentElement.classList.contains('dark')
    setIsDark(isDarkMode)
  }, [])

  const searchItems = useMemo(() => {
    const items: Array<{ type: 'doc' | 'folder'; id: number; title: string; content?: string; updatedAt: string }> = [
      ...docs.map((d) => ({
        type: 'doc' as const,
        id: d.id,
        title: d.title,
        content: d.content,
        updatedAt: d.updatedAt,
      })),
      ...folders.map((f) => ({
        type: 'folder' as const,
        id: f.id,
        title: f.name,
        updatedAt: f.updatedAt,
      })),
    ]
    return items
  }, [docs, folders])

  const fuse = useMemo(() => {
    return new Fuse(searchItems, {
      keys: [
        { name: 'title', weight: 0.7 },
        { name: 'content', weight: 0.3 },
      ],
      threshold: 0.3,
      includeMatches: true,
    })
  }, [searchItems])

  const results = useMemo((): SearchResult[] => {
    if (!query.trim()) {
      return searchItems.map((item) => ({
        type: item.type,
        id: item.id,
        title: item.title,
        updatedAt: item.updatedAt,
      }))
    }
    return fuse.search(query).map((result) => ({
      type: result.item.type,
      id: result.item.id,
      title: result.item.title,
      matches: result.matches?.map((m) => (m.value as string) || ''),
      updatedAt: result.item.updatedAt,
    }))
  }, [query, fuse, searchItems])

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setQuery(value)
    if (value) {
      setSearchParams({ q: value })
    } else {
      setSearchParams({})
    }
  }

  const handleClear = () => {
    setQuery('')
    setSearchParams({})
  }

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

  const highlightText = (text: string, query: string): React.ReactNode => {
    if (!query.trim()) return text
    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi')
    const parts = text.split(regex)
    return parts.map((part, i) =>
      regex.test(part) ? (
        <mark key={i} className="bg-yellow-200 dark:bg-yellow-900/50 rounded px-0.5">
          {part}
        </mark>
      ) : (
        <span key={i}>{part}</span>
      )
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-850 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center gap-4">
          <Link
            to="/"
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
            title="返回首页"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </Link>
          <div className="flex-1 relative">
            <svg
              className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-gray-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={query}
              onChange={handleQueryChange}
              placeholder="搜索文档或文件夹..."
              autoFocus
              className="w-full pl-12 pr-10 py-3 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent"
            />
            {query && (
              <button
                onClick={handleClear}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-400 dark:text-gray-500"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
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
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-semibold"
            style={{ backgroundColor: CURRENT_USER.color }}
          >
            {CURRENT_USER.username[0]?.toUpperCase()}
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-6">
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {query ? `找到 ${results.length} 个结果` : `共 ${results.length} 个项目`}
          </p>
          {results.length > 0 && (
            <div className="flex items-center gap-2 text-sm">
              <span className="flex items-center gap-1 px-2 py-1 rounded bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                {results.filter((r) => r.type === 'doc').length} 个文档
              </span>
              <span className="flex items-center gap-1 px-2 py-1 rounded bg-yellow-50 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400">
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
                </svg>
                {results.filter((r) => r.type === 'folder').length} 个文件夹
              </span>
            </div>
          )}
        </div>

        {results.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
            <svg className="w-16 h-16 mx-auto text-gray-300 dark:text-gray-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <p className="text-gray-500 dark:text-gray-400 mb-1">没有找到匹配的结果</p>
            <p className="text-sm text-gray-400 dark:text-gray-500">尝试使用其他关键词搜索</p>
          </div>
        ) : (
          <div className="space-y-2">
            {results.map((result) => (
              <Link
                key={`${result.type}-${result.id}`}
                to={result.type === 'doc' ? `/doc/${result.id}` : '/'}
                onClick={(e) => {
                  if (result.type === 'folder') {
                    e.preventDefault()
                    navigate('/')
                  }
                }}
                className="group block p-4 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-sm transition-all"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                      result.type === 'doc'
                        ? 'bg-blue-50 dark:bg-blue-900/30 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/50'
                        : 'bg-yellow-50 dark:bg-yellow-900/30 group-hover:bg-yellow-100 dark:group-hover:bg-yellow-900/50'
                    } transition-colors`}
                  >
                    {result.type === 'doc' ? (
                      <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5 text-yellow-600 dark:text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
                      </svg>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-medium text-gray-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        {highlightText(result.title, query)}
                      </h4>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${
                          result.type === 'doc'
                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                            : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                        }`}
                      >
                        {result.type === 'doc' ? '文档' : '文件夹'}
                      </span>
                    </div>
                    {result.matches && result.matches.length > 0 && (
                      <p className="text-sm text-gray-500 dark:text-gray-400 truncate mt-1">
                        ...{highlightText(result.matches[0].slice(0, 120), query)}...
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-gray-400 dark:text-gray-500 flex-shrink-0 ml-4">
                    {formatDate(result.updatedAt)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

export default SearchPage
