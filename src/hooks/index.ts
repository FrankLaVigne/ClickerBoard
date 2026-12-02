import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

/** useState persisted to localStorage (JSON). */
export function usePersistent<T>(key: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw != null) return JSON.parse(raw) as T
    } catch {
      /* ignore corrupt storage */
    }
    return typeof initial === 'function' ? (initial as () => T)() : initial
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* quota / private mode */
    }
  }, [key, value])
  return [value, setValue] as const
}

/** Run `fn` every `ms` while `ms` is not null; always calls the latest fn. */
export function useInterval(fn: () => void, ms: number | null) {
  const saved = useRef(fn)
  useEffect(() => {
    saved.current = fn
  })
  useEffect(() => {
    if (ms == null) return
    const id = window.setInterval(() => saved.current(), ms)
    return () => window.clearInterval(id)
  }, [ms])
}

/** Observe an element's content-box size. */
export function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      setSize((s) => (Math.abs(s.w - width) < 0.5 && Math.abs(s.h - height) < 0.5 ? s : { w: width, h: height }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return size
}

/** Fire `fn` at the top of every minute (for clocks). */
export function useMinuteTick(fn: () => void, enabled: boolean) {
  const saved = useRef(fn)
  useEffect(() => {
    saved.current = fn
  })
  useEffect(() => {
    if (!enabled) return
    let id: number
    const schedule = () => {
      const now = new Date()
      const ms = 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50
      id = window.setTimeout(() => {
        saved.current()
        schedule()
      }, ms)
    }
    schedule()
    return () => window.clearTimeout(id)
  }, [enabled])
}
