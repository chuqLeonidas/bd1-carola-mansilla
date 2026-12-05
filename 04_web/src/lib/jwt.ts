import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "carola_session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 8; // 8 horas

const JWT_ISSUER = "consultorio-carola-mansilla";

function getJwtSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "AUTH_SECRET no está configurado o es demasiado corto (mínimo 16 caracteres)."
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(subject: string): Promise<string> {
  const key = getJwtSecretKey();
  return new SignJWT({ role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(subject)
    .setIssuer(JWT_ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(key);
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<{ sub: string } | null> {
  if (!token || typeof token !== "string" || token.length > 2048) {
    return null;
  }

  try {
    const key = getJwtSecretKey();
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
    });
    if (typeof payload.sub !== "string" || payload.sub.length === 0) {
      return null;
    }
    if (payload.role !== "admin") {
      return null;
    }
    return { sub: payload.sub };
  } catch {
    return null;
  }
}
