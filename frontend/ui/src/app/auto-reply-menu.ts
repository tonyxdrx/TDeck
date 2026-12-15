import { isWindow } from "@novadeck/core/roster"
import type { Tile } from "@novadeck/core/types"

import type { AutoReplyMenu } from "../terminals/window-menu"
import { useUiState, useWorkspaceServices } from "./controller/context"
import { setAutoReplyLevel } from "./ui-store"

// What a terminal's menu offers to set its auto-reply level, the same in its tab's menu and
// its header's. Undefined for a window, which runs no agent.
export const useAutoReplyMenu = (tile: Tile): AutoReplyMenu | undefined => {
  const { ui } = useWorkspaceServices()
  const level = useUiState((state) => state.autoReplyLevels[tile.id] ?? "manual")
  if (isWindow(tile)) return undefined
  return { level, onSelect: (next) => setAutoReplyLevel(ui, tile.id, next) }
}
