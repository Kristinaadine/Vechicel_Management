// Small fetch wrapper for client components. Throws ApiClientError carrying the
// server-provided Indonesian message, HTTP status, and optional field name.

export class ApiClientError extends Error {
  status: number;
  field?: string;

  constructor(message: string, status: number, field?: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.field = field;
  }
}

export async function apiRequest<T = unknown>(
  url: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: options.method ?? "GET",
      headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiClientError("Tidak dapat terhubung ke server. Periksa koneksi Anda lalu coba lagi.", 0);
  }

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiClientError(
      typeof data.error === "string" ? data.error : "Permintaan tidak dapat diproses.",
      res.status,
      typeof data.field === "string" ? data.field : undefined,
    );
  }
  return data as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan. Silakan coba lagi.";
}

export function errorField(error: unknown): string | undefined {
  return error instanceof ApiClientError ? error.field : undefined;
}
