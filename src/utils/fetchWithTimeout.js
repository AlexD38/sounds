/** fetch() with an AbortController-based timeout (default 8 s). */
export async function fetchWithTimeout(resource, { timeout = 8000, ...init } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(resource, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
