import { NextResponse, connection } from "next/server";
import { query } from "@/lib/db";
import { pgErrorResponse } from "@/lib/pg-error";
import { requireAdminSession } from "@/lib/auth";

export async function GET() {
  await connection();
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;
  try {
    const [paisesRes, ciudadesRes, zonasRes] = await Promise.all([
      query("SELECT id_pais, nombre FROM pais ORDER BY id_pais ASC"),
      query("SELECT id_ciudad, id_pais, nombre FROM ciudad ORDER BY id_ciudad ASC"),
      query(
        "SELECT id_zona, id_ciudad, nombre FROM zona ORDER BY CASE WHEN nombre = 'Sin Zona' THEN 0 ELSE 1 END, nombre ASC"
      ),
    ]);

    return NextResponse.json({
      paises: paisesRes.rows,
      ciudades: ciudadesRes.rows,
      zonas: zonasRes.rows,
    });
  } catch (err) {
    return pgErrorResponse(err);
  }
}
