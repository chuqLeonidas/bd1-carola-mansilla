import { NextResponse, connection } from "next/server";
import { query } from "@/lib/db";
import { pgErrorResponse } from "@/lib/pg-error";
import { requireAdminSession } from "@/lib/auth";

export async function GET() {
  await connection();
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;
  try {
    const [productosRes, floresRes, motivosRes, clientesRes, sesionesRes] =
      await Promise.all([
        query(
          "SELECT id_producto, nombre, descripcion, precio FROM producto ORDER BY id_producto ASC"
        ),
        query(
          "SELECT id_flor, nombre, descripcion FROM flor_bach ORDER BY nombre ASC"
        ),
        query("SELECT id_motivo, nombre FROM motivo ORDER BY nombre ASC"),
        query(`
          SELECT
            c.id_cliente,
            c.nombre,
            c.apellido,
            c.telefono,
            (
              SELECT COALESCE(MAX(s.numero_visita), 0) + 1
              FROM sesion AS s
              WHERE s.id_cliente = c.id_cliente
            )::integer AS proxima_visita
          FROM cliente AS c
          ORDER BY c.nombre ASC, c.apellido ASC
        `),
        query(`
          SELECT
            id_sesion,
            id_cliente,
            fecha::date::text AS fecha,
            numero_visita,
            estado,
            modalidad
          FROM sesion
          WHERE estado IN ('Reservada', 'Completada', 'Reprogramada')
          ORDER BY fecha DESC, id_sesion DESC
        `),
      ]);

    return NextResponse.json({
      productos: productosRes.rows,
      flores: floresRes.rows,
      motivos: motivosRes.rows,
      clientes: clientesRes.rows,
      sesiones: sesionesRes.rows,
    });
  } catch (err) {
    return pgErrorResponse(err);
  }
}
