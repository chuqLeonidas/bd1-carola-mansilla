import { NextResponse, connection } from "next/server";
import { query } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth";

export async function GET() {
  await connection();
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  try {
    await query("SELECT 1");
    return NextResponse.json({ connected: true });
  } catch (err) {
    return NextResponse.json(
      {
        connected: false,
        error: err instanceof Error ? err.message : "Sin conexión",
      },
      { status: 503 }
    );
  }
}
