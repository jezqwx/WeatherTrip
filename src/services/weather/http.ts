type Failure = "http" | "network" | "timeout" | "cancelled" | "json" | "invalid";

export class RequestError extends Error {
  constructor(readonly kind: Failure, message: string, readonly status?: number) {
    super(message);
    this.name = "RequestError";
  }
}

// Existing forecast callers import this name.
export { RequestError as ForecastError };

// Abort transport before offline.load's 15-second fallback deadline.
export async function requestJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) throw new RequestError("cancelled", "Request cancelled");
  signal?.addEventListener("abort", cancel);
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    cancel();
  }, 14000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new RequestError("http", `HTTP ${response.status}`, response.status);
    }
    const text = await response.text();
    // Buffered responses can finish reading after cancellation.
    if (controller.signal.aborted) throw new Error("Aborted");
    try {
      const body: unknown = JSON.parse(text);
      return body;
    } catch {
      throw new RequestError("json", "Invalid JSON");
    }
  } catch (error) {
    if (error instanceof RequestError) throw error;
    if (timedOut) throw new RequestError("timeout", "Request timed out");
    if (controller.signal.aborted) throw new RequestError("cancelled", "Request cancelled");
    throw new RequestError("network", "Network unavailable");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}
