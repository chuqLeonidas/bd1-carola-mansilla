import { NextRequest, NextResponse, connection } from "next/server";
import { query } from "@/lib/db";
import { pgErrorResponse } from "@/lib/pg-error";
import { requireAdminSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;
  try {
    const mesParam = request.nextUrl.searchParams.get("mes")?.trim() ?? "";
    const mes = /^\d{4}-\d{2}$/.test(mesParam) ? mesParam : null;

    const [mesesRes, totalRes, c08Res, c13Res, c09Res, c14Res] =
      await Promise.all([
        query<{ mes_valor: string }>(`
          SELECT DISTINCT TO_CHAR(DATE_TRUNC('month', fecha), 'YYYY-MM') AS mes_valor
          FROM (
            SELECT fecha FROM pago
            UNION
            SELECT fecha FROM sesion
          ) AS movimientos
          ORDER BY mes_valor ASC
        `),
        query<{ total_recaudado: string; total_pagos: string }>(
          `
            SELECT
              COALESCE(SUM(monto), 0.00) AS total_recaudado,
              COUNT(id_pago) AS total_pagos
            FROM pago
            WHERE ($1::text IS NULL OR TO_CHAR(DATE_TRUNC('month', fecha), 'YYYY-MM') = $1)
          `,
          [mes]
        ),
        // C-08: Total recaudado segun metodo de pago (QR vs. Efectivo)
        query(
          `
            SELECT
              metodo,
              SUM(monto) AS total,
              COUNT(id_pago) AS cantidad_pagos
            FROM pago
            WHERE ($1::text IS NULL OR TO_CHAR(DATE_TRUNC('month', fecha), 'YYYY-MM') = $1)
            GROUP BY metodo
            ORDER BY total DESC
          `,
          [mes]
        ),
        // C-13: Ingresos por sesiones vs venta de productos
        query(
          `
            SELECT
              CASE
                WHEN p.id_sesion IS NOT NULL THEN 'Sesiones Terapeuticas'
                ELSE 'Venta de Productos'
              END AS tipo_ingreso,
              COUNT(p.id_pago) AS cantidad_pagos,
              SUM(p.monto) AS recaudado,
              ROUND(
                100.0 * SUM(p.monto) / NULLIF(
                  (
                    SELECT SUM(monto)
                    FROM pago
                    WHERE ($1::text IS NULL OR TO_CHAR(DATE_TRUNC('month', fecha), 'YYYY-MM') = $1)
                  ),
                  0
                ),
                2
              ) AS porcentaje
            FROM pago AS p
            WHERE ($1::text IS NULL OR TO_CHAR(DATE_TRUNC('month', p.fecha), 'YYYY-MM') = $1)
            GROUP BY 1
            ORDER BY 3 DESC
          `,
          [mes]
        ),
        // C-09: Flores de Bach mas utilizadas en frascos personalizados
        query(
          `
            SELECT
              f.nombre AS flor,
              COUNT(f.id_flor) AS cantidad
            FROM detalle_venta AS dv
            INNER JOIN venta AS v
              ON v.id_venta = dv.id_venta
            INNER JOIN producto AS p
              ON p.id_producto = dv.id_producto
            INNER JOIN detalle_frasco AS df
              ON dv.id_detalle_venta = df.id_detalle_venta
            INNER JOIN flor_bach AS f
              ON f.id_flor = df.id_flor
            WHERE p.id_producto = 1
              AND ($1::text IS NULL OR TO_CHAR(DATE_TRUNC('month', v.fecha), 'YYYY-MM') = $1)
            GROUP BY 1
            ORDER BY 2 DESC, 1 ASC
          `,
          [mes]
        ),
        // C-14: Sesiones reservadas con saldo pendiente y ausentes retenidas
        query(
          `
            SELECT
              s.id_sesion,
              CONCAT_WS(' ', c.nombre, c.apellido) AS cliente,
              s.fecha::date::text AS fecha,
              s.estado,
              s.coste AS coste_total_bs,
              COALESCE(SUM(p.monto), 0.00) AS pagado_bs,
              (s.coste - COALESCE(SUM(p.monto), 0.00)) AS saldo_por_pagar
            FROM sesion AS s
            INNER JOIN cliente AS c
              ON c.id_cliente = s.id_cliente
            LEFT JOIN pago AS p
              ON s.id_sesion = p.id_sesion
            WHERE s.estado IN ('Reservada', 'Ausente')
              AND ($1::text IS NULL OR TO_CHAR(DATE_TRUNC('month', s.fecha), 'YYYY-MM') = $1)
            GROUP BY 1, 2, 3, 4, 5
            HAVING COALESCE(SUM(p.monto), 0.00) < s.coste
            ORDER BY s.fecha
          `,
          [mes]
        ),
      ]);

    return NextResponse.json({
      mesesDisponibles: mesesRes.rows.map((r) => r.mes_valor),
      totalRecaudado: totalRes.rows[0]?.total_recaudado ?? "0.00",
      totalPagos: totalRes.rows[0]?.total_pagos ?? "0",
      pagosPorMetodo: c08Res.rows,
      ingresosPorTipo: c13Res.rows,
      topFlores: c09Res.rows,
      sesionesSaldoPendiente: c14Res.rows,
    });
  } catch (err) {
    return pgErrorResponse(err);
  }
}
