import type { OpenDialogOptions, SaveDialogOptions } from 'electron'

declare global {
  interface Window {
    api: {
      showSaveDialog: (options: SaveDialogOptions) => Promise<string | null>
      showOpenDialog: (
        options: OpenDialogOptions
      ) => Promise<{ filePath: string; content: string } | null>
      readFile: (filePath: string) => Promise<string>
      getRecentFiles: () => Promise<string[]>
      confirmDiscard: () => Promise<boolean>
      getPathForFile: (file: File) => string
      exportPdf: (html: string, pdfPath: string) => Promise<{ success: boolean; error?: string }>
      exportDocx: (html: string, docxPath: string) => Promise<{ success: boolean; error?: string }>
      exportHtml: (html: string, htmlPath: string) => Promise<{ success: boolean; error?: string }>
    }
  }
}
