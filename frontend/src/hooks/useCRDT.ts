import { useEffect, useRef, useState, useCallback } from 'react'
import * as Y from 'yjs'
import { MonacoBinding } from 'y-monaco'
import type { editor } from 'monaco-editor'
import type { CursorPosition } from './useSocket'

interface UseCRDTOptions {
  docId: number | string | undefined
  initialContent?: string
  onContentChange?: (content: string) => void
  collaboration?: {
    sendYjsUpdate: (docId: number | string, update: Uint8Array) => void
    sendCursorPosition: (docId: number | string, position: CursorPosition) => void
    onYjsState: (callback: (state: Uint8Array) => void) => void
    onYjsUpdate: (callback: (update: Uint8Array) => void) => void
  }
}

interface UseCRDTResult {
  ydoc: Y.Doc | null
  ytext: Y.Text | null
  bindEditor: (editorInstance: editor.IStandaloneCodeEditor) => void
  getContent: () => string
  getYjsState: () => Uint8Array
  synced: boolean
}

export function useCRDT({ docId, initialContent = '', onContentChange, collaboration }: UseCRDTOptions): UseCRDTResult {
  const ydocRef = useRef<Y.Doc | null>(null)
  const ytextRef = useRef<Y.Text | null>(null)
  const bindingRef = useRef<MonacoBinding | null>(null)
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
  const observerCallbackRef = useRef<(() => void) | null>(null)
  const saveIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const lastStateRef = useRef<Uint8Array>(new Uint8Array())
  const cursorListenerRef = useRef<{ dispose: () => void } | null>(null)
  const [synced, setSynced] = useState(false)

  const getYjsState = useCallback((): Uint8Array => {
    if (!ydocRef.current) return new Uint8Array()
    return Y.encodeStateAsUpdate(ydocRef.current)
  }, [])

  useEffect(() => {
    if (!docId) return

    const ydoc = new Y.Doc()
    const ytext = ydoc.getText('monaco')

    ydocRef.current = ydoc
    ytextRef.current = ytext

    if (initialContent && ytext.length === 0) {
      ydoc.transact(() => {
        ytext.insert(0, initialContent)
      })
    }

    const observer = () => {
      if (onContentChange) {
        onContentChange(ytext.toString())
      }
    }
    ytext.observe(observer)
    observerCallbackRef.current = observer

    const handleUpdate = (update: Uint8Array, origin: unknown) => {
      if (origin !== 'remote' && collaboration && docId) {
        collaboration.sendYjsUpdate(docId, update)
      }
    }
    ydoc.on('update', handleUpdate)

    if (collaboration) {
      collaboration.onYjsState((state: Uint8Array) => {
        if (ydocRef.current) {
          Y.applyUpdate(ydocRef.current, state, 'remote')
          setSynced(true)
        }
      })

      collaboration.onYjsUpdate((update: Uint8Array) => {
        if (ydocRef.current) {
          Y.applyUpdate(ydocRef.current, update, 'remote')
        }
      })
    } else {
      setSynced(true)
    }

    saveIntervalRef.current = setInterval(() => {
      if (ydocRef.current) {
        const currentState = Y.encodeStateAsUpdate(ydocRef.current)
        if (currentState.byteLength !== lastStateRef.current.byteLength ||
            (currentState.byteLength > 0 &&
             currentState.some((b, i) => b !== lastStateRef.current[i]))) {
          lastStateRef.current = currentState
        }
      }
    }, 5000)

    const ydocUpdateForSave = () => {
      if (ydocRef.current) {
        lastStateRef.current = Y.encodeStateAsUpdate(ydocRef.current)
      }
    }
    ydoc.on('update', ydocUpdateForSave)

    return () => {
      ydoc.off('update', handleUpdate)
      ydoc.off('update', ydocUpdateForSave)
      ytext.unobserve(observer)
      observerCallbackRef.current = null

      if (saveIntervalRef.current) {
        clearInterval(saveIntervalRef.current)
        saveIntervalRef.current = null
      }
      if (cursorListenerRef.current) {
        cursorListenerRef.current.dispose()
        cursorListenerRef.current = null
      }
      if (bindingRef.current) {
        bindingRef.current.destroy()
        bindingRef.current = null
      }
      ydoc.destroy()
      ydocRef.current = null
      ytextRef.current = null
      setSynced(false)
    }
  }, [docId, initialContent, collaboration, onContentChange])

  useEffect(() => {
    if (!ydocRef.current || !ytextRef.current) return
    if (!initialContent) return
    if (ytextRef.current.length > 0) return

    const ydoc = ydocRef.current
    const ytext = ytextRef.current

    ydoc.transact(() => {
      ytext.insert(0, initialContent)
    })
  }, [initialContent])

  const bindEditor = useCallback((editorInstance: editor.IStandaloneCodeEditor) => {
    if (bindingRef.current) {
      bindingRef.current.destroy()
      bindingRef.current = null
    }
    if (cursorListenerRef.current) {
      cursorListenerRef.current.dispose()
      cursorListenerRef.current = null
    }

    editorRef.current = editorInstance

    if (ydocRef.current && ytextRef.current) {
      const model = editorInstance.getModel()
      if (model) {
        bindingRef.current = new MonacoBinding(
          ytextRef.current,
          model,
          new Set([editorInstance]),
          null
        )
      }
    }

    if (docId && collaboration) {
      const sendCursor = () => {
        const position = editorInstance.getPosition()
        if (position) {
          collaboration.sendCursorPosition(docId, {
            line: position.lineNumber,
            column: position.column,
          })
        }
      }

      const disposable = editorInstance.onDidChangeCursorPosition(sendCursor)
      cursorListenerRef.current = disposable
      sendCursor()
    }
  }, [docId, collaboration])

  const getContent = useCallback((): string => {
    return ytextRef.current?.toString() ?? ''
  }, [])

  return {
    ydoc: ydocRef.current,
    ytext: ytextRef.current,
    bindEditor,
    getContent,
    getYjsState,
    synced,
  }
}

export default useCRDT
