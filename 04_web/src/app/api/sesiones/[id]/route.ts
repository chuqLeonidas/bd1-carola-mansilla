import { NextRequest, NextResponse, connection } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { pgErrorResponse } from "@/lib/pg-error";
import { requireAdminSession, verifySameOrigin } from "@/lib/auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await connection();
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await context.params;
    const idSesion = Number(id);

    if (!Number.isInteger(idSesion) || idSesion <= 0) {
      return NextResponse.json(
        { error: "Identificador de sesión inválido." },
        { status: 400 }
      );
    }

    const [sesionRes, pagadoRes, motivosRes, floresRes, ventasRes, itemsRes, frascosRes] =
      await Promise.all([
        query<{
          id_sesion: number;
          fecha: string;
          numero_visita: number;
          estado: string;
          coste: string;
          modalidad: string;
          observaciones: string | null;
          id_cliente: number;
          paciente: string;
        }>(
          `
            SELECT
              s.id_sesion,
              TO_CHAR(s.fecha, 'YYYY-MM-DD"T"HH24:MI') AS fecha,
              s.numero_visita,
              s.estado,
              s.coste,
              s.modalidad,
              s.observaciones,
              s.id_cliente,
              CONCAT_WS(' ', c.nombre, c.apellido) AS paciente
            FROM sesion AS s
            INNER JOIN cliente AS c ON c.id_cliente = s.id_cliente
            WHERE s.id_sesion = $1
          `,
          [idSesion]
        ),
        query<{ pagado_bs: string }>(
          `
            SELECT COALESCE(SUM(monto), 0.00) AS pagado_bs
            FROM pago
            WHERE id_sesion = $1
          `,
          [idSesion]
        ),
        query<{ id_motivo: number }>(
          "SELECT id_motivo FROM detalle_motivo WHERE id_sesion = $1",
          [idSesion]
        ),
        query<{ id_flor: number }>(
          "SELECT id_flor FROM detalle_flor WHERE id_sesion = $1",
          [idSesion]
        ),
        query<{
          id_venta: number;
          fecha: string;
          total: string;
          metodo_pago: string | null;
        }>(
          `
            SELECT
              v.id_venta,
              v.fecha::date::text AS fecha,
              v.total,
              p.metodo AS metodo_pago
            FROM venta AS v
            LEFT JOIN pago AS p ON p.id_venta = v.id_venta
            WHERE v.id_sesion = $1
            ORDER BY v.fecha DESC, v.id_venta DESC
          `,
          [idSesion]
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
            WHERE v.id_sesion = $1
            ORDER BY dv.id_detalle_venta ASC
          `,
          [idSesion]
        ),
        query<{ id_detalle_venta: number; nombre: string }>(
          `
            SELECT dfr.id_detalle_venta, fb.nombre
            FROM detalle_frasco AS dfr
            INNER JOIN flor_bach AS fb ON fb.id_flor = dfr.id_flor
            INNER JOIN detalle_venta AS dv ON dv.id_detalle_venta = dfr.id_detalle_venta
            INNER JOIN venta AS v ON v.id_venta = dv.id_venta
            WHERE v.id_sesion = $1
            ORDER BY fb.nombre ASC
          `,
          [idSesion]
        ),
      ]);

    if (sesionRes.rowCount === 0) {
      return NextResponse.json(
        { error: `No se encontró la sesión #${idSesion}.` },
        { status: 404 }
      );
    }

    const sesion = sesionRes.rows[0];
    const costeNum = Number(sesion.coste);
    const pagadoNum = Number(pagadoRes.rows[0]?.pagado_bs ?? 0);
    const saldoPendiente = Math.max(0, Number((costeNum - pagadoNum).toFixed(2)));

    const floresPorDetalle = new Map<number, string[]>();
    for (const r of frascosRes.rows) {
      const list = floresPorDetalle.get(r.id_detalle_venta) ?? [];
      list.push(r.nombre);
      floresPorDetalle.set(r.id_detalle_venta, list);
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

    return NextResponse.json({
      sesion: {
        ...sesion,
        pagado_bs: pagadoNum.toFixed(2),
        saldo_pendiente_bs: saldoPendiente.toFixed(2),
      },
      motivos: motivosRes.rows.map((r) => r.id_motivo),
      flores: floresRes.rows.map((r) => r.id_flor),
      ventas: ventasRes.rows.map((v) => ({
        ...v,
        items: itemsPorVenta.get(v.id_venta) ?? [],
      })),
    });
  } catch (err) {
    return pgErrorResponse(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Solicitud rechazada por origen inválido." },
      { status: 403 }
    );
  }
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;
  try {
    const { id } = await context.params;
    const idSesion = Number(id);

    if (!Number.isInteger(idSesion) || idSesion <= 0) {
      return NextResponse.json(
        { error: "Identificador de sesión inválido." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const fecha =
      typeof body.fecha === "string" && body.fecha.trim()
        ? body.fecha.trim()
        : null;
    const estado =
      typeof body.estado === "string" && body.estado.trim()
        ? body.estado.trim()
        : null;
    const modalidad =
      typeof body.modalidad === "string" && body.modalidad.trim()
        ? body.modalidad.trim()
        : null;
    const coste =
      body.coste === null || body.coste === undefined || body.coste === ""
        ? null
        : Number(body.coste);
    const observaciones =
      typeof body.observaciones === "string" && body.observaciones.trim()
        ? body.observaciones.trim()
        : null;

    const motivos: number[] = Array.isArray(body.motivos)
      ? body.motivos
          .map((m: unknown) => Number(m))
          .filter((n: number) => Number.isInteger(n))
      : [];

    const flores: number[] = Array.isArray(body.flores)
      ? body.flores
          .map((f: unknown) => Number(f))
          .filter((n: number) => Number.isInteger(n))
      : [];

    const registrarPago = Boolean(body.registrar_pago);
    const nuevoPagoMetodo =
      typeof body.nuevo_pago_metodo === "string" && body.nuevo_pago_metodo.trim()
        ? body.nuevo_pago_metodo.trim()
        : "QR";
    const nuevoPagoMonto =
      body.nuevo_pago_monto === null ||
      body.nuevo_pago_monto === undefined ||
      body.nuevo_pago_monto === ""
        ? null
        : Number(body.nuevo_pago_monto);

    const updated = await withTransaction(async (client) => {
      const currentRes = await client.query<{
        id_sesion: number;
        estado: string;
        coste: string;
      }>(
        "SELECT id_sesion, estado, coste FROM sesion WHERE id_sesion = $1",
        [idSesion]
      );

      if (currentRes.rowCount === 0) {
        throw new Error(`No existe la sesión #${idSesion}.`);
      }

      const current = currentRes.rows[0];
      const costeEfectivo =
        coste !== null && Number.isFinite(coste) ? coste : Number(current.coste);

      const pagadoRes = await client.query<{ pagado: string }>(
        "SELECT COALESCE(SUM(monto), 0.00) AS pagado FROM pago WHERE id_sesion = $1",
        [idSesion]
      );
      const pagadoActual = Number(pagadoRes.rows[0]?.pagado ?? 0);

      let pagoAplicado = 0;
      if (registrarPago) {
        if (nuevoPagoMonto === null || !Number.isFinite(nuevoPagoMonto)) {
          throw new Error("Ingresa un monto válido para el pago de la sesión.");
        }
        // Si es <= 0 dejamos que PostgreSQL o la validación lo rechace claramente
        if (nuevoPagoMonto > 0) {
          const saldoActual = Number((costeEfectivo - pagadoActual).toFixed(2));
          if (nuevoPagoMonto > saldoActual) {
            throw new Error(
              `El monto a abonar (Bs. ${nuevoPagoMonto.toFixed(
                2
              )}) supera el saldo pendiente de la sesión (Bs. ${saldoActual.toFixed(
                2
              )}).`
            );
          }
        }
        await client.query(
          `
            INSERT INTO pago (fecha, metodo, monto, id_sesion, id_venta)
            VALUES (CURRENT_TIMESTAMP, $1, $2, $3, NULL)
          `,
          [nuevoPagoMetodo, nuevoPagoMonto, idSesion]
        );
        pagoAplicado = nuevoPagoMonto;
      }

      const totalPagadoFinal = Number((pagadoActual + pagoAplicado).toFixed(2));
      let estadoFinal = estado ?? current.estado;

      // Si estaba Reprogramada y se registró un abono parcial, pasa automáticamente a Reservada
      if (
        current.estado === "Reprogramada" &&
        pagoAplicado > 0 &&
        estadoFinal === "Reprogramada"
      ) {
        estadoFinal =
          totalPagadoFinal >= costeEfectivo ? "Completada" : "Reservada";
      }

      // Validación estricta (RN-07 / RN-08): no se completa sesión con saldo pendiente
      if (estadoFinal === "Completada" && totalPagadoFinal < costeEfectivo) {
        const faltante = Number((costeEfectivo - totalPagadoFinal).toFixed(2));
        throw new Error(
          `No se puede marcar la sesión como Completada con saldo pendiente (faltan Bs. ${faltante.toFixed(
            2
          )}). Registra el pago del 100% antes de completar.`
        );
      }

      const res = await client.query(
        `
          UPDATE sesion
          SET
            fecha = COALESCE($1::timestamp, fecha),
            estado = $2,
            modalidad = COALESCE($3, modalidad),
            coste = COALESCE($4, coste),
            observaciones = $5
          WHERE id_sesion = $6
          RETURNING id_sesion, fecha, numero_visita, estado, coste, modalidad, observaciones, id_cliente
        `,
        [fecha, estadoFinal, modalidad, coste, observaciones, idSesion]
      );

      await client.query("DELETE FROM detalle_motivo WHERE id_sesion = $1", [
        idSesion,
      ]);
      for (const idMotivo of motivos) {
        await client.query(
          "INSERT INTO detalle_motivo (id_sesion, id_motivo) VALUES ($1, $2)",
          [idSesion, idMotivo]
        );
      }

      await client.query("DELETE FROM detalle_flor WHERE id_sesion = $1", [
        idSesion,
      ]);
      for (const idFlor of flores) {
        await client.query(
          "INSERT INTO detalle_flor (id_sesion, id_flor) VALUES ($1, $2)",
          [idSesion, idFlor]
        );
      }

      return {
        ...res.rows[0],
        pagado_bs: totalPagadoFinal.toFixed(2),
        saldo_pendiente_bs: Math.max(
          0,
          Number((costeEfectivo - totalPagadoFinal).toFixed(2))
        ).toFixed(2),
      };
    });

    return NextResponse.json({ sesion: updated });
  } catch (err) {
    return pgErrorResponse(err);
  }
}
