import { NextResponse } from "next/server";

interface PgErrorShape {
  message?: string;
  code?: string;
  detail?: string;
  constraint?: string;
  table?: string;
  column?: string;
}

export function pgErrorResponse(err: unknown, fallbackStatus = 500) {
  const pgErr = (err ?? {}) as PgErrorShape;
  const message =
    err instanceof Error
      ? err.message
      : typeof pgErr.message === "string"
        ? pgErr.message
        : "Error inesperado en la base de datos";

  const code = typeof pgErr.code === "string" ? pgErr.code : undefined;

  let status = fallbackStatus;
  if (code) {
    if (code === "23503" || code === "23505") {
      status = 409;
    } else if (
      code.startsWith("22") ||
      code.startsWith("23") ||
      code === "P0001"
    ) {
      status = 400;
    }
  }

  return NextResponse.json(
    {
      error: message,
      code: code ?? null,
      detail: pgErr.detail ?? null,
      constraint: pgErr.constraint ?? null,
      table: pgErr.table ?? null,
    },
    { status }
  );
}
