import { NextRequest, NextResponse, connection } from "next/server";
import { query } from "@/lib/db";
import { pgErrorResponse } from "@/lib/pg-error";
import { requireAdminSession } from "@/lib/auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await connection();
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await context.params;
    const idCliente = Number(id);

    if (!Number.isInteger(idCliente) || idCliente <= 0) {
      return NextResponse.json(
        { error: "Identificador de cliente inválido." },
        { status: 400 }
      );
    }

    const clienteRes = await query<{
      id_cliente: number;
      nombre: string;
      apellido: string;
      fecha_nacimiento: string | null;
      telefono: string;
      correo: string | null;
      profesion: string | null;
      direccion: string | null;
      id_pais: number;
      id_ciudad: number;
      id_zona: number;
      pais: string;
      ciudad: string;
      zona: string;
    }>(
      `
        SELECT
          c.id_cliente,
          c.nombre,
          c.apellido,
          c.fecha_nacimiento::text AS fecha_nacimiento,
          c.telefono,
          c.correo,
          c.profesion,
          c.direccion,
          p.id_pais,
          ci.id_ciudad,
          z.id_zona,
          p.nombre AS pais,
          ci.nombre AS ciudad,
          z.nombre AS zona
        FROM cliente AS c
        INNER JOIN zona AS z ON c.id_zona = z.id_zona
        INNER JOIN ciudad AS ci ON z.id_ciudad = ci.id_ciudad
        INNER JOIN pais AS p ON ci.id_pais = p.id_pais
        WHERE c.id_cliente = $1
      `,
      [idCliente]
    );

    if (clienteRes.rowCount === 0) {
      return NextResponse.json(
        { error: `No se encontró el cliente con id_cliente = ${idCliente}.` },
        { status: 404 }
      );
    }

    const [
      totalRes,
      sesionesRes,
      motivosRes,
      floresSesionRes,
      ventasRes,
      itemsRes,
      frascosRes,
    ] = await Promise.all([
      query<{ total_gastado: string }>(
        `
          SELECT COALESCE(SUM(p.monto), 0.00) AS total_gastado
          FROM pago AS p
          LEFT JOIN sesion AS s ON p.id_sesion = s.id_sesion
          LEFT JOIN venta AS v ON p.id_venta = v.id_venta
          WHERE COALESCE(s.id_cliente, v.id_cliente) = $1
        `,
        [idCliente]
      ),
      query<{
        id_sesion: number;
        fecha: string;
        numero_visita: number;
        estado: string;
        coste: string;
        modalidad: string;
        observaciones: string | null;
        pagado_bs: string;
      }>(
        `
          SELECT
            s.id_sesion,
            s.fecha::text AS fecha,
            s.numero_visita,
            s.estado,
            s.coste,
            s.modalidad,
            s.observaciones,
            COALESCE(SUM(p.monto), 0.00) AS pagado_bs
          FROM sesion AS s
          LEFT JOIN pago AS p ON p.id_sesion = s.id_sesion
          WHERE s.id_cliente = $1
          GROUP BY s.id_sesion, s.fecha, s.numero_visita, s.estado, s.coste, s.modalidad, s.observaciones
          ORDER BY s.numero_visita ASC, s.fecha ASC
        `,
        [idCliente]
      ),
      query<{ id_sesion: number; nombre: string }>(
        `
          SELECT dm.id_sesion, m.nombre
          FROM detalle_motivo AS dm
          INNER JOIN motivo AS m ON m.id_motivo = dm.id_motivo
          INNER JOIN sesion AS s ON s.id_sesion = dm.id_sesion
          WHERE s.id_cliente = $1
          ORDER BY m.nombre ASC
        `,
        [idCliente]
      ),
      query<{ id_sesion: number; nombre: string }>(
        `
          SELECT df.id_sesion, fb.nombre
          FROM detalle_flor AS df
          INNER JOIN flor_bach AS fb ON fb.id_flor = df.id_flor
          INNER JOIN sesion AS s ON s.id_sesion = df.id_sesion
          WHERE s.id_cliente = $1
          ORDER BY fb.nombre ASC
        `,
        [idCliente]
      ),
      query<{
        id_venta: number;
        fecha: string;
        total: string;
        id_sesion: number | null;
        sesion_numero_visita: number | null;
        metodo_pago: string | null;
      }>(
        `
          SELECT
            v.id_venta,
            v.fecha::text AS fecha,
            v.total,
            v.id_sesion,
            s.numero_visita AS sesion_numero_visita,
            p.metodo AS metodo_pago
          FROM venta AS v
          LEFT JOIN sesion AS s ON s.id_sesion = v.id_sesion
          LEFT JOIN pago AS p ON p.id_venta = v.id_venta
          WHERE v.id_cliente = $1
          ORDER BY v.fecha DESC, v.id_venta DESC
        `,
        [idCliente]
      ),
      query<{
        id_detalle_venta: number;
        id_venta: number;
        producto: string;
        cantidad: number;
        precio_unitario: string;
      }>(
        `
          SELECT
            dv.id_detalle_venta,
            dv.id_venta,
            pr.nombre AS producto,
            dv.cantidad,
            dv.precio_unitario
          FROM detalle_venta AS dv
          INNER JOIN venta AS v ON v.id_venta = dv.id_venta
          INNER JOIN producto AS pr ON pr.id_producto = dv.id_producto
          WHERE v.id_cliente = $1
          ORDER BY dv.id_detalle_venta ASC
        `,
        [idCliente]
      ),
      query<{ id_detalle_venta: number; nombre: string }>(
        `
          SELECT dfr.id_detalle_venta, fb.nombre
          FROM detalle_frasco AS dfr
          INNER JOIN flor_bach AS fb ON fb.id_flor = dfr.id_flor
          INNER JOIN detalle_venta AS dv ON dv.id_detalle_venta = dfr.id_detalle_venta
          INNER JOIN venta AS v ON v.id_venta = dv.id_venta
          WHERE v.id_cliente = $1
          ORDER BY fb.nombre ASC
        `,
        [idCliente]
      ),
    ]);

    const motivosPorSesion = new Map<number, string[]>();
    for (const row of motivosRes.rows) {
      const list = motivosPorSesion.get(row.id_sesion) ?? [];
      list.push(row.nombre);
      motivosPorSesion.set(row.id_sesion, list);
    }

    const floresPorSesion = new Map<number, string[]>();
    for (const row of floresSesionRes.rows) {
      const list = floresPorSesion.get(row.id_sesion) ?? [];
      list.push(row.nombre);
      floresPorSesion.set(row.id_sesion, list);
    }

    const floresPorDetalle = new Map<number, string[]>();
    for (const row of frascosRes.rows) {
      const list = floresPorDetalle.get(row.id_detalle_venta) ?? [];
      list.push(row.nombre);
      floresPorDetalle.set(row.id_detalle_venta, list);
    }

    const itemsPorVenta = new Map<
      number,
      {
        id_detalle_venta: number;
        producto: string;
        cantidad: number;
        precio_unitario: string;
        flores: string[];
      }[]
    >();
    for (const item of itemsRes.rows) {
      const list = itemsPorVenta.get(item.id_venta) ?? [];
      list.push({
        id_detalle_venta: item.id_detalle_venta,
        producto: item.producto,
        cantidad: item.cantidad,
        precio_unitario: item.precio_unitario,
        flores: floresPorDetalle.get(item.id_detalle_venta) ?? [],
      });
      itemsPorVenta.set(item.id_venta, list);
    }

    const ventasCompletas = ventasRes.rows.map((v) => ({
      ...v,
      items: itemsPorVenta.get(v.id_venta) ?? [],
    }));

    const ventasPorSesion = new Map<number, typeof ventasCompletas>();
    for (const v of ventasCompletas) {
      if (v.id_sesion !== null) {
        const list = ventasPorSesion.get(v.id_sesion) ?? [];
        list.push(v);
        ventasPorSesion.set(v.id_sesion, list);
      }
    }

    return NextResponse.json({
      cliente: clienteRes.rows[0],
      totalGastado: totalRes.rows[0]?.total_gastado ?? "0.00",
      sesiones: sesionesRes.rows.map((s) => ({
        ...s,
        motivos: motivosPorSesion.get(s.id_sesion) ?? [],
        flores: floresPorSesion.get(s.id_sesion) ?? [],
        ventas: ventasPorSesion.get(s.id_sesion) ?? [],
      })),
      ventas: ventasCompletas,
    });
  } catch (err) {
    return pgErrorResponse(err);
  }
}
