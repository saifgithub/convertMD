import { app } from 'electron'
import fs from 'fs'
import { join } from 'path'

const MAX_RECENT = 10

function recentFile(): string {
  return join(app.getPath('userData'), 'recent-files.json')
}

function readRaw(): string[] {
  try {
    const raw = fs.readFileSync(recentFile(), 'utf-8')
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed.filter((p) => typeof p === 'string')
  } catch {
    // first run or corrupt file
  }
  return []
}

function writeRaw(paths: string[]): void {
  try {
    fs.writeFileSync(recentFile(), JSON.stringify(paths))
  } catch {
    // best-effort
  }
}

export function getRecent(): string[] {
  const stored = readRaw()
  const alive = stored.filter((p) => {
    try {
      return fs.statSync(p).isFile()
    } catch {
      return false
    }
  })
  if (alive.length !== stored.length) writeRaw(alive)
  return alive
}

export function addRecent(filePath: string): void {
  const current = readRaw()
  const next = [filePath, ...current.filter((p) => p !== filePath)].slice(0, MAX_RECENT)
  writeRaw(next)
}
