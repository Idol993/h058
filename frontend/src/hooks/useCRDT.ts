import { useEffect, useRef, useState, useCallback } from 'react'
import * as Y from 'yjs'
import { MonacoBinding } from 'y-monaco'
import type { editor } from 'monaco-editor'

interface UseCRDTOptions {
  docId: string | undefined
  initialContent?: string
  onContentChange?: (content: string) => void
}

interface UseCRDTResult {
  ydoc: Y.Doc | null
  ytext: Y.Text | null
  binding: MonacoBinding | null
  bindEditor: (editorInstance: editor.IStandaloneCodeEditor) => void
  getContent: () => string
  setContent: (content: string) => void
  synced: boolean
}

export function useCRDT({ docId, initialContent = '', onContentChange }: UseCRDTOptions): UseCRDTResult {
  const ydocRef = useRef<Y.Doc | null>(null)
  const ytextRef = useRef<Y.Text | null>(null)
  const bindingRef = useRef<MonacoBinding | null>(null)
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null)
  const observerCallbackRef = useRef<(() => void) | null>(null)
  const [synced, setSynced] = useState(false)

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

    setSynced(true)

    const observer = () => {
      if (onContentChange) {
        onContentChange(ytext.toString())
      }
    }
    ytext.observe(observer)
    observerCallbackRef.current = observer

    return () => {
      ytext.unobserve(observer)
      observerCallbackRef.current = null
      if (bindingRef.current) {
        bindingRef.current.destroy()
        bindingRef.current = null
      }
      ydoc.destroy()
      ydocRef.current = null
      ytextRef.current = null
      setSynced(false)
    }
  }, [docId])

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
  }, [])

  const getContent = useCallback((): string => {
    return ytextRef.current?.toString() ?? ''
  }, [])

  const setContent = useCallback((content: string) => {
    if (!ydocRef.current || !ytextRef.current) return
    const ytext = ytextRef.current
    ydocRef.current.transact(() => {
      if (ytext.length > 0) {
        ytext.delete(0, ytext.length)
      }
      ytext.insert(0, content)
    })
  }, [])

  return {
    ydoc: ydocRef.current,
    ytext: ytextRef.current,
    binding: bindingRef.current,
    bindEditor,
    getContent,
    setContent,
    synced,
  }
}
