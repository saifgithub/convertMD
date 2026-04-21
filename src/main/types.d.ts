declare module 'turndown-plugin-gfm' {
  import type TurndownService from 'turndown'
  export function gfm(turndown: TurndownService): void
  export function tables(turndown: TurndownService): void
  export function strikethrough(turndown: TurndownService): void
  export function taskListItems(turndown: TurndownService): void
}

declare module '@opendocsg/pdf2md' {
  interface Pdf2MdCallbacks {
    metadataParsed?: (metadata: unknown) => void
    pageParsed?: (pages: unknown[]) => void
    documentParsed?: (document: unknown, pages: unknown[]) => void
    fontParsed?: (font: unknown) => void
  }
  function pdf2md(pdfBuffer: Buffer | Uint8Array, callbacks?: Pdf2MdCallbacks): Promise<string>
  export default pdf2md
}
