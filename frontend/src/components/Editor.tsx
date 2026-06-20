import { useRef, useEffect, useCallback, useState } from 'react'
import Editor, { OnMount, OnChange } from '@monaco-editor/react'
import { marked } from 'marked'
import debounce from 'lodash.debounce'
import type { editor } from 'monaco-editor'
import { useCRDT } from '../hooks/useCRDT'
import type { CursorPosition, RemoteCursor } from '../hooks/useSocket'

interface EditorProps {
  docId: string
  initialContent?: string
  initialTitle?: string
  onSave?: (content: string, title: string) => void
  onContentChange?: (content: string) => void
  remoteCursors?: RemoteCursor[]
  currentUserId?: number
  collaboration?: {
    sendYjsUpdate: (docId: number | string, update: Uint8Array) => void
    sendCursorPosition: (docId: number | string, position: CursorPosition) => void
    onYjsState: (callback: (state: Uint8Array) => void) => void
    onYjsUpdate: (callback: (update: Uint8Array) => void) => void
  }
}

function EditorComponent({ docId, initialContent = '', initialTitle = '未命名文档', onSave, onContentChange, remoteCursors = [], currentUserId, collaboration }: EditorProps) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
  const decorationsRef = useRef<string[]>([])
  const contentWidgetsRef = useRef<Map<string, editor.IContentWidget>>(new Map())
  const cursorPositionsRef = useRef<Map<string, { lineNumber: number; column: number }>>(new Map())
  const [title, setTitle] = useState(initialTitle)
  const [content, setContent] = useState(initialContent)
  const [saved, setSaved] = useState(true)
  const [isDark, setIsDark] = useState(false)

  const { bindEditor, getContent, synced } = useCRDT({
    docId,
    initialContent,
    collaboration,
    onContentChange: (newContent) => {
      setContent(newContent)
      setSaved(false)
      if (onContentChange) {
        onContentChange(newContent)
      }
    },
  })

  useEffect(() => {
    setTitle(initialTitle)
    setContent(initialContent)
    setSaved(true)
    const editor = editorRef.current
    if (editor) {
      editor.setValue(initialContent)
      contentWidgetsRef.current.forEach((widget) => {
        editor.removeContentWidget(widget)
      })
      contentWidgetsRef.current.clear()
      cursorPositionsRef.current.clear()
      decorationsRef.current = editor.deltaDecorations(decorationsRef.current, [])
    }
  }, [docId, initialContent, initialTitle])

  useEffect(() => {
    const isDarkMode = document.documentElement.classList.contains('dark')
    setIsDark(isDarkMode)
  }, [])

  const renderRemoteCursors = useCallback(() => {
    const editor = editorRef.current
    if (!editor) return

    const filteredCursors = remoteCursors.filter((c) => c.userId !== currentUserId && c.socketId)

    const oldWidgetKeys = new Set(contentWidgetsRef.current.keys())
    const newWidgetKeys = new Set(filteredCursors.map((c) => String(c.socketId)))

    oldWidgetKeys.forEach((key) => {
      if (!newWidgetKeys.has(key)) {
        const widget = contentWidgetsRef.current.get(key)
        if (widget) {
          editor.removeContentWidget(widget)
          contentWidgetsRef.current.delete(key)
          cursorPositionsRef.current.delete(key)
        }
      }
    })

    const newDecorations: editor.IModelDeltaDecoration[] = filteredCursors.map((cursor) => {
      const { line, column } = cursor.position
      const widgetKey = String(cursor.socketId)

      if (!contentWidgetsRef.current.has(widgetKey)) {
        const posRef = { lineNumber: line, column }
        cursorPositionsRef.current.set(widgetKey, posRef)

        const labelNode = document.createElement('div')
        labelNode.style.position = 'absolute'
        labelNode.style.top = '-20px'
        labelNode.style.left = '0'
        labelNode.style.whiteSpace = 'nowrap'
        labelNode.style.padding = '2px 6px'
        labelNode.style.borderRadius = '3px'
        labelNode.style.fontSize = '11px'
        labelNode.style.fontWeight = '500'
        labelNode.style.color = '#fff'
        labelNode.style.backgroundColor = cursor.color
        labelNode.style.pointerEvents = 'none'
        labelNode.style.zIndex = '1000'
        labelNode.style.boxShadow = '0 1px 3px rgba(0,0,0,0.3)'
        labelNode.textContent = cursor.username
        labelNode.className = 'remote-cursor-label'

        const lineHeight = 20
        const cursorLine = document.createElement('div')
        cursorLine.style.position = 'absolute'
        cursorLine.style.top = '0'
        cursorLine.style.left = '0'
        cursorLine.style.width = '2px'
        cursorLine.style.height = `${lineHeight}px`
        cursorLine.style.backgroundColor = cursor.color
        cursorLine.style.pointerEvents = 'none'
        cursorLine.style.zIndex = '999'
        cursorLine.className = 'remote-cursor-line'

        const container = document.createElement('div')
        container.style.position = 'relative'
        container.appendChild(cursorLine)
        container.appendChild(labelNode)

        const widget: editor.IContentWidget = {
          getId: () => `remote-cursor-${widgetKey}`,
          getDomNode: () => container,
          getPosition: () => ({
            position: posRef,
            preference: [monaco.editor.ContentWidgetPositionPreference.EXACT],
          }),
        }
        editor.addContentWidget(widget)
        contentWidgetsRef.current.set(widgetKey, widget)
      } else {
        const posRef = cursorPositionsRef.current.get(widgetKey)
        if (posRef) {
          posRef.lineNumber = line
          posRef.column = column
        }
        const widget = contentWidgetsRef.current.get(widgetKey)
        if (widget) {
          const domNode = widget.getDomNode()
          if (domNode) {
            const labelNode = domNode.querySelector('.remote-cursor-label') as HTMLElement
            if (labelNode) {
              labelNode.textContent = cursor.username
              labelNode.style.backgroundColor = cursor.color
            }
            const cursorNode = domNode.querySelector('.remote-cursor-line') as HTMLElement
            if (cursorNode) {
              cursorNode.style.backgroundColor = cursor.color
            }
          }
          editor.layoutContentWidget(widget)
        }
      }

      return {
        range: {
          startLineNumber: line,
          startColumn: column,
          endLineNumber: line,
          endColumn: column,
        },
        options: {
          isWholeLine: false,
          stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
        },
      }
    })

    decorationsRef.current = editor.deltaDecorations(decorationsRef.current, newDecorations)
  }, [remoteCursors, currentUserId])

  useEffect(() => {
    renderRemoteCursors()
  }, [renderRemoteCursors])

  useEffect(() => {
    return () => {
      const editor = editorRef.current
      if (editor) {
        contentWidgetsRef.current.forEach((widget) => {
          editor.removeContentWidget(widget)
        })
        contentWidgetsRef.current.clear()
        decorationsRef.current = editor.deltaDecorations(decorationsRef.current, [])
      }
    }
  }, [])

  const handleEditorDidMount: OnMount = (editor) => {
    editorRef.current = editor
    bindEditor(editor)

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      handleSave()
    })

    renderRemoteCursors()
  }

  const handleSave = useCallback(() => {
    const currentContent = getContent()
    if (onSave) {
      onSave(currentContent, title)
    }
    setSaved(true)
  }, [getContent, onSave, title])

  const debouncedAutoSave = useCallback(
    debounce(() => {
      const currentContent = getContent()
      if (onSave) {
        onSave(currentContent, title)
      }
      setSaved(true)
    }, 2000),
    [getContent, onSave, title]
  )

  useEffect(() => {
    if (!saved) {
      debouncedAutoSave()
    }
    return () => {
      debouncedAutoSave.cancel()
    }
  }, [content, saved, debouncedAutoSave])

  const handleEditorChange: OnChange = (value) => {
    const newContent = value ?? ''
    setContent(newContent)
    setSaved(false)
  }

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTitle(e.target.value)
    setSaved(false)
  }

  const previewHtml = marked.parse(content) as string

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-900">
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200 dark:border-gray-700">
        <input
          type="text"
          value={title}
          onChange={handleTitleChange}
          className="text-lg font-semibold bg-transparent border-none outline-none focus:ring-0 flex-1 text-gray-900 dark:text-gray-100"
          placeholder="文档标题"
        />
        <div className="flex items-center gap-3">
          <span className={`text-sm ${saved ? 'text-green-600 dark:text-green-400' : 'text-yellow-600 dark:text-yellow-400'}`}>
            {saved ? '已保存' : '保存中...'}
          </span>
          {synced && (
            <span className="text-xs text-blue-600 dark:text-blue-400 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              已同步
            </span>
          )}
          <button
            onClick={handleSave}
            className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            保存 (Ctrl+S)
          </button>
        </div>
      </div>
      <div className="flex flex-1 overflow-hidden">
        <div className="w-1/2 h-full border-r border-gray-200 dark:border-gray-700">
          <Editor
            height="100%"
            defaultLanguage="markdown"
            value={initialContent}
            theme={isDark ? 'vs-dark' : 'vs-light'}
            onMount={handleEditorDidMount}
            onChange={handleEditorChange}
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              lineNumbers: 'on',
              wordWrap: 'on',
              wrappingIndent: 'indent',
              automaticLayout: true,
              scrollBeyondLastLine: false,
              padding: { top: 16, bottom: 16 },
            }}
          />
        </div>
        <div className="w-1/2 h-full overflow-y-auto scrollbar-thin p-6 bg-white dark:bg-gray-900">
          <div
            className="markdown-preview prose prose-sm max-w-none dark:prose-invert"
            dangerouslySetInnerHTML={{ __html: previewHtml }}
          />
        </div>
      </div>
    </div>
  )
}

declare const monaco: {
  KeyMod: {
    CtrlCmd: number
  }
  KeyCode: {
    KeyS: number
  }
  editor: {
    ContentWidgetPositionPreference: {
      EXACT: any
    }
    TrackedRangeStickiness: {
      NeverGrowsWhenTypingAtEdges: any
    }
    EditorOption: {
      lineHeight: any
    }
  }
}

export default EditorComponent
