import { NextRequest, NextResponse } from "next/server";
import { withTransaction } from "@/lib/db";
import { pgErrorResponse } from "@/lib/pg-error";
import { requireAdminSession, verifySameOrigin } from "@/lib/auth";

export async function POST(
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

    const body = await request.json().catch(() => ({}));
    const metodo =
      typeof body.metodo === "string" && body.metodo.trim()
        ? body.metodo.trim()
        : "QR";
    const observaciones =
      typeof body.observaciones === "string" && body.observaciones.trim()
        ? body.observaciones.trim()
        : null;
    const montoSolicitado =
      body.monto === null || body.monto === undefined || body.monto === ""
        ? null
        : Number(body.monto);

    const updated = await withTransaction(async (client) => {
      const checkRes = await client.query<{
        id_sesion: number;
        coste: string;
        estado: string;
        observaciones: string | null;
        pagado: string;
      }>(
        `
          SELECT
            s.id_sesion,
            s.coste,
            s.estado,
            s.observaciones,
            COALESCE(SUM(p.monto), 0.00) AS pagado
          FROM sesion AS s
          LEFT JOIN pago AS p ON s.id_sesion = p.id_sesion
          WHERE s.id_sesion = $1
          GROUP BY s.id_sesion, s.coste, s.estado, s.observaciones
        `,
        [idSesion]
      );

      if (checkRes.rowCount === 0) {
        throw new Error(`No existe la sesión con id_sesion = ${idSesion}.`);
      }

      const row = checkRes.rows[0];
      if (row.estado === "Cancelada" || row.estado === "Ausente") {
        throw new Error(
          `No se pueden registrar cobros en una sesión en estado '${row.estado}'.`
        );
      }

      const coste = Number(row.coste);
      const pagado = Number(row.pagado);
      const saldoPendiente = Number((coste - pagado).toFixed(2));

      if (saldoPendiente <= 0) {
        throw new Error(
          `La sesión #${idSesion} no tiene saldo pendiente por liquidar.`
        );
      }

      const montoACobrar =
        montoSolicitado !== null && Number.isFinite(montoSolicitado)
          ? Number(montoSolicitado.toFixed(2))
          : saldoPendiente;

      if (montoACobrar > saldoPendiente) {
        throw new Error(
          `El monto (Bs. ${montoACobrar.toFixed(
            2
          )}) supera el saldo pendiente (Bs. ${saldoPendiente.toFixed(2)}).`
        );
      }

      await client.query(
        `
          INSERT INTO pago (fecha, metodo, monto, id_sesion, id_venta)
          VALUES (CURRENT_TIMESTAMP, $1, $2, $3, NULL)
        `,
        [metodo, montoACobrar, idSesion]
      );

      const nuevoPagado = Number((pagado + montoACobrar).toFixed(2));
      const liquidadoTotal = nuevoPagado >= coste;

      let nuevoEstado = row.estado;
      if (liquidadoTotal) {
        nuevoEstado = "Completada";
      } else if (row.estado === "Reprogramada" && montoACobrar > 0) {
        // Al registrar el abono en una cita Reprogramada, pasa automáticamente a Reservada
        nuevoEstado = "Reservada";
      }

      const nuevaObs =
        observaciones ??
        row.observaciones ??
        (liquidadoTotal ? "Sesión completada; saldo liquidado." : null);

      const updateRes = await client.query(
        `
          UPDATE sesion
          SET estado = $1,
              observaciones = $2
          WHERE id_sesion = $3
          RETURNING id_sesion, estado, coste, observaciones
        `,
        [nuevoEstado, nuevaObs, idSesion]
      );

      return {
        sesion: updateRes.rows[0],
        monto_liquidado: montoACobrar,
        saldo_restante: Math.max(0, Number((coste - nuevoPagado).toFixed(2))),
        metodo,
      };
    });

    return NextResponse.json(updated);
  } catch (err) {
    return pgErrorResponse(err);
  }
}
