import { NextRequest, NextResponse } from "next/server";
import {
  getSessionCookieOptions,
  verifyAdminCredentials,
  verifySameOrigin,
} from "@/lib/auth";
import { signSessionToken } from "@/lib/jwt";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  getClientIp,
  recordFailedLoginAttempt,
} from "@/lib/rate-limit";

const MAX_IDENTIFIER_LEN = 120;
const MAX_PASSWORD_LEN = 200;

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Solicitud rechazada por origen inválido." },
      { status: 403 }
    );
  }

  const ip = getClientIp(request);
  const rate = checkLoginRateLimit(ip);
  if (!rate.allowed) {
    const mins = Math.max(1, Math.ceil(rate.retryAfterSeconds / 60));
    return NextResponse.json(
      {
        error: `Demasiados intentos fallidos. Intenta nuevamente en ${mins} minuto(s).`,
        retryAfterSeconds: rate.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Credenciales inválidas." },
      { status: 400 }
    );
  }

  const rawBody = (body ?? {}) as Record<string, unknown>;
  const rawIdentifier = rawBody.email ?? rawBody.usuario ?? "";
  const rawPassword = rawBody.password ?? "";

  if (
    typeof rawIdentifier !== "string" ||
    typeof rawPassword !== "string" ||
    rawIdentifier.trim().length === 0 ||
    rawIdentifier.trim().length > MAX_IDENTIFIER_LEN ||
    rawPassword.length === 0 ||
    rawPassword.length > MAX_PASSWORD_LEN
  ) {
    return NextResponse.json(
      { error: "Credenciales inválidas." },
      { status: 400 }
    );
  }

  try {
    const { valid, user } = verifyAdminCredentials(rawIdentifier, rawPassword);
    if (!valid) {
      const failState = recordFailedLoginAttempt(ip);
      if (failState.blocked) {
        const mins = Math.max(1, Math.ceil(failState.retryAfterSeconds / 60));
        return NextResponse.json(
          {
            error: `Demasiados intentos fallidos. Intenta nuevamente en ${mins} minuto(s).`,
            retryAfterSeconds: failState.retryAfterSeconds,
          },
          {
            status: 429,
            headers: { "Retry-After": String(failState.retryAfterSeconds) },
          }
        );
      }

      return NextResponse.json(
        { error: "Credenciales inválidas." },
        { status: 401 }
      );
    }

    clearLoginRateLimit(ip);
    const token = await signSessionToken(user);
    const response = NextResponse.json({ ok: true, user });
    response.cookies.set({
      ...getSessionCookieOptions(),
      value: token,
    });
    return response;
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error interno de autenticación.",
      },
      { status: 500 }
    );
  }
}
