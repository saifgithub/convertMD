import { app, shell, BrowserWindow, ipcMain, dialog } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import fs from 'fs'
import htmlToDocx from 'html-to-docx'
import TurndownService from 'turndown'
import { gfm } from 'turndown-plugin-gfm'
import mammoth from 'mammoth'
import pdf2md from '@opendocsg/pdf2md'
import { loadBounds, saveBounds } from './windowState'
import { getRecent, addRecent } from './recentFiles'

function makeTurndown(): TurndownService {
  const t = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
    emDelimiter: '_'
  })
  t.use(gfm)
  return t
}

async function readAsMarkdown(filePath: string): Promise<string> {
  const ext = filePath.toLowerCase().split('.').pop()
  if (ext === 'md' || ext === 'markdown') {
    return fs.readFileSync(filePath, 'utf-8')
  }
  if (ext === 'html' || ext === 'htm') {
    const html = fs.readFileSync(filePath, 'utf-8')
    return makeTurndown().turndown(html)
  }
  if (ext === 'docx') {
    const { value: html } = await mammoth.convertToHtml({ path: filePath })
    return makeTurndown().turndown(html)
  }
  if (ext === 'pdf') {
    const buffer = fs.readFileSync(filePath)
    return await pdf2md(buffer)
  }
  throw new Error(`Unsupported file type: .${ext}`)
}

function createWindow(): void {
  const stored = loadBounds()

  const mainWindow = new BrowserWindow({
    width: stored.width,
    height: stored.height,
    ...(stored.x !== undefined && stored.y !== undefined ? { x: stored.x, y: stored.y } : {}),
    minWidth: 600,
    minHeight: 400,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.on('close', () => {
    const b = mainWindow.getBounds()
    saveBounds({ x: b.x, y: b.y, width: b.width, height: b.height })
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.convertmd.app')
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // ---- File dialogs ----
  ipcMain.handle('show-save-dialog', async (event, options) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    if (!window) return null
    const { canceled, filePath } = await dialog.showSaveDialog(window, options)
    if (canceled) return null
    return filePath
  })

  ipcMain.handle('show-open-dialog', async (event, options) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    if (!window) return null
    const { canceled, filePaths } = await dialog.showOpenDialog(window, options)
    if (canceled || filePaths.length === 0) return null
    const filePath = filePaths[0]
    const content = await readAsMarkdown(filePath)
    addRecent(filePath)
    return { filePath, content }
  })

  ipcMain.handle('read-file', async (_, options) => {
    const content = await readAsMarkdown(options.filePath)
    addRecent(options.filePath)
    return content
  })

  // ---- Recent files ----
  ipcMain.handle('get-recent-files', async () => {
    return getRecent()
  })

  // ---- Confirm discard (native dialog) ----
  ipcMain.handle('confirm-discard', async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    if (!window) return true
    const { response } = await dialog.showMessageBox(window, {
      type: 'warning',
      buttons: ['Discard changes', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      title: 'Unsaved changes',
      message: 'You have unsaved changes in the editor.',
      detail: 'Opening another file will discard them. Continue?'
    })
    return response === 0
  })

  // ---- Exports ----
  ipcMain.handle('export-pdf', async (_event, { html, pdfPath }) => {
    const printWindow = new BrowserWindow({
      show: false,
      webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true }
    })

    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)

    try {
      const data = await printWindow.webContents.printToPDF({
        printBackground: true,
        pageSize: 'A4'
      })
      fs.writeFileSync(pdfPath, data)
      return { success: true }
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : String(error) }
    } finally {
      printWindow.close()
    }
  })

  ipcMain.handle('export-docx', async (_, { html, docxPath }) => {
    try {
      const fileBuffer = await htmlToDocx(html, null, {
        table: { row: { cantSplit: true } },
        footer: true,
        pageNumber: true
      })
      fs.writeFileSync(docxPath, fileBuffer)
      return { success: true }
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : String(error) }
    }
  })

  ipcMain.handle('export-html', async (_, { html, htmlPath }) => {
    try {
      fs.writeFileSync(htmlPath, html)
      return { success: true }
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : String(error) }
    }
  })

  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
