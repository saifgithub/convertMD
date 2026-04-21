import { useState, useEffect, useMemo, useRef } from 'react'
import {
  FileUp,
  FileText,
  FileCode2,
  FileCheck2,
  Presentation,
  BookOpen,
  Clock,
  Sun,
  Moon
} from 'lucide-react'
import { marked } from 'marked'
import type { Token, Tokens } from 'marked'
import { markedHighlight } from 'marked-highlight'
import hljs from 'highlight.js'
import githubCss from 'highlight.js/styles/github.css?inline'
import githubDarkCss from 'highlight.js/styles/github-dark.css?inline'
import { EditorView } from '@codemirror/view'
import MarkdownEditor from './components/MarkdownEditor'
import './assets/main.css'

type Theme = 'light' | 'dark'

marked.use(
  markedHighlight({
    langPrefix: 'hljs language-',
    highlight(code, lang) {
      const language = lang && hljs.getLanguage(lang) ? lang : 'plaintext'
      try {
        return hljs.highlight(code, { language }).value
      } catch {
        return code
      }
    }
  })
)

// Annotate top-level tokens with their 1-based source line, so the renderer
// can stamp data-source-line on block elements for scroll-sync anchor mapping.
type LinedToken = Token & { __line?: number }

marked.use({
  hooks: {
    processAllTokens(tokens) {
      let line = 1
      for (const t of tokens as LinedToken[]) {
        t.__line = line
        const raw = (t as { raw?: string }).raw ?? ''
        for (let i = 0; i < raw.length; i++) if (raw.charCodeAt(i) === 10) line++
      }
      return tokens
    }
  },
  renderer: {
    heading(token) {
      const l = (token as LinedToken).__line ?? 0
      const text = this.parser.parseInline(token.tokens ?? [])
      return `<h${token.depth} data-source-line="${l}">${text}</h${token.depth}>\n`
    },
    paragraph(token) {
      const l = (token as LinedToken).__line ?? 0
      const text = this.parser.parseInline(token.tokens ?? [])
      return `<p data-source-line="${l}">${text}</p>\n`
    },
    blockquote(token) {
      const l = (token as LinedToken).__line ?? 0
      const body = this.parser.parse((token as Tokens.Blockquote).tokens ?? [])
      return `<blockquote data-source-line="${l}">\n${body}</blockquote>\n`
    },
    list(token) {
      const t = token as Tokens.List & LinedToken
      const l = t.__line ?? 0
      const tag = t.ordered ? 'ol' : 'ul'
      const startAttr = t.ordered && t.start !== 1 ? ` start="${t.start}"` : ''
      let body = ''
      for (const item of t.items) body += this.listitem(item)
      return `<${tag} data-source-line="${l}"${startAttr}>\n${body}</${tag}>\n`
    },
    code(token) {
      const t = token as Tokens.Code & LinedToken
      const l = t.__line ?? 0
      const langClass = (t.lang || '').match(/\S*/)?.[0] ?? ''
      const body = (t.escaped ? t.text : escapeHtml(t.text)).replace(/\n$/, '') + '\n'
      const codeAttr = langClass ? ` class="hljs language-${escapeHtml(langClass)}"` : ''
      return `<pre data-source-line="${l}"><code${codeAttr}>${body}</code></pre>\n`
    },
    table(token) {
      const t = token as Tokens.Table & LinedToken
      const l = t.__line ?? 0
      let header = ''
      for (let i = 0; i < t.header.length; i++) {
        header += this.tablecell({ ...t.header[i], header: true, align: t.align[i] })
      }
      let body = ''
      for (const row of t.rows) {
        let cells = ''
        for (let i = 0; i < row.length; i++) {
          cells += this.tablecell({ ...row[i], header: false, align: t.align[i] })
        }
        body += this.tablerow({ text: cells })
      }
      return `<table data-source-line="${l}">\n<thead>\n${this.tablerow({ text: header })}</thead>\n${
        body ? `<tbody>${body}</tbody>\n` : ''
      }</table>\n`
    },
    hr(token) {
      const l = (token as LinedToken).__line ?? 0
      return `<hr data-source-line="${l}">\n`
    }
  }
})

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function basename(path: string): string {
  return path.split(/[\\/]/).pop() ?? path
}

