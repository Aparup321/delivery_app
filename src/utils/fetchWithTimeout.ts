/**
 * Fetch with a deadline that also honours the caller's abort signal. Map and
 * geocoding providers are external services; without a deadline a stalled
 * request can leave the UI in a loading state indefinitely.
 */
export async function fetchWithTimeout(
  input: string,
  init: RequestInit = {},
  timeoutMs = 8000,
): Promise<Response> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs)
  const external = init.signal

  const abort = () => controller.abort()

  if (external) {
    if (external.aborted) {
      controller.abort()
    } else {
      external.addEventListener('abort', abort)
    }
  }

  try {
    return await fetch(input, { ...init, signal: controller.signal })
  } finally {
    window.clearTimeout(timeout)
    external?.removeEventListener('abort', abort)
  }
}
