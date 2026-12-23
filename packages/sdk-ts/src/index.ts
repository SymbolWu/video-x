import createClient from "openapi-fetch";
import type { paths, components } from "./generated.js";
export type Schemas = components["schemas"];
export const api = createClient<paths>({
  baseUrl: "",
  credentials: "same-origin",
});
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function unwrap<T>(
  result: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  const r = await result;
  if (r.error || !r.response.ok) {
    const err = r.error as { message?: unknown; code?: unknown } | undefined;
    throw new ApiError(
      typeof err?.message === "string" ? err.message : "请求失败，请稍后重试",
      typeof err?.code === "string" ? err.code : undefined,
    );
  }
  if (r.data === undefined) throw new Error("服务没有返回资料");
  return r.data;
}

// A LAN origin served over HTTP may expose getRandomValues but not randomUUID.
export function newClientId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}
