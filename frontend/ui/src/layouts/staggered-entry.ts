import { useLayoutEffect, useRef } from "react"

export const useStaggeredEntry = <ElementType extends HTMLElement>(
  targets: string,
  visit: string | boolean = true,
) => {
  const ref = useRef<ElementType>(null)
  useLayoutEffect(() => {
    const container = ref.current
    if (!visit || !container) return
    // Take the children present on arrival. New data can add children without replaying it.
    const entries = container.querySelectorAll<HTMLElement>(targets)
    entries.forEach((element, index) => {
      element.style.setProperty("--_entry-delay", `${index * 80}ms`)
      element.setAttribute("data-staggered-entry", "")
    })
    return () => {
      entries.forEach((element) => {
        element.removeAttribute("data-staggered-entry")
        element.style.removeProperty("--_entry-delay")
      })
      // Commit the removal before the same children start another visit.
      if (container.isConnected) container.getAnimations?.({ subtree: true })
    }
  }, [targets, visit])
  return ref
}
