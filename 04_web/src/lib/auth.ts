import { createHash, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  SESSION_DURATION_SECONDS,
  verifySessionToken,
} from "@/lib/jwt";
export { verifySameOrigin } from "@/lib/csrf";

const DUMMY_SALT = "00112233445566778899aabbccddeeff";
const DUMMY_HASH =
  "00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000";

function safeCompareStrings(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

export function verifyAdminCredentials(
  identifier: string,
  password: string
): { valid: boolean; user: string } {
  const configuredUser = (
    process.env.ADMIN_EMAIL?.trim() ||
    process.env.ADMIN_USER?.trim() ||
    ""
  ).toLowerCase();
  const storedHash = (process.env.ADMIN_PASSWORD_HASH ?? "").trim();

  if (!configuredUser || !storedHash) {
    throw new Error(
      "Credenciales de administrador no configuradas en variables de entorno."
    );
  }

  const normalizedInputUser = identifier.trim().toLowerCase();
  const userMatches = safeCompareStrings(normalizedInputUser, configuredUser);

  const separator = storedHash.includes(":") ? ":" : "$";
  const parts = storedHash.split(separator);
  const isValidFormat =
    parts.length === 3 &&
    parts[0] === "scrypt" &&
    parts[1].length > 0 &&
    /^[0-9a-f]+$/i.test(parts[2]);

  const salt = isValidFormat ? parts[1] : DUMMY_SALT;
  const expectedHex = isValidFormat ? parts[2] : DUMMY_HASH;

  const expectedBuf = Buffer.from(expectedHex, "hex");
  const derivedBuf = scryptSync(password, salt, expectedBuf.length);

  const passwordMatches =
    isValidFormat &&
    derivedBuf.length === expectedBuf.length &&
    timingSafeEqual(derivedBuf, expectedBuf);

  return {
    valid: userMatches && passwordMatches,
    user: configuredUser,
  };
}

export async function requireAdminSession(): Promise<
  | { ok: true; user: string }
  | { ok: false; response: NextResponse }
> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "No autorizado" }, { status: 401 }),
    };
  }

  return { ok: true, user: session.sub };
}

export function getSessionCookieOptions(maxAge = SESSION_DURATION_SECONDS) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge,
  };
}
