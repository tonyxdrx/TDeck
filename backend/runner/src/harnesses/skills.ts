import { open, readdir, realpath } from "node:fs/promises"
import { basename, join, relative, sep } from "node:path"

export type SkillEntry = {
  name: string
  description: string | null
  theme: string | null
  path: string
}

// Stop at the closing frontmatter delimiter: skill bodies are never read by the catalogue.
const frontmatter = async (path: string): Promise<string | undefined> => {
  const file = await open(path, "r").catch(() => undefined)
  if (!file) return undefined
  try {
    let text = ""
    const byte = Buffer.alloc(1)
    // One byte at a time avoids reading past the closing delimiter into the body.
    // oxlint-disable-next-line no-await-in-loop
    while (text.length < 16_384 && (await file.read(byte, 0, 1, null)).bytesRead) {
      text += byte.toString("latin1")
      if (text.startsWith("---\n") || text.startsWith("---\r\n")) {
        if (/\r?\n---\r?\n$/.test(text)) return Buffer.from(text, "latin1").toString("utf8")
      } else if (text.length >= 5) return undefined
    }
    return undefined
  } finally {
    await file.close()
  }
}

const field = (front: string, key: string): string | null => {
  const match = front.match(new RegExp(`^${key}:\\s*(.+)$`, "m"))
  const value = match?.[1]?.trim().replace(/^(["'])(.*)\1$/, "$2")
  return value || null
}

// Paths outside a chosen root through a symlink are never traversed.
export const listSkills = async (roots: readonly string[]): Promise<SkillEntry[]> => {
  const found = new Map<string, SkillEntry>()
  for (const root of roots) {
    // oxlint-disable-next-line no-await-in-loop
    const base = await realpath(root).catch(() => undefined)
    if (!base) continue
    const walk = async (folder: string, depth: number, theme: string | null): Promise<void> => {
      const actual = await realpath(folder).catch(() => undefined)
      if (!actual) return
      const inside = relative(base, actual)
      if (inside === ".." || inside.startsWith(`..${sep}`)) return
      const entries = await readdir(actual, { withFileTypes: true }).catch(() => [])
      if (entries.some((entry) => entry.isFile() && entry.name === "SKILL.md")) {
        const path = join(actual, "SKILL.md")
        const front = await frontmatter(path)
        if (front)
          found.set(path, {
            name: field(front, "name") ?? basename(actual),
            description: field(front, "description"),
            theme: depth > 1 ? theme : null,
            path,
          })
        return
      }
      if (depth >= 3) return
      for (const entry of entries.slice(0, 500)) {
        if (entry.isDirectory())
          // oxlint-disable-next-line no-await-in-loop
          await walk(join(actual, entry.name), depth + 1, depth === 0 ? entry.name : theme)
      }
    }
    // oxlint-disable-next-line no-await-in-loop
    await walk(base, 0, null)
  }
  return [...found.values()].toSorted((a, b) => a.name.localeCompare(b.name))
}