function stripExtension(path: string): string {
  return path.replace(/\.[^.]+$/, '')
}

function previewStyles(theme: Theme): string {
  const hljsCss = theme === 'dark' ? githubDarkCss : githubCss
  if (theme === 'dark') {
    return `
      ${hljsCss}
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #e4e4e7; background: #1a1a1f; max-width: 800px; margin: 0 auto; padding: 2em; }
      h1, h2, h3, h4 { color: #f4f4f5; border-bottom: 1px solid #3f3f46; padding-bottom: 0.3em; }
      a { color: #93c5fd; }
      code { font-family: ui-monospace, sans-serif; background: #2a2a35; padding: 0.2em 0.4em; border-radius: 3px; font-size: 85%; }
      pre { background: #0d1117; padding: 16px; border-radius: 6px; overflow: auto; }
      pre code { background: transparent; padding: 0; }
      table { border-collapse: collapse; width: 100%; margin-bottom: 1em; }
      th, td { border: 1px solid #3f3f46; padding: 8px; text-align: left; }
      th { background-color: #27272a; }
      blockquote { border-left: 4px solid #3f3f46; color: #a1a1aa; padding-left: 16px; margin-left: 0; }
    `
  }
  return `
    ${hljsCss}
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #333; background: #ffffff; max-width: 800px; margin: 0 auto; padding: 2em; }
    h1, h2, h3, h4 { color: #111; border-bottom: 1px solid #eee; padding-bottom: 0.3em; }
    code { font-family: ui-monospace, sans-serif; background: #f4f4f4; padding: 0.2em 0.4em; border-radius: 3px; font-size: 85%; }
    pre { background: #f6f8fa; padding: 16px; border-radius: 6px; overflow: auto; }
    pre code { background: transparent; padding: 0; }
    table { border-collapse: collapse; width: 100%; margin-bottom: 1em; }
    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    th { background-color: #f2f2f2; }
    blockquote { border-left: 4px solid #dfe2e5; color: #6a737d; padding-left: 16px; margin-left: 0; }
  `
}

