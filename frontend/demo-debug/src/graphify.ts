import type { GraphifyClient, GraphifyState } from "@novadeck/core/graphify/client"
import { createStore } from "@novadeck/core/store"
import { createDemoGraphify } from "@novadeck/demo/graphify"

import type { DemoActionGroup } from "./types"

export { createDemoGraphify, isDemoGraphify } from "@novadeck/demo/graphify"

const setState = (client: GraphifyClient, next: GraphifyState): void => {
  if ("update" in client.state && typeof client.state.update === "function") {
    ;(client.state as ReturnType<typeof createStore<GraphifyState>>).update(() => next)
  }
}

// The debug panel's group for switching the Graphify right-panel section between
// unconfigured, connecting, connected, and error states.
export const graphifyGroups = (
  client: ReturnType<typeof createDemoGraphify>,
): readonly DemoActionGroup[] => [
  {
    section: "App",
    title: "Graphify",
    actions: [
      {
        label: "Connected",
        hint: "Graphify card shows ● connecté, mini-graph, stats and impact",
        run: () => {
          client.failReindex(false)
          void client.stats()
        },
      },
      {
        label: "Connecting",
        hint: "Graphify card shows ● connexion… and connecting message",
        run: () => {
          setState(client, { status: "connecting" })
        },
      },
      {
        label: "Disconnected",
        hint: "Graphify card shows Graphify non connecté",
        run: () => {
          setState(client, { status: "unconfigured" })
        },
      },
      {
        label: "Error",
        hint: "Graphify card shows ● erreur and the error message",
        run: () => {
          setState(client, {
            status: "error",
            message: "Serveur Graphify injoignable",
          })
        },
      },
      {
        label: "Reindex fails",
        hint: "Connected; the next Réindexer is refused and its error shows in the card",
        run: () => {
          client.failReindex(true)
          void client.stats()
        },
      },
    ],
  },
]
