import { NextResponse, connection } from "next/server";
import { query } from "@/lib/db";

export async function GET() {
  await connection();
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
