import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { Folder, Doc } from '../types'

interface SidebarProps {
  folders: Folder[]
  docs: Doc[]
  onCreateDoc: (folderId: number | null) => void
  onCreateFolder: (parentId: number | null) => void
  onSelectDoc?: (doc: Doc) => void
}

interface FolderNodeProps {
  folder: Folder
  level: number
  allDocs: Doc[]
  onCreateDoc: (folderId: number | null) => void
  onCreateFolder: (parentId: number | null) => void
  onSelectDoc?: (doc: Doc) => void
  activeDocId: number | null
}

function FolderNode({ folder, level, allDocs, onCreateDoc, onCreateFolder, onSelectDoc, activeDocId }: FolderNodeProps) {
  const [expanded, setExpanded] = useState(true)
  const [showMenu, setShowMenu] = useState(false)

  const childFolders = folder.children ?? []
  const folderDocs = allDocs.filter((d) => d.folderId === folder.id)

  return (
    <div>
      <div
        className={`group flex items-center justify-between px-2 py-1.5 rounded cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors`}
        style={{ paddingLeft: `${level * 16 + 8}px` }}
        onClick={() => setExpanded(!expanded)}
        onMouseEnter={() => setShowMenu(true)}
        onMouseLeave={() => setShowMenu(false)}
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <svg
            className={`w-4 h-4 text-gray-500 dark:text-gray-400 transition-transform flex-shrink-0 ${expanded ? 'rotate-90' : ''}`}
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
          </svg>
          <svg
            className="w-4 h-4 text-yellow-500 flex-shrink-0"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
          </svg>
          <span className="text-sm text-gray-800 dark:text-gray-200 truncate">{folder.name}</span>
        </div>
        {showMenu && (
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => onCreateDoc(folder.id)}
              className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
              title="新建文档"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <button
              onClick={() => onCreateFolder(folder.id)}
              className="p-1 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
              title="新建子文件夹"
            >
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
              </svg>
            </button>
          </div>
        )}
      </div>
      {expanded && (
        <div>
          {folderDocs.map((doc) => (
            <DocItem key={doc.id} doc={doc} level={level + 1} onSelect={onSelectDoc} isActive={activeDocId === doc.id} />
          ))}
          {childFolders.map((child) => (
            <FolderNode
              key={child.id}
              folder={child}
              level={level + 1}
              allDocs={allDocs}
              onCreateDoc={onCreateDoc}
              onCreateFolder={onCreateFolder}
              onSelectDoc={onSelectDoc}
              activeDocId={activeDocId}
            />
          ))}
        </div>
      )}
    </div>
  )
}

interface DocItemProps {
  doc: Doc
  level: number
  onSelect?: (doc: Doc) => void
  isActive: boolean
}

function DocItem({ doc, level, onSelect, isActive }: DocItemProps) {
  return (
    <Link
      to={`/doc/${doc.id}`}
      className={`flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors ${
        isActive ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' : ''
      }`}
      style={{ paddingLeft: `${level * 16 + 8}px` }}
      onClick={() => onSelect?.(doc)}
    >
      <svg
        className="w-4 h-4 text-gray-400 flex-shrink-0"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
      <span className="text-sm truncate text-gray-800 dark:text-gray-200 flex-1">{doc.title}</span>
      <span className="text-xs text-gray-400 dark:text-gray-500 flex-shrink-0">v{doc.version || 1}</span>
    </Link>
  )
}

function Sidebar({ folders, docs, onCreateDoc, onCreateFolder, onSelectDoc }: SidebarProps) {
  const { id } = useParams<{ id: string }>()
  const activeDocId = id ? parseInt(id) : null
  const rootDocs = docs.filter((d) => d.folderId === null)
  const rootFolders = folders.filter((f) => f.parentId === null)

  return (
    <div className="w-64 h-full flex flex-col bg-gray-50 dark:bg-gray-850 border-r border-gray-200 dark:border-gray-700">
      <div className="p-3 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">文件目录</h2>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onCreateDoc(null)}
              className="p-1.5 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
              title="新建文档"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <button
              onClick={() => onCreateFolder(null)}
              className="p-1.5 rounded hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
              title="新建文件夹"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
              </svg>
            </button>
          </div>
        </div>
        <Link
          to="/search"
          className="flex items-center gap-2 px-3 py-2 w-full text-sm text-gray-600 dark:text-gray-400 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          搜索文档...
        </Link>
      </div>
      <div className="flex-1 overflow-y-auto scrollbar-thin py-2">
        {rootDocs.map((doc) => (
          <DocItem key={doc.id} doc={doc} level={0} onSelect={onSelectDoc} isActive={activeDocId === doc.id} />
        ))}
        {rootFolders.map((folder) => (
          <FolderNode
            key={folder.id}
            folder={folder}
            level={0}
            allDocs={docs}
            onCreateDoc={onCreateDoc}
            onCreateFolder={onCreateFolder}
            onSelectDoc={onSelectDoc}
            activeDocId={activeDocId}
          />
        ))}
        {rootDocs.length === 0 && rootFolders.length === 0 && (
          <div className="px-4 py-8 text-center text-sm text-gray-400 dark:text-gray-500">
            <p>暂无文档</p>
            <p className="mt-1">点击 + 创建新文档</p>
          </div>
        )}
      </div>
      <div className="p-3 border-t border-gray-200 dark:border-gray-700">
        <Link
          to="/"
          className="flex items-center gap-2 px-2 py-1.5 text-sm text-gray-600 dark:text-gray-400 rounded hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          返回首页
        </Link>
      </div>
    </div>
  )
}

export default Sidebar
