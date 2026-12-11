type Point = { readonly x: number; readonly y: number }
export type Rect = {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

type Route = {
  readonly from: Point
  readonly to: Point
  readonly direction: "horizontal" | "vertical"
}

export const wireRoute = (lead: Rect, worker: Rect, headerLine: number): Route => {
  const leadRight = lead.x + lead.width
  const workerRight = worker.x + worker.width
  if (leadRight <= worker.x || workerRight <= lead.x) {
    const right = leadRight <= worker.x
    return {
      from: { x: right ? leadRight : lead.x, y: lead.y + headerLine },
      to: { x: right ? worker.x : workerRight, y: worker.y + headerLine },
      direction: "horizontal",
    }
  }
  const below = worker.y + worker.height / 2 >= lead.y + lead.height / 2
  return {
    from: { x: lead.x + lead.width / 2, y: below ? lead.y + lead.height : lead.y },
    to: { x: worker.x + worker.width / 2, y: below ? worker.y : worker.y + worker.height },
    direction: "vertical",
  }
}

// Each end takes the lift of its own card, in viewport units.
export const wireCurve = ({ from, to, direction }: Route, liftFrom = 0, liftTo = 0): string => {
  const start = from.y + liftFrom
  const end = to.y + liftTo
  if (direction === "vertical") {
    const middle = (start + end) / 2
    return `M ${from.x} ${start} C ${from.x} ${middle}, ${to.x} ${middle}, ${to.x} ${end}`
  }
  const middle = (from.x + to.x) / 2
  return `M ${from.x} ${start} C ${middle} ${start}, ${middle} ${end}, ${to.x} ${end}`
}
