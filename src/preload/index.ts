import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { OpenDialogOptions, SaveDialogOptions } from 'electron'

const api = {
  showSaveDialog: (options: SaveDialogOptions) => ipcRenderer.invoke('show-save-dialog', options),
  showOpenDialog: (options: OpenDialogOptions) => ipcRenderer.invoke('show-open-dialog', options),
  readFile: (filePath: string) => ipcRenderer.invoke('read-file', { filePath }),
  getRecentFiles: () => ipcRenderer.invoke('get-recent-files'),
  confirmDiscard: () => ipcRenderer.invoke('confirm-discard'),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  exportPdf: (html: string, pdfPath: string) => ipcRenderer.invoke('export-pdf', { html, pdfPath }),
  exportDocx: (html: string, docxPath: string) =>
    ipcRenderer.invoke('export-docx', { html, docxPath }),
  exportHtml: (html: string, htmlPath: string) =>
    ipcRenderer.invoke('export-html', { html, htmlPath })
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.api = api
}
