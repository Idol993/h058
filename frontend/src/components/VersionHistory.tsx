import { useState, useEffect } from 'react'
import { listVersions, rollbackDoc } from '../lib/api'
import { formatDateTime } from '../lib/utils'
import type { Version } from '../types'

interface VersionHistoryProps {
  docId: number
  onClose: () => void
  onRollback?: () => void
}

function VersionHistory({ docId, onClose, onRollback }: VersionHistoryProps) {
  const [versions, setVersions] = useState<Version[]>([])
  const [loading, setLoading] = useState(false)
  const [rollingBack, setRollingBack] = useState<number | null>(null)

  useEffect(() => {
    void loadVersions()
  }, [docId])

  const loadVersions = async () => {
    try {
      setLoading(true)
      const list = await listVersions(docId)
      setVersions(list)
    } catch (error) {
      console.error('加载版本历史失败:', error)
      setVersions([])
    } finally {
      setLoading(false)
    }
  }

  const handleRollback = async (version: Version) => {
    const confirmed = window.confirm(
      `确定要回滚到版本 #${version.id} 吗？当前内容将被覆盖。`
    )
    if (!confirmed) return

    try {
      setRollingBack(version.id)
      await rollbackDoc(docId, { version_id: version.id })
      onRollback?.()
      onClose()
    } catch (error) {
      console.error('回滚版本失败:', error)
      alert('回滚版本失败，请稍后重试')
    } finally {
      setRollingBack(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-black/70" onClick={onClose}>
      <div
        className="w-full max-w-lg max-h-[80vh] flex flex-col bg-white dark:bg-gray-850 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold text-gray-800 dark:text-gray-200">版本历史</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500 dark:text-gray-400 transition-colors"
            title="关闭"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-thin">
          {loading ? (
            <div className="p-8 flex flex-col items-center gap-3">
              <svg className="animate-spin h-6 w-6 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span className="text-sm text-gray-500 dark:text-gray-400">加载中...</span>
            </div>
          ) : versions.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-400 dark:text-gray-500">
              暂无历史版本
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-gray-700">
              {versions.map((version, index) => (
                <div
                  key={version.id}
                  className={`p-4 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${
                    rollingBack === version.id ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                          v{versions.length - index}
                        </span>
                        {index === 0 && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                            当前
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-800 dark:text-gray-200 mb-1 truncate">
                        {version.message || `版本 #${version.id}`}
                      </p>
                      <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                        <div className="flex items-center gap-1.5">
                          <div
                            className="w-4 h-4 rounded-full flex items-center justify-center text-white text-[10px] font-semibold"
                            style={{ backgroundColor: version.user?.color || '#6b7280' }}
                          >
                            {version.user?.username?.[0]?.toUpperCase() || 'U'}
                          </div>
                          <span>{version.user?.username || '未知用户'}</span>
                        </div>
                        <span>{formatDateTime(version.createdAt)}</span>
                      </div>
                    </div>
                    {index !== 0 && (
                      <button
                        onClick={() => handleRollback(version)}
                        disabled={rollingBack !== null}
                        className="flex-shrink-0 px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                      >
                        {rollingBack === version.id ? '回滚中...' : '回滚到此版本'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-md hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  )
}

export default VersionHistory
