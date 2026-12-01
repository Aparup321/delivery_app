import { useEffect, useState } from 'react'

/**
 * A coarse clock for age/staleness labels. It re-renders on an interval only so
 * screens can say “last updated 4 min ago” without a timer per timestamp.
 */
export function useNow(intervalMs = 15_000): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])

  return now
}