function App(): React.JSX.Element {
  const [filePath, setFilePath] = useState<string | null>(null)
  const [markdown, setMarkdown] = useState<string>('')
  const [lastSavedMarkdown, setLastSavedMarkdown] = useState<string>('')
  const [htmlContent, setHtmlContent] = useState<string>('')
  const [status, setStatus] = useState<{
    message: string
    type: 'info' | 'error' | 'success'
  } | null>(null)
  const [recentFiles, setRecentFiles] = useState<string[]>([])
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('theme')
    return saved === 'dark' ? 'dark' : 'light'
  })

  const editorViewRef = useRef<EditorView | null>(null)
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const isSyncingRef = useRef(false)
  const previewLineRef = useRef(1)
  const [iframeLoadTick, setIframeLoadTick] = useState(0)

  const isDirty = useMemo(() => markdown !== lastSavedMarkdown, [markdown, lastSavedMarkdown])

  // Persist theme
  useEffect(() => {
    localStorage.setItem('theme', theme)
  }, [theme])

  // Load recent files on mount
  useEffect(() => {
    window.api
      .getRecentFiles()
      .then(setRecentFiles)
      .catch(() => {})
  }, [])

  // Drag-and-drop wiring
  useEffect(() => {
    const onDragOver = (e: DragEvent): void => {
      e.preventDefault()
      e.stopPropagation()
    }
    const onDrop = (e: DragEvent): void => {
      e.preventDefault()
      e.stopPropagation()
      const files = e.dataTransfer?.files
      if (files && files.length > 0) {
        const path = window.api.getPathForFile(files[0])
        if (path) handleFileSelect(path)
      }
    }
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('drop', onDrop)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDirty])

  // Warn on reload/close if dirty
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent): void => {
      if (isDirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [isDirty])

  // Markdown → HTML
  useEffect(() => {
    const parseMarkdown = async (): Promise<void> => {
      if (!markdown) {
        setHtmlContent('')
        return
      }
      const rawHtml = await marked.parse(markdown)
      const styledHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
${previewStyles(theme)}
</style>
</head>
<body>
${rawHtml}
</body>
</html>`
      setHtmlContent(styledHtml)
    }
    parseMarkdown()
  }, [markdown, theme])

  // Scroll-sync using source-line anchors (with a proportional fallback).
  useEffect(() => {
    const view = editorViewRef.current
    const iframe = iframeRef.current
    const previewDoc = iframe?.contentDocument
    const previewEl = (previewDoc?.scrollingElement ??
      previewDoc?.documentElement) as HTMLElement | null
    if (!view || !previewDoc || !previewEl) return

    const editorEl = view.scrollDOM

    // Anchor list: (sourceLine, previewTop) sorted by line. Collected from
    // [data-source-line] elements injected by the renderer overrides.
    type Anchor = { line: number; top: number }
    const buildAnchors = (): Anchor[] => {
      const nodes = previewDoc.querySelectorAll<HTMLElement>('[data-source-line]')
      const out: Anchor[] = []
      nodes.forEach((n) => {
        const l = Number(n.dataset.sourceLine)
        if (Number.isFinite(l)) out.push({ line: l, top: n.offsetTop })
      })
      out.sort((a, b) => a.line - b.line)
      return out
    }
    let anchors = buildAnchors()

    // Rebuild anchor offsetTops when preview size changes (fonts load, images resize, etc.)
    const ro = new ResizeObserver(() => {
      anchors = buildAnchors()
    })
    if (previewDoc.body) ro.observe(previewDoc.body)

    const lineToPreviewTop = (line: number): number => {
      if (anchors.length === 0) {
        const docLines = view.state.doc.lines
        const frac = docLines > 1 ? (line - 1) / (docLines - 1) : 0
        return frac * (previewEl.scrollHeight - previewEl.clientHeight)
      }
      if (line <= anchors[0].line) return anchors[0].top
      if (line >= anchors[anchors.length - 1].line) {
        const last = anchors[anchors.length - 1]
        const span = previewEl.scrollHeight - last.top
        const docLines = view.state.doc.lines
        const extra = Math.max(0, docLines - last.line)
        const frac = extra > 0 ? Math.min(1, (line - last.line) / extra) : 0
        return last.top + frac * span
      }
      let lo = 0
      let hi = anchors.length - 1
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1
        if (anchors[mid].line <= line) lo = mid
        else hi = mid
      }
      const a = anchors[lo]
      const b = anchors[hi]
      const t = (line - a.line) / (b.line - a.line)
      return a.top + t * (b.top - a.top)
    }

    const previewTopToLine = (top: number): number => {
      if (anchors.length === 0) {
        const max = previewEl.scrollHeight - previewEl.clientHeight
        const frac = max > 0 ? top / max : 0
        return 1 + frac * Math.max(0, view.state.doc.lines - 1)
      }
      if (top <= anchors[0].top) return anchors[0].line
      if (top >= anchors[anchors.length - 1].top) {
        const last = anchors[anchors.length - 1]
        const span = previewEl.scrollHeight - last.top
        const docLines = view.state.doc.lines
        const extra = Math.max(0, docLines - last.line)
        const frac = span > 0 ? Math.min(1, (top - last.top) / span) : 0
        return last.line + frac * extra
      }
      let lo = 0
      let hi = anchors.length - 1
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1
        if (anchors[mid].top <= top) lo = mid
        else hi = mid
      }
      const a = anchors[lo]
      const b = anchors[hi]
      const t = (top - a.top) / (b.top - a.top)
      return a.line + t * (b.line - a.line)
    }

    const editorTopToLine = (): number => {
      const info = view.elementAtHeight(editorEl.scrollTop)
      const pos = Math.max(0, Math.min(view.state.doc.length, info.from))
      return view.state.doc.lineAt(pos).number
    }

    const lineToEditorTop = (line: number): number => {
      const clamped = Math.max(1, Math.min(view.state.doc.lines, Math.floor(line)))
      const lineObj = view.state.doc.line(clamped)
      const block = view.lineBlockAt(lineObj.from)
      const frac = line - clamped
      const nextTop =
        clamped < view.state.doc.lines
          ? view.lineBlockAt(view.state.doc.line(clamped + 1).from).top
          : block.bottom
      return block.top + frac * (nextTop - block.top)
    }

    // Restore last-known preview line after srcDoc reload.
    if (previewLineRef.current > 1) {
      isSyncingRef.current = true
      previewEl.scrollTop = Math.max(0, lineToPreviewTop(previewLineRef.current))
      requestAnimationFrame(() => {
        isSyncingRef.current = false
      })
    }

    const releaseSync = (): void => {
      requestAnimationFrame(() => {
        isSyncingRef.current = false
      })
    }

    const onEditorScroll = (): void => {
      if (isSyncingRef.current) return
      const line = editorTopToLine()
      previewLineRef.current = line
      isSyncingRef.current = true
      previewEl.scrollTop = Math.max(0, lineToPreviewTop(line))
      releaseSync()
    }

    const onPreviewScroll = (): void => {
      if (isSyncingRef.current) return
      const line = previewTopToLine(previewEl.scrollTop)
      previewLineRef.current = line
      isSyncingRef.current = true
      editorEl.scrollTop = Math.max(0, lineToEditorTop(line))
      releaseSync()
    }

    editorEl.addEventListener('scroll', onEditorScroll, { passive: true })
    previewDoc.addEventListener('scroll', onPreviewScroll, { passive: true })

    return () => {
      ro.disconnect()
      editorEl.removeEventListener('scroll', onEditorScroll)
      previewDoc.removeEventListener('scroll', onPreviewScroll)
    }
  }, [iframeLoadTick])

  const handleIframeLoad = (): void => {
    setIframeLoadTick((n) => n + 1)
  }

  const confirmIfDirty = async (): Promise<boolean> => {
    if (!isDirty) return true
    return await window.api.confirmDiscard()
  }

  const SUPPORTED_EXTS = ['md', 'markdown', 'html', 'htm', 'docx', 'pdf']

  const extOf = (path: string): string => path.toLowerCase().split('.').pop() ?? ''

  const handleFileSelect = async (path: string): Promise<void> => {
    const ext = extOf(path)
    if (!SUPPORTED_EXTS.includes(ext)) {
      setStatus({
        message: 'Supported: .md, .markdown, .html, .htm, .docx, .pdf',
        type: 'error'
      })
      return
    }
    if (!(await confirmIfDirty())) return
    try {
      const content = await window.api.readFile(path)
      setFilePath(path)
      setMarkdown(content)
      setLastSavedMarkdown(content)
      let msg: string
      if (ext === 'md' || ext === 'markdown') msg = 'File loaded successfully.'
      else if (ext === 'pdf') msg = 'Imported from .pdf — text only, formatting not preserved.'
      else msg = `File imported from .${ext} successfully.`
      setStatus({ message: msg, type: ext === 'pdf' ? 'info' : 'success' })
      const updated = await window.api.getRecentFiles()
      setRecentFiles(updated)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setStatus({ message: `Error reading file: ${message}`, type: 'error' })
    }
  }

  const openBrowseDialog = async (): Promise<void> => {
    if (!(await confirmIfDirty())) return
    const res = await window.api.showOpenDialog({
      properties: ['openFile'],
      filters: [
        { name: 'Supported documents', extensions: SUPPORTED_EXTS },
        { name: 'Markdown', extensions: ['md', 'markdown'] },
        { name: 'HTML', extensions: ['html', 'htm'] },
        { name: 'Word Document', extensions: ['docx'] },
        { name: 'PDF', extensions: ['pdf'] }
      ]
    })
    if (res) {
      setFilePath(res.filePath)
      setMarkdown(res.content)
      setLastSavedMarkdown(res.content)
      const ext = extOf(res.filePath)
      let msg: string
      if (ext === 'md' || ext === 'markdown') msg = 'File loaded successfully.'
      else if (ext === 'pdf') msg = 'Imported from .pdf — text only, formatting not preserved.'
      else msg = `File imported from .${ext} successfully.`
      setStatus({ message: msg, type: ext === 'pdf' ? 'info' : 'success' })
      const updated = await window.api.getRecentFiles()
      setRecentFiles(updated)
    }
  }

  const handleExport = async (format: 'pdf' | 'docx' | 'html'): Promise<void> => {
    if (!htmlContent) return

    const extensions = {
      pdf: { name: 'PDF Document', ext: 'pdf' },
      docx: { name: 'Word Document', ext: 'docx' },
      html: { name: 'HTML Document', ext: 'html' }
    }

    const baseName = filePath ? stripExtension(basename(filePath)) : 'document'

    const savePath = await window.api.showSaveDialog({
      defaultPath: `${baseName}.${extensions[format].ext}`,
      filters: [{ name: extensions[format].name, extensions: [extensions[format].ext] }]
    })

    if (!savePath) return

    setStatus({ message: `Exporting to ${format.toUpperCase()}...`, type: 'info' })

    let res
    if (format === 'pdf') {
      res = await window.api.exportPdf(htmlContent, savePath)
    } else if (format === 'docx') {
      res = await window.api.exportDocx(htmlContent, savePath)
    } else {
      res = await window.api.exportHtml(htmlContent, savePath)
    }

    if (res.success) {
      setStatus({ message: `Successfully exported to ${savePath}`, type: 'success' })
    } else {
      setStatus({ message: `Export failed: ${res.error}`, type: 'error' })
    }
  }

  const toggleTheme = (): void => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))

  return (
    <div className="layout">
      <div className="sidebar">
        <h1 className="app-title">ConvertMD</h1>

        <div className={`dropzone ${filePath ? 'has-file' : ''}`} onClick={openBrowseDialog}>
          {filePath ? (
            <>
              <FileCheck2 size={48} className="icon-success" />
              <div className="file-info">
                {basename(filePath)}
                {isDirty && (
                  <span className="dirty-dot" title="Unsaved changes">
                    {' '}
                    •
                  </span>
                )}
              </div>
              <span className="file-info-sub">Click to select another</span>
            </>
          ) : (
            <>
              <FileUp size={48} className="icon-primary" />
              <div className="dropzone-text">
                Drop a <strong>.md</strong>, <strong>.html</strong>, <strong>.docx</strong>, or{' '}
                <strong>.pdf</strong> file
              </div>
              <button className="browse-btn">Browse Files</button>
            </>
          )}
        </div>

        {recentFiles.length > 0 && (
          <div className="recent-files">
            <h2>
              <Clock size={14} /> Recent
            </h2>
            <ul>
              {recentFiles.map((p) => (
                <li key={p}>
                  <button className="recent-btn" onClick={() => handleFileSelect(p)} title={p}>
                    {basename(p)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {(filePath || markdown) && (
          <div className="export-actions">
            <h2>Export As</h2>
            <button className="export-btn" onClick={() => handleExport('pdf')}>
              <Presentation size={20} /> PDF Document
            </button>
            <button className="export-btn" onClick={() => handleExport('docx')}>
              <BookOpen size={20} /> Word (.docx)
            </button>
            <button className="export-btn" onClick={() => handleExport('html')}>
              <FileCode2 size={20} /> HTML File
            </button>
          </div>
        )}

        <div className="sidebar-footer">
          <button className="theme-toggle" onClick={toggleTheme} title="Toggle theme">
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            <span>{theme === 'dark' ? 'Light' : 'Dark'} mode</span>
          </button>
        </div>

        {status && <div className={`status-bar ${status.type}`}>{status.message}</div>}
      </div>

      <div className={`main-content ${theme}`}>
        <div className="split-workspace">
          <div className="editor-pane">
            <div className="preview-header">
              <h2>Editor</h2>
              {isDirty && <span className="badge badge-dirty">Unsaved</span>}
            </div>
            <div className="editor-container">
              <MarkdownEditor
                value={markdown}
                onChange={setMarkdown}
                theme={theme}
                onViewReady={(v) => {
                  editorViewRef.current = v
                }}
              />
            </div>
          </div>

          <div className="workspace-divider" />

          <div className="preview-pane">
            <div className="preview-header">
              <h2>Live Preview</h2>
              <span className="badge">Read-only</span>
            </div>
            <div className="preview-container">
              {htmlContent ? (
                <iframe
                  ref={iframeRef}
                  title="preview"
                  srcDoc={htmlContent}
                  className="preview-iframe"
                  sandbox="allow-same-origin"
                  onLoad={handleIframeLoad}
                />
              ) : (
                <div className="empty-preview">
                  <FileText size={64} opacity={0.2} />
                  <p>Load a markdown file or type to see the formatted preview here.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
