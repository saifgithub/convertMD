import { useEffect, useRef } from 'react'
import { EditorState, Compartment } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { markdown } from '@codemirror/lang-markdown'
import { oneDark } from '@codemirror/theme-one-dark'

interface Props {
  value: string
  onChange: (value: string) => void
  theme: 'light' | 'dark'
  onViewReady?: (view: EditorView | null) => void
}

const baseTheme = EditorView.theme({
  '&': { height: '100%', fontSize: '14px' },
  '.cm-scroller': {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    lineHeight: '1.5'
  },
  '.cm-content': { padding: '16px 0' },
  '.cm-gutters': { border: 'none' }
})

const lightTheme = EditorView.theme(
  {
    '&': { backgroundColor: '#ffffff', color: '#1f2937' },
    '.cm-gutters': { backgroundColor: '#f9fafb', color: '#9ca3af' },
    '.cm-activeLine': { backgroundColor: '#f3f4f6' },
    '.cm-activeLineGutter': { backgroundColor: '#f3f4f6' }
  },
  { dark: false }
)

function MarkdownEditor({ value, onChange, theme, onViewReady }: Props): React.JSX.Element {
  const parentRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const themeCompartment = useRef(new Compartment())
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onViewReadyRef = useRef(onViewReady)
  onViewReadyRef.current = onViewReady

  useEffect(() => {
    if (!parentRef.current) return

    const updateListener = EditorView.updateListener.of((v) => {
      if (v.docChanged) {
        onChangeRef.current(v.state.doc.toString())
      }
    })

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        history(),
        highlightActiveLine(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        markdown(),
        EditorView.lineWrapping,
        baseTheme,
        themeCompartment.current.of(theme === 'dark' ? oneDark : lightTheme),
        updateListener
      ]
    })

    const view = new EditorView({ state, parent: parentRef.current })
    viewRef.current = view
    onViewReadyRef.current?.(view)

    return () => {
      onViewReadyRef.current?.(null)
      view.destroy()
      viewRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Sync external value changes (loading a different file) into the editor
  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value }
      })
    }
  }, [value])

  // Swap theme
  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({
      effects: themeCompartment.current.reconfigure(theme === 'dark' ? oneDark : lightTheme)
    })
  }, [theme])

  return <div ref={parentRef} className="cm-editor-host" />
}

export default MarkdownEditor
