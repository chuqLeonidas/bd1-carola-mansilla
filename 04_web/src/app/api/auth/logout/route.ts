import { NextRequest, NextResponse } from "next/server";
import { getSessionCookieOptions, verifySameOrigin } from "@/lib/auth";

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Solicitud rechazada por origen inválido." },
      { status: 403 }
    );
  }

  const response = NextResponse.redirect(new URL("/login", request.url), {
    status: 303,
  });
  response.cookies.set({
    ...getSessionCookieOptions(0),
    value: "",
    expires: new Date(0),
  });
  return response;
}
