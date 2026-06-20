import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import Editor from '../components/Editor'
import Sidebar from '../components/Sidebar'
import CommentPanel from '../components/CommentPanel'
import PresenceAvatars from '../components/PresenceAvatars'
import VersionHistory from '../components/VersionHistory'
import NotificationBell from '../components/NotificationBell'
import { useCollaboration } from '../hooks/useSocket'
import { useAuth } from '../context/AuthContext'
import {
  listDocs,
  getDoc,
  createDoc,
  updateDoc,
  getFoldersTree,
  createFolder,
} from '../lib/api'
import type { Folder, Doc, PresenceUser } from '../types'

function EditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user: currentUser, loading: authLoading } = useAuth()

  const [folders, setFolders] = useState<Folder[]>([])
  const [docs, setDocs] = useState<Doc[]>([])
  const [currentDoc, setCurrentDoc] = useState<Doc | null>(null)
  const [isDark, setIsDark] = useState(false)

  const [foldersLoading, setFoldersLoading] = useState(false)
  const [docsLoading, setDocsLoading] = useState(false)
  const [docLoading, setDocLoading] = useState(false)
  const [versionHistoryOpen, setVersionHistoryOpen] = useState(false)

  const docId = id ? parseInt(id) : null

  const collaboration = useCollaboration(docId ?? undefined)
  const { onlineUsers, connected, remoteCursors } = collaboration

  useEffect(() => {
    const isDarkMode = document.documentElement.classList.contains('dark')
    setIsDark(isDarkMode)
  }, [])

  const loadFolders = useCallback(async () => {
    try {
      setFoldersLoading(true)
      const tree = await getFoldersTree()
      setFolders(tree)
    } catch (error) {
      console.error('加载文件夹树失败:', error)
    } finally {
      setFoldersLoading(false)
    }
  }, [])

  const loadDocs = useCallback(async () => {
    try {
      setDocsLoading(true)
      const allDocs = await listDocs()
      setDocs(allDocs)
    } catch (error) {
      console.error('加载文档列表失败:', error)
    } finally {
      setDocsLoading(false)
    }
  }, [])

  const loadCurrentDoc = useCallback(async (docIdNum: number) => {
    try {
      setDocLoading(true)
      const doc = await getDoc(docIdNum)
      setCurrentDoc(doc)
      setDocs((prev) => {
        const exists = prev.find((d) => d.id === doc.id)
        if (exists) {
          return prev.map((d) => (d.id === doc.id ? doc : d))
        }
        return [doc, ...prev]
      })
    } catch (error) {
      console.error(`加载文档 ${docIdNum} 失败:`, error)
      setCurrentDoc(null)
    } finally {
      setDocLoading(false)
    }
  }, [])

  useEffect(() => {
    if (authLoading || !currentUser) return
    void loadFolders()
    void loadDocs()
  }, [authLoading, currentUser, loadFolders, loadDocs])

  useEffect(() => {
    if (!docId) {
      setCurrentDoc(null)
      return
    }
    void loadCurrentDoc(docId)
  }, [docId, loadCurrentDoc])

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

  const handleSave = useCallback(
    async (content: string, title: string) => {
      if (!docId || !currentDoc) return
      try {
        const updated = await updateDoc(docId, { title, content })
        setCurrentDoc(updated)
        setDocs((prev) => prev.map((d) => (d.id === docId ? updated : d)))
      } catch (error) {
        console.error('保存文档失败:', error)
      }
    },
    [docId, currentDoc]
  )

  const handleCreateDoc = useCallback(
    async (folderId: number | null) => {
      if (!currentUser) return
      try {
        const newDoc = await createDoc({
          title: '未命名文档',
          content: '',
          folder_id: folderId ?? undefined,
        })
        setDocs((prev) => [newDoc, ...prev])
        navigate(`/doc/${newDoc.id}`)
      } catch (error) {
        console.error('创建文档失败:', error)
      }
    },
    [currentUser, navigate]
  )

  const handleCreateFolder = useCallback(
    async (parentId: number | null) => {
      const name = prompt('请输入文件夹名称：')
      if (!name) return
      try {
        await createFolder({
          name,
          parent_id: parentId ?? undefined,
        })
        await loadFolders()
      } catch (error) {
        console.error('创建文件夹失败:', error)
      }
    },
    [loadFolders]
  )

  const handleRollback = useCallback(
    async () => {
      if (!docId) return
      await loadCurrentDoc(docId)
    },
    [docId, loadCurrentDoc]
  )

  const sidebarLoading = foldersLoading || docsLoading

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
          <PresenceAvatars users={onlineUsers as PresenceUser[]} />
          <span
            className={`text-xs px-2 py-0.5 rounded-full ${
              connected ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400'
            }`}
          >
            {connected ? '已连接' : '未连接'}
          </span>
          {currentDoc && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 font-medium">
              v{currentDoc.version}
            </span>
          )}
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
          {docId && (
            <button
              onClick={() => setVersionHistoryOpen(true)}
              className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
              title="版本历史"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </button>
          )}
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
          <NotificationBell />
          <div className="h-6 w-px bg-gray-200 dark:bg-gray-700 mx-1" />
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-semibold"
            style={{ backgroundColor: currentUser?.color || '#3b82f6' }}
          >
            {currentUser?.username?.[0]?.toUpperCase() || 'U'}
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
          {docLoading ? (
            <div className="h-full flex items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <svg className="animate-spin h-8 w-8 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span className="text-sm text-gray-500 dark:text-gray-400">加载文档中...</span>
              </div>
            </div>
          ) : currentDoc && docId ? (
            <Editor
              docId={String(docId)}
              initialContent={currentDoc.content}
              initialTitle={currentDoc.title}
              onSave={handleSave}
              remoteCursors={remoteCursors}
              currentUserId={currentUser?.id}
              collaboration={collaboration}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-gray-400 dark:text-gray-500">
              {sidebarLoading ? '加载中...' : '请选择一个文档进行编辑'}
            </div>
          )}
        </main>

        {docId && currentUser && (
          <CommentPanel
            docId={docId}
            socket={collaboration.socket}
          />
        )}
      </div>

      {docId && versionHistoryOpen && (
        <VersionHistory
          docId={docId}
          onClose={() => setVersionHistoryOpen(false)}
          onRollback={handleRollback}
        />
      )}
    </div>
  )
}

export default EditorPage
