// Browser-side calls to /api/*.
import { useSessionStore } from "@/store/use-session-store";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

// Reads throw, so React Query can show its error state.
export async function get<T>(url: string): Promise<T> {
  const response = await fetch(url).catch(() => {
    throw new ApiError("Could not reach the server. Check your connection and try again.", 0);
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(json.error ?? "The server could not answer.", response.status);
  return json.data as T;
}

// The demo persona, so the audit log names who did it. The server checks it.
function headers(body: unknown): HeadersInit {
  const persona = useSessionStore.getState().persona?.id;
  return {
    ...(body !== undefined && { "Content-Type": "application/json" }),
    ...(persona && { "x-demo-persona": persona }),
  };
}

// Writes never throw: failures come back as a result.
export type ApiResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string; details: Record<string, string[]> };

export async function send<T = unknown>(
  method: "POST" | "PATCH" | "DELETE",
  url: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, {
      method,
      headers: headers(body),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await response.json();
    if (response.ok) return { ok: true, data: json.data as T };
    return { ok: false, status: response.status, error: json.error, details: json.details ?? {} };
  } catch {
    return {
      ok: false,
      status: 0,
      error: "Could not reach the server. Check your connection and try again.",
      details: {},
    };
  }
}
