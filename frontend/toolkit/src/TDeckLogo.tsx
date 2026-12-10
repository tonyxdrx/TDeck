import type { CSSProperties } from "react"

import { cn } from "./class-name"

export const brandName = "TDeck"

export const TDeckMark = ({
  size = 28,
  className,
}: {
  readonly size?: number
  readonly className?: string | undefined
}): React.JSX.Element => (
  <span
    aria-hidden="true"
    className={cn("tdeck-logo-mark flex-none", className)}
    style={
      size === 28 ? undefined : ({ "--_size": `${size}px`, "--_scale": size / 28 } as CSSProperties)
    }
  >
    T
  </span>
)

export const TDeckWord = ({
  className,
}: {
  readonly className?: string | undefined
}): React.JSX.Element => <span className={cn("tdeck-logo-word", className)}>{brandName}</span>

export const TDeckLogo = (): React.JSX.Element => (
  <span className="tdeck-logo" aria-hidden="true">
    <TDeckMark />
    <TDeckWord />
  </span>
)
