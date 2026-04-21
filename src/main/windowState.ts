import { app, screen, Rectangle } from 'electron'
import fs from 'fs'
import { join } from 'path'

export interface WindowBounds {
  x?: number
  y?: number
  width: number
  height: number
}

const DEFAULT_BOUNDS: WindowBounds = { width: 900, height: 670 }

function stateFile(): string {
  return join(app.getPath('userData'), 'window-state.json')
}

function boundsVisible(b: WindowBounds): boolean {
  if (b.x === undefined || b.y === undefined) return true
  const rect: Rectangle = { x: b.x, y: b.y, width: b.width, height: b.height }
  return screen.getAllDisplays().some((d) => {
    const wa = d.workArea
    return (
      rect.x < wa.x + wa.width &&
      rect.x + rect.width > wa.x &&
      rect.y < wa.y + wa.height &&
      rect.y + rect.height > wa.y
    )
  })
}

export function loadBounds(): WindowBounds {
  try {
    const raw = fs.readFileSync(stateFile(), 'utf-8')
    const parsed = JSON.parse(raw) as WindowBounds
    if (
      typeof parsed.width === 'number' &&
      typeof parsed.height === 'number' &&
      parsed.width >= 400 &&
      parsed.height >= 300 &&
      boundsVisible(parsed)
    ) {
      return parsed
    }
  } catch {
    // first run or corrupt file
  }
  return DEFAULT_BOUNDS
}

export function saveBounds(bounds: WindowBounds): void {
  try {
    fs.writeFileSync(stateFile(), JSON.stringify(bounds))
  } catch {
    // best-effort persistence
  }
}
