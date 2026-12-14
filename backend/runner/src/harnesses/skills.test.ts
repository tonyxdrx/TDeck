import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { listSkills } from "./skills.js"

describe("skills catalogue", () => {
  it("reads frontmatter from skills within the supplied roots", async () => {
    const root = await mkdtemp(join(tmpdir(), "novadeck-skills-"))
    try {
      await mkdir(join(root, "design", "draw"), { recursive: true })
      await writeFile(
        join(root, "design", "draw", "SKILL.md"),
        "---\nname: draw\ndescription: Drawing help\n---\nPrivate body",
      )
      expect(await listSkills([root, root])).toEqual([
        {
          name: "draw",
          description: "Drawing help",
          theme: "design",
          path: join(root, "design", "draw", "SKILL.md"),
        },
      ])
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it("ignores malformed files and directories linked outside the root", async () => {
    const root = await mkdtemp(join(tmpdir(), "novadeck-skills-"))
    const outside = await mkdtemp(join(tmpdir(), "novadeck-outside-"))
    try {
      await mkdir(join(root, "bad"))
      await writeFile(join(root, "bad", "SKILL.md"), "no frontmatter")
      await writeFile(join(outside, "SKILL.md"), "---\nname: hidden\n---\nbody")
      await symlink(outside, join(root, "link"), process.platform === "win32" ? "junction" : "dir")
      expect(await listSkills([root])).toEqual([])
    } finally {
      await rm(root, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })
})
