export interface ApiErrorPayload {
  error: string;
  code?: string | null;
  detail?: string | null;
  constraint?: string | null;
  table?: string | null;
}

export class DbApiError extends Error {
  code?: string | null;
  detail?: string | null;
  constraint?: string | null;
  table?: string | null;

  constructor(payload: ApiErrorPayload) {
    super(payload.error);
    this.name = "DbApiError";
    this.code = payload.code;
    this.detail = payload.detail;
    this.constraint = payload.constraint;
    this.table = payload.table;
  }
}

export async function fetchJson<T>(
  url: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && typeof window !== "undefined") {
    window.dispatchEvent(new Event("auth:unauthorized"));
  }
  if (!res.ok) {
    throw new DbApiError({
      error:
        typeof data?.error === "string"
          ? data.error
          : `Error HTTP ${res.status}`,
      code: data?.code ?? null,
      detail: data?.detail ?? null,
      constraint: data?.constraint ?? null,
      table: data?.table ?? null,
    });
  }
  return data as T;
}

export function formatBs(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "Bs. 0.00";
  return `Bs. ${num.toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatFecha(value: string | null | undefined): string {
  if (!value) return "—";
  const datePart = value.slice(0, 10);
  const parts = datePart.split("-");
  if (parts.length !== 3) return value;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}
