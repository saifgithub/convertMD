# ConvertMD

A desktop app that converts Markdown files to **PDF**, **DOCX**, or **HTML**.

Built with Electron, React, and TypeScript.

## Features

- Drag-and-drop or file-picker input for `.md`, `.markdown`, `.html`, `.htm`, `.docx`, or `.pdf`
- HTML / Word / PDF documents are auto-converted to Markdown on import (turndown + mammoth + pdf2md)
- PDF import is best-effort text extraction — headings, tables, and inline styles are not reconstructed; scanned PDFs are not OCR'd
- CodeMirror 6 editor with Markdown syntax highlighting
- Live preview with syntax-highlighted code blocks (highlight.js)
- Export to PDF, Word (DOCX), or HTML
- Light and dark theme
- Recent files list
- Remembers window size and position
- Warns on close if you have unsaved changes

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build:mac    # macOS .dmg
npm run build:win    # Windows installer (NSIS)
npm run build:linux  # AppImage, snap, deb
```

Output lands in `dist/`.

## Project layout

```text
src/
  main/       Electron main process (window, IPC, file system, PDF/DOCX export)
  preload/    contextBridge API exposed to the renderer as window.api
  renderer/   React UI (editor + live preview + export buttons)
```

## License

MIT — see [LICENSE](LICENSE).
