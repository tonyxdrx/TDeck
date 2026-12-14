export type SkillItem = {
  readonly name: string
  readonly description: string | null
  readonly theme: string | null
  readonly path: string
}

const normalize = (value: string) => value.replaceAll("\\", "/").replace(/\/+$/, "")

// Only project files can be opened through the current project-file command.
export const projectSkillPath = (root: string | undefined, path: string): string | undefined => {
  if (!root) return undefined
  const parent = normalize(root)
  const file = normalize(path)
  const windows = /^[a-z]:\//i.test(parent)
  if (
    !(windows
      ? file.toLowerCase().startsWith(`${parent.toLowerCase()}/`)
      : file.startsWith(`${parent}/`))
  )
    return undefined
  return file.slice(parent.length + 1)
}
