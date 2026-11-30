import { useLayoutEffect, useState } from 'react'

export function useKeyboardInset(enabled: boolean): number | null {
  const [inset, setInset] = useState<number | null>(null)
  useLayoutEffect(() => {
    const viewport = window.visualViewport
    if (!enabled || !viewport) return
    const update = () => {
      const shrink = window.innerHeight - viewport.height
      setInset(
        viewport.scale === 1 && shrink > 150 ? Math.max(0, shrink - viewport.offsetTop) : null,
      )
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    window.addEventListener('resize', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [enabled])
  return enabled ? inset : null
}
