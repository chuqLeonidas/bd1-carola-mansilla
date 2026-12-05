import { NextRequest, NextResponse, connection } from "next/server";
import { query, withTransaction } from "@/lib/db";
import { pgErrorResponse } from "@/lib/pg-error";
import { requireAdminSession, verifySameOrigin } from "@/lib/auth";

export async function GET() {
  await connection();
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;
  try {
    const result = await query(
      `
        SELECT
          id_sesion,
          fecha_cita::text AS fecha_cita,
          numero_visita,
          modalidad,
          estado,
          paciente,
          telefono,
          coste_sesion_bs,
          pagado_bs,
          saldo_pendiente_bs
        FROM v_agenda_cobros
        ORDER BY fecha_cita DESC, id_sesion DESC
      `
    );
    return NextResponse.json({ agenda: result.rows });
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
    const fecha = typeof body.fecha === "string" && body.fecha.trim() ? body.fecha.trim() : null;
    const modalidad =
      typeof body.modalidad === "string" && body.modalidad.trim()
        ? body.modalidad.trim()
        : null;
    const estado =
      typeof body.estado === "string" && body.estado.trim()
        ? body.estado.trim()
        : "Reservada";
    const coste =
      body.coste === null || body.coste === undefined || body.coste === ""
        ? null
        : Number(body.coste);
    const observaciones =
      typeof body.observaciones === "string" && body.observaciones.trim()
        ? body.observaciones.trim()
        : null;

    const motivos: number[] = Array.isArray(body.motivos)
      ? body.motivos.map((m: unknown) => Number(m)).filter((n: number) => Number.isInteger(n))
      : [];

    const flores: number[] = Array.isArray(body.flores)
      ? body.flores.map((f: unknown) => Number(f)).filter((n: number) => Number.isInteger(n))
      : [];

    const registrarPagoInicial = Boolean(body.registrar_pago_inicial);
    const adelantoMetodo =
      typeof body.adelanto_metodo === "string" && body.adelanto_metodo.trim()
        ? body.adelanto_metodo.trim()
        : "QR";
    const adelantoMonto =
      body.adelanto_monto === null ||
      body.adelanto_monto === undefined ||
      body.adelanto_monto === ""
        ? null
        : Number(body.adelanto_monto);

    const created = await withTransaction(async (client) => {
      let numeroVisita: number | null = null;
      if (idCliente !== null && Number.isInteger(idCliente)) {
        const visitRes = await client.query<{ next_visita: number }>(
          "SELECT COALESCE(MAX(numero_visita), 0) + 1 AS next_visita FROM sesion WHERE id_cliente = $1",
          [idCliente]
        );
        numeroVisita = visitRes.rows[0]?.next_visita ?? 1;
      }

      const sesionRes = await client.query(
        `
          INSERT INTO sesion (
            fecha,
            numero_visita,
            estado,
            coste,
            modalidad,
            observaciones,
            id_cliente
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          RETURNING id_sesion, fecha, numero_visita, estado, coste, modalidad, observaciones, id_cliente
        `,
        [fecha, numeroVisita, estado, coste, modalidad, observaciones, idCliente]
      );

      const sesion = sesionRes.rows[0];

      for (const idMotivo of motivos) {
        await client.query(
          "INSERT INTO detalle_motivo (id_sesion, id_motivo) VALUES ($1, $2)",
          [sesion.id_sesion, idMotivo]
        );
      }

      for (const idFlor of flores) {
        await client.query(
          "INSERT INTO detalle_flor (id_sesion, id_flor) VALUES ($1, $2)",
          [sesion.id_sesion, idFlor]
        );
      }

      const pagoInicial =
        registrarPagoInicial &&
        adelantoMonto !== null &&
        adelantoMonto !== 0
          ? adelantoMonto
          : 0;

      if (
        coste !== null &&
        Number.isFinite(coste) &&
        pagoInicial > coste
      ) {
        throw new Error(
          `El adelanto inicial (Bs. ${pagoInicial.toFixed(
            2
          )}) no puede superar el coste de la sesión (Bs. ${coste.toFixed(2)}).`
        );
      }

      if (
        estado === "Completada" &&
        coste !== null &&
        Number.isFinite(coste) &&
        pagoInicial < coste
      ) {
        throw new Error(
          `No se puede registrar una sesión como Completada con saldo pendiente (coste Bs. ${coste.toFixed(
            2
          )}, pago Bs. ${pagoInicial.toFixed(2)}).`
        );
      }

      if (
        registrarPagoInicial &&
        adelantoMonto !== null &&
        adelantoMonto !== 0
      ) {
        await client.query(
          `
            INSERT INTO pago (fecha, metodo, monto, id_sesion, id_venta)
            VALUES (CURRENT_TIMESTAMP, $1, $2, $3, NULL)
          `,
          [adelantoMetodo, adelantoMonto, sesion.id_sesion]
        );
      }

      return sesion;
    });

    return NextResponse.json({ sesion: created }, { status: 201 });
  } catch (err) {
    return pgErrorResponse(err);
  }
}
