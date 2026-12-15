import { withReturned } from "@novadeck/core/conversation"
import type { TerminalMetadata } from "@novadeck/core/types"
import { render } from "@novadeck/test-kit/render"
import { act } from "react"
import { beforeEach, vi } from "vitest"

import { describe, expect, it } from "../../test"
import { Focus } from "./Focus"

const setInputValue = (input: HTMLInputElement, value: string): void => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
  act(() => {
    setter?.call(input, value)
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
})

type RunningTerminal = Extract<TerminalMetadata, { state: "running" }>

const makeTerminal = (overrides: Partial<RunningTerminal> = {}): TerminalMetadata => ({
  id: "t-1",
  name: "Import SQL KPI_PAG",
  directory: "/repo",
  command: "",
  process: "claude",
  state: "running",
  ...overrides,
})

describe("Focus", () => {
  it("renders four corner brackets, agent attributes, and selectable agent vignettes", async () => {
    const onSelect = vi.fn<(id: string) => void>()
    const terminals = [
      makeTerminal({
        id: "t-1",
        name: "Import SQL KPI_PAG",
        process: "claude",
        agent: { working: false, attention: { kind: "question", count: 1 } },
      }),
      makeTerminal({
        id: "t-2",
        name: "Tests de l'adaptateur",
        process: "codex",
        agent: { working: false, lastTurn: { outcome: "completed", at: 1 } },
      }),
    ]

    const rendered = await render(
      <Focus
        terminals={terminals}
        displayed="t-1"
        onSelect={onSelect}
        render={(terminal) => <div data-terminal={terminal.id}>{terminal.name}</div>}
      />,
    )

    const root = rendered.container
    expect(root.querySelectorAll(".focus-corner")).toHaveLength(4)
    const frame = root.querySelector(".focus-frame")
    expect(frame?.getAttribute("data-agent")).toBe("claude")
    expect(frame?.getAttribute("data-agent-prefix")).toBe("claude")

    const vignettes = root.querySelectorAll<HTMLButtonElement>(".focus-vignette")
    expect(vignettes).toHaveLength(2)
    expect(vignettes[0]?.getAttribute("aria-pressed")).toBe("true")
    expect(vignettes[0]?.textContent).toContain("attend ta réponse")
    expect(vignettes[1]?.getAttribute("aria-pressed")).toBe("false")
    expect(vignettes[1]?.textContent).toContain("terminé")

    vignettes[1]?.click()
    expect(onSelect).toHaveBeenCalledWith("t-2")
  })

  it("shows the configured profile name on a profiled terminal vignette such as ollama-kimi", async () => {
    const rendered = await render(
      <Focus
        terminals={[
          makeTerminal({
            id: "t-kimi",
            name: "Revue du code",
            process: "claude",
            profile: "ollama-kimi",
            agent: { working: true },
          }),
        ]}
        displayed="t-kimi"
        onSelect={() => {}}
        profileName={(id) => (id === "ollama-kimi" ? "Kimi" : undefined)}
        render={(terminal) => <div data-terminal={terminal.id}>{terminal.name}</div>}
      />,
    )
    const vignette = rendered.container.querySelector(".focus-vignette-name")
    expect(vignette?.textContent).toBe("Kimi")
  })

  it("sends the prompt on Enter and clears the input on success", async () => {
    const onSend = vi.fn<(id: string, text: string) => Promise<void>>().mockResolvedValue(undefined)
    const rendered = await render(
      <Focus
        terminals={[makeTerminal({ id: "t-1", process: "claude" })]}
        displayed="t-1"
        onSelect={() => {}}
        onSend={onSend}
        render={(terminal) => <div data-terminal={terminal.id}>{terminal.name}</div>}
      />,
    )

    const input = rendered.container.querySelector<HTMLInputElement>(".focus-prompt-input")
    expect(input).not.toBeNull()
    expect(input?.placeholder).toBe("Écris une consigne…")

    setInputValue(input!, "Corrige les tests")
    const form = rendered.container.querySelector<HTMLFormElement>(".focus-prompt")
    await act(async () => {
      form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })
    expect(onSend).toHaveBeenCalledWith("t-1", "Corrige les tests")
    expect(input?.value).toBe("")
  })

  it("keeps the text in the input when sending fails", async () => {
    const onSend = vi
      .fn<(id: string, text: string) => Promise<void>>()
      .mockRejectedValue(new Error("boom"))
    const rendered = await render(
      <Focus
        terminals={[makeTerminal({ id: "t-1", process: "claude" })]}
        displayed="t-1"
        onSelect={() => {}}
        onSend={onSend}
        render={(terminal) => <div data-terminal={terminal.id}>{terminal.name}</div>}
      />,
    )

    const input = rendered.container.querySelector<HTMLInputElement>(".focus-prompt-input")
    expect(input).not.toBeNull()

    setInputValue(input!, "Relance le build")
    const form = rendered.container.querySelector<HTMLFormElement>(".focus-prompt")
    await act(async () => {
      form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })
    expect(onSend).toHaveBeenCalledWith("t-1", "Relance le build")
    expect(input?.value).toBe("Relance le build")
  })

  it("does not render the prompt bar for a plain shell without an agent", async () => {
    const onSend = vi.fn<(id: string, text: string) => Promise<void>>().mockResolvedValue(undefined)
    const rendered = await render(
      <Focus
        terminals={[makeTerminal({ id: "t-shell", name: "PowerShell", process: "pwsh" })]}
        displayed="t-shell"
        onSelect={() => {}}
        onSend={onSend}
        render={(terminal) => <div data-terminal={terminal.id}>{terminal.name}</div>}
      />,
    )

    expect(rendered.container.querySelector(".focus-prompt")).toBeNull()
  })

  const view = (props: Partial<React.ComponentProps<typeof Focus>>): React.JSX.Element => (
    <Focus
      terminals={[makeTerminal()]}
      displayed="t-1"
      onSelect={() => {}}
      render={(terminal) => <div>{terminal.name}</div>}
      {...props}
    />
  )
  const submit = async (container: HTMLElement): Promise<void> => {
    await act(async () => {
      container
        .querySelector(".focus-prompt")
        ?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    })
  }
  const inputOf = (container: HTMLElement): HTMLInputElement =>
    container.querySelector<HTMLInputElement>(".focus-prompt-input")!

  it("gives back the words a message took out of the agent's box", async () => {
    const sent = await render(
      view({ onSend: async () => ({ tracked: true, returned: "brouillon" }) }),
    )
    setInputValue(inputOf(sent.container), "Corrige")
    await submit(sent.container)
    expect(inputOf(sent.container).value).toBe("brouillon")

    const failed = await render(
      view({ onSend: () => Promise.reject(withReturned(new Error("Occupé"), "brouillon")) }),
    )
    setInputValue(inputOf(failed.container), "Corrige")
    await submit(failed.container)
    expect(inputOf(failed.container).value).toBe("brouillon Corrige")
    expect(failed.container.querySelector('[role="alert"]')?.textContent).toBe("Occupé")
  })

  it("keeps a draft to its own session, as terminal ids repeat between sessions", async () => {
    const onSend = async (): Promise<void> => {}
    const rendered = await render(view({ onSend, session: "p/one" }))
    setInputValue(inputOf(rendered.container), "Pour la première")
    await rendered.rerender(view({ onSend, session: "p/two" }))
    expect(inputOf(rendered.container).value).toBe("")
    await rendered.rerender(view({ onSend, session: "p/one" }))
    expect(inputOf(rendered.container).value).toBe("Pour la première")
  })

  it("takes no prompt for an agent asleep", async () => {
    const asleep: TerminalMetadata = {
      id: "t-1",
      name: "Import",
      directory: "/repo",
      command: "",
      process: "claude",
      state: "sleeping",
      agent: "claude",
    }
    const rendered = await render(view({ terminals: [asleep], onSend: async () => {} }))
    expect(rendered.container.querySelector(".focus-prompt")).toBeNull()
  })
})
