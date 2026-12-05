import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { pgErrorResponse } from "@/lib/pg-error";
import { requireAdminSession, verifySameOrigin } from "@/lib/auth";

function emptyToNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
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
    const idCliente = Number(id);

    if (!Number.isInteger(idCliente) || idCliente <= 0) {
      return NextResponse.json(
        { error: "Identificador de cliente inválido." },
        { status: 400 }
      );
    }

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
        UPDATE cliente
        SET
          nombre = $1,
          apellido = $2,
          fecha_nacimiento = $3,
          telefono = $4,
          correo = $5,
          profesion = $6,
          direccion = $7,
          id_zona = $8
        WHERE id_cliente = $9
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
        idCliente,
      ]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: `No se encontró el cliente con id_cliente = ${idCliente}.` },
        { status: 404 }
      );
    }

    return NextResponse.json({ cliente: result.rows[0] });
  } catch (err) {
    return pgErrorResponse(err);
  }
}

export async function DELETE(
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
    const idCliente = Number(id);

    if (!Number.isInteger(idCliente) || idCliente <= 0) {
      return NextResponse.json(
        { error: "Identificador de cliente inválido." },
        { status: 400 }
      );
    }

    const result = await query(
      "DELETE FROM cliente WHERE id_cliente = $1 RETURNING id_cliente, nombre, apellido",
      [idCliente]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: `No se encontró el cliente con id_cliente = ${idCliente}.` },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: result.rows[0] });
  } catch (err) {
    return pgErrorResponse(err);
  }
}
