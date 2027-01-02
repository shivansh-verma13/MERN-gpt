let csrf = "";
export function setCsrf(value: string) {
  csrf = value;
}
// What an error reply can say besides its message. Only `/code-rounds` sends it.
export type ErrorDetails = {
  code?: string;
  fields?: { path: string; message: string }[];
  limit?: "account" | "site" | "writer";
  resetsAt?: string;
};
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details: ErrorDetails = {},
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const result = await fetch("/api" + path, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": csrf,
      ...options.headers,
    },
  });
  const body = await result.json();
  if (!result.ok) {
    const { error, ...details } = body;
    throw new ApiError(result.status, error ?? "Request failed.", details);
  }
  return body as T;
}
export const post = <T>(path: string, body: unknown, signal?: AbortSignal) =>
  api<T>(path, { method: "POST", body: JSON.stringify(body), signal });
