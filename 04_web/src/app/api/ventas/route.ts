import { NextRequest, NextResponse, connection } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { pgErrorResponse } from "@/lib/pg-error";
import { requireAdminSession, verifySameOrigin } from "@/lib/auth";

interface VentaItemPayload {
  id_producto: number | null;
  cantidad: number;
  precio_unitario: number | null;
  flores: number[];
}

export async function GET() {
  await connection();
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;
  try {
    const result = await query(
      `
        SELECT
          id_venta,
          fecha_venta::text AS fecha_venta,
          cliente,
          nro_frasco,
          producto,
          flor_bach
        FROM v_formulas_frascos
        ORDER BY id_venta DESC, nro_frasco DESC
      `
    );
    return NextResponse.json({ formulas: result.rows });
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
    const idCliente =
      body.id_cliente === null || body.id_cliente === undefined || body.id_cliente === ""
        ? null
        : Number(body.id_cliente);
    const idSesion =
      body.id_sesion === null || body.id_sesion === undefined || body.id_sesion === ""
        ? null
        : Number(body.id_sesion);
    const metodo =
      typeof body.metodo === "string" && body.metodo.trim()
        ? body.metodo.trim()
        : null;

    const rawItems = Array.isArray(body.items) && body.items.length > 0
      ? body.items
      : [
          {
            id_producto: body.id_producto,
            cantidad: body.cantidad,
            precio_unitario: body.precio_unitario,
            flores: body.flores,
          },
        ];

    const items: VentaItemPayload[] = rawItems.map(
      (item: {
        id_producto?: unknown;
        cantidad?: unknown;
        precio_unitario?: unknown;
        flores?: unknown;
      }) => ({
        id_producto:
          item.id_producto === null ||
          item.id_producto === undefined ||
          item.id_producto === ""
            ? null
            : Number(item.id_producto),
        cantidad:
          item.cantidad === null ||
          item.cantidad === undefined ||
          item.cantidad === ""
            ? 1
            : Number(item.cantidad),
        precio_unitario:
          item.precio_unitario === null ||
          item.precio_unitario === undefined ||
          item.precio_unitario === ""
            ? null
            : Number(item.precio_unitario),
        flores: Array.isArray(item.flores)
          ? item.flores
              .map((f: unknown) => Number(f))
              .filter((n: number) => Number.isInteger(n))
          : [],
      })
    );

    const created = await withTransaction(async (client) => {
      if (idSesion !== null && idCliente !== null) {
        const sesionCheck = await client.query<{ id_cliente: number }>(
          "SELECT id_cliente FROM sesion WHERE id_sesion = $1",
          [idSesion]
        );
        if (sesionCheck.rowCount === 0) {
          throw new Error(`No existe la sesión #${idSesion}.`);
        }
        if (sesionCheck.rows[0].id_cliente !== idCliente) {
          throw new Error(
            "La sesión asociada no pertenece al cliente seleccionado."
          );
        }
      }

      const hasValidPrices = items.every(
        (it) =>
          it.precio_unitario !== null &&
          Number.isFinite(it.precio_unitario) &&
          Number.isFinite(it.cantidad)
      );

      const total = hasValidPrices
        ? Number(
            items
              .reduce(
                (acc, it) => acc + it.cantidad * (it.precio_unitario ?? 0),
                0
              )
              .toFixed(2)
          )
        : null;

      const ventaRes = await client.query<{ id_venta: number; total: string }>(
        `
          INSERT INTO venta (fecha, total, id_cliente, id_sesion)
          VALUES (CURRENT_TIMESTAMP, $1, $2, $3)
          RETURNING id_venta, total
        `,
        [total, idCliente, idSesion]
      );
      const venta = ventaRes.rows[0];

      const detalleIds: number[] = [];

      for (const item of items) {
        let productoNombre = "";
        if (item.id_producto !== null && Number.isInteger(item.id_producto)) {
          const prodRes = await client.query<{ nombre: string }>(
            "SELECT nombre FROM producto WHERE id_producto = $1",
            [item.id_producto]
          );
          productoNombre = prodRes.rows[0]?.nombre ?? "";
        }

        const detalleRes = await client.query<{ id_detalle_venta: number }>(
          `
            INSERT INTO detalle_venta (id_venta, id_producto, cantidad, precio_unitario)
            VALUES ($1, $2, $3, $4)
            RETURNING id_detalle_venta
          `,
          [
            venta.id_venta,
            item.id_producto,
            item.cantidad,
            item.precio_unitario,
          ]
        );
        const detalle = detalleRes.rows[0];
        detalleIds.push(detalle.id_detalle_venta);

        // RN-09: Solo los frascos personalizados registran su formula en detalle_frasco
        if (
          productoNombre === "Frasco Personalizado 30ml" &&
          item.flores.length > 0
        ) {
          for (const idFlor of item.flores) {
            await client.query(
              "INSERT INTO detalle_frasco (id_detalle_venta, id_flor) VALUES ($1, $2)",
              [detalle.id_detalle_venta, idFlor]
            );
          }
        }
      }

      await client.query(
        `
          INSERT INTO pago (fecha, metodo, monto, id_sesion, id_venta)
          VALUES (CURRENT_TIMESTAMP, $1, $2, NULL, $3)
        `,
        [metodo, total, venta.id_venta]
      );

      return {
        id_venta: venta.id_venta,
        id_detalle_venta: detalleIds[0] ?? 0,
        cantidad_items: detalleIds.length,
        total: venta.total,
      };
    });

    return NextResponse.json({ venta: created }, { status: 201 });
  } catch (err) {
    return pgErrorResponse(err);
  }
}
