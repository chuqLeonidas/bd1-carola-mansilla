import { NextRequest, NextResponse, connection } from "next/server";
import { query } from "@/lib/db";
import { pgErrorResponse } from "@/lib/pg-error";
import { requireAdminSession, verifySameOrigin } from "@/lib/auth";

function emptyToNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;
  try {
    const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";

    const sql = `
      SELECT
        c.id_cliente,
        c.nombre,
        c.apellido,
        c.fecha_nacimiento::text AS fecha_nacimiento,
        c.telefono,
        c.correo,
        c.profesion,
        c.direccion,
        z.id_zona,
        z.nombre AS zona,
        ci.id_ciudad,
        ci.nombre AS ciudad,
        p.id_pais,
        p.nombre AS pais,
        (
          SELECT COALESCE(MAX(s.numero_visita), 0) + 1
          FROM sesion AS s
          WHERE s.id_cliente = c.id_cliente
        )::integer AS proxima_visita
      FROM cliente AS c
      INNER JOIN zona AS z ON c.id_zona = z.id_zona
      INNER JOIN ciudad AS ci ON z.id_ciudad = ci.id_ciudad
      INNER JOIN pais AS p ON p.id_pais = ci.id_pais
      WHERE (
        $1 = ''
        OR CONCAT_WS(' ', c.nombre, c.apellido) ILIKE '%' || $1 || '%'
        OR c.telefono ILIKE '%' || $1 || '%'
      )
      ORDER BY c.id_cliente DESC
    `;

    const result = await query(sql, [q]);
    return NextResponse.json({ clientes: result.rows });
  } catch (err) {
    return pgErrorResponse(err);
  }
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Solicitud rechazada por origen inválido." },
      { status: 403 }
    );
  }
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;
  try {
    const body = await request.json();
    const nombre = emptyToNull(body.nombre);
    const apellido = emptyToNull(body.apellido);
    const fechaNacimiento = emptyToNull(body.fecha_nacimiento);
    const telefono = emptyToNull(body.telefono);
    const correo = emptyToNull(body.correo);
    const profesion = emptyToNull(body.profesion);
    const direccion = emptyToNull(body.direccion);
    const idZona =
      body.id_zona === null || body.id_zona === undefined || body.id_zona === ""
        ? null
        : Number(body.id_zona);

    const result = await query(
      `
        INSERT INTO cliente (
          nombre,
          apellido,
          fecha_nacimiento,
          telefono,
          correo,
          profesion,
          direccion,
          id_zona
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING id_cliente, nombre, apellido, fecha_nacimiento::text, telefono, correo, profesion, direccion, id_zona
      `,
      [
        nombre,
        apellido,
        fechaNacimiento,
        telefono,
        correo,
        profesion,
        direccion,
        idZona,
      ]
    );

    return NextResponse.json({ cliente: result.rows[0] }, { status: 201 });
  } catch (err) {
    return pgErrorResponse(err);
  }
}
