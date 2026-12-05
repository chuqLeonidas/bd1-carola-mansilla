"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  Banknote,
  Flower2,
  QrCode,
  ShoppingBag,
  Stethoscope,
  Wallet,
  X,
} from "lucide-react";
import type { DashboardData } from "@/types/db";
import { DbApiError, fetchJson, formatBs, formatFecha } from "@/lib/api-client";
import { DbErrorAlert, SuccessBanner } from "@/components/Alerts";
import { ClientAvatar, StatusPill } from "@/components/UiBadges";

type PendienteRow = DashboardData["sesionesSaldoPendiente"][number];

const MESES_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function formatMesLabel(ym: string): string {
  const [year, monthStr] = ym.split("-");
  const monthIdx = Number(monthStr) - 1;
  const monthName = MESES_ES[monthIdx] ?? ym;
  return `${monthName} ${year}`;
}

export function DashboardTab() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [selectedMes, setSelectedMes] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<DbApiError | Error | null>(null);
  const [cobroError, setCobroError] = useState<DbApiError | Error | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const liquidarDialogRef = useRef<HTMLDialogElement>(null);
  const [cobroRow, setCobroRow] = useState<PendienteRow | null>(null);
  const [cobroMetodo, setCobroMetodo] = useState<"QR" | "Efectivo">("QR");
  const [cobroLoading, setCobroLoading] = useState(false);

  const fetchDashboardData = useCallback(async (mes: string) => {
    const qs = mes ? `?mes=${encodeURIComponent(mes)}` : "";
    return fetchJson<DashboardData>(`/api/dashboard${qs}`);
  }, []);

  const reloadDashboard = useCallback(
    async (mes: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchDashboardData(mes);
        setData(res);
      } catch (err) {
        setError(
          err instanceof Error ? err : new Error("Error cargando resumen")
        );
      } finally {
        setLoading(false);
      }
    },
    [fetchDashboardData]
  );

  useEffect(() => {
    let active = true;
    fetchDashboardData("")
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err : new Error("Error cargando resumen")
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchDashboardData]);

  const handleMesChange = (mes: string) => {
    setSelectedMes(mes);
    void reloadDashboard(mes);
  };

  const openCobroModal = (row: PendienteRow) => {
    setCobroError(null);
    setCobroRow(row);
    setCobroMetodo("QR");
    liquidarDialogRef.current?.showModal();
  };

  const closeCobroModal = () => {
    liquidarDialogRef.current?.close();
    setCobroRow(null);
    setCobroError(null);
  };

  const handleConfirmCobro = async (e: FormEvent) => {
    e.preventDefault();
    if (!cobroRow) return;
    setCobroLoading(true);
    setCobroError(null);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetchJson<{
        monto_liquidado: number;
        metodo: string;
        sesion: { id_sesion: number; estado: string };
      }>(`/api/sesiones/${cobroRow.id_sesion}/liquidar`, {
        method: "POST",
        body: JSON.stringify({ metodo: cobroMetodo }),
      });
      closeCobroModal();
      setSuccess(
        `Saldo de ${formatBs(res.monto_liquidado)} cobrado (${res.metodo}) para ${cobroRow.cliente}.`
      );
      await reloadDashboard(selectedMes);
    } catch (err) {
      setCobroError(
        err instanceof Error ? err : new Error("Error al cobrar saldo")
      );
    } finally {
      setCobroLoading(false);
    }
  };

  const safeNum = (v: string | number | null | undefined) => {
    const n = Number(v ?? 0);
    return Number.isFinite(n) ? n : 0;
  };

  const totalGeneral = safeNum(data?.totalRecaudado);
  const totalPagos = safeNum(data?.totalPagos);

  const qrRow = data?.pagosPorMetodo.find((r) => r.metodo === "QR");
  const efectivoRow = data?.pagosPorMetodo.find((r) => r.metodo === "Efectivo");
  const qrTotal = safeNum(qrRow?.total);
  const efectivoTotal = safeNum(efectivoRow?.total);
  const totalMetodo = qrTotal + efectivoTotal;
  const qrPct = totalMetodo > 0 ? Math.round((qrTotal / totalMetodo) * 100) : 0;
  const efectivoPct = totalMetodo > 0 ? 100 - qrPct : 0;

  const sesionesRow = data?.ingresosPorTipo.find(
    (r) => r.tipo_ingreso === "Sesiones Terapeuticas"
  );
  const ventasRow = data?.ingresosPorTipo.find(
    (r) => r.tipo_ingreso === "Venta de Productos"
  );
  const sesionesPct = safeNum(sesionesRow?.porcentaje);
  const ventasPct = safeNum(ventasRow?.porcentaje);

  const maxFlorCount = Math.max(
    1,
    ...(data?.topFlores.map((f) => Number(f.cantidad)) ?? [1])
  );

  const secondaryKpis = [
    {
      label: "Recaudado QR",
      value: loading ? "—" : formatBs(qrTotal),
      meta: `${qrRow?.cantidad_pagos ?? 0} pagos`,
      pct: `${qrPct}%`,
      icon: QrCode,
      iconBox: "bg-[#EEF2EF] text-[#1E3A2F]",
    },
    {
      label: "Recaudado Efectivo",
      value: loading ? "—" : formatBs(efectivoTotal),
      meta: `${efectivoRow?.cantidad_pagos ?? 0} pagos`,
      pct: `${efectivoPct}%`,
      icon: Banknote,
      iconBox: "bg-[#F5F5F4] text-[#44403C]",
    },
    {
      label: "Ingresos Sesiones",
      value: loading ? "—" : formatBs(sesionesRow?.recaudado ?? 0),
      meta: `${sesionesRow?.cantidad_pagos ?? 0} cobros`,
      pct: `${sesionesPct.toFixed(0)}%`,
      icon: Stethoscope,
      iconBox: "bg-emerald-50 text-emerald-800",
    },
    {
      label: "Ingresos Productos",
      value: loading ? "—" : formatBs(ventasRow?.recaudado ?? 0),
      meta: `${ventasRow?.cantidad_pagos ?? 0} ventas`,
      pct: `${ventasPct.toFixed(0)}%`,
      icon: ShoppingBag,
      iconBox: "bg-amber-50 text-amber-800",
    },
  ];

  const periodoLabel = selectedMes
    ? formatMesLabel(selectedMes)
    : "Todos los meses";

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-semibold tracking-tight text-[#1C1917]">
          Resumen
        </h2>

        <div className="flex items-center gap-2">
          <label
            htmlFor="resumen-mes"
            className="text-xs font-medium text-[#78716C]"
          >
            Período
          </label>
          <select
            id="resumen-mes"
            value={selectedMes}
            onChange={(e) => handleMesChange(e.target.value)}
            className="min-h-9 rounded-lg border border-[#E7E5E4] bg-white px-3 py-1.5 text-sm font-medium text-[#1C1917] shadow-xs"
          >
            <option value="">Todos los meses</option>
            {(data?.mesesDisponibles ?? []).map((ym) => (
              <option key={ym} value={ym}>
                {formatMesLabel(ym)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <DbErrorAlert error={error} onClose={() => setError(null)} />
      <SuccessBanner message={success} onClose={() => setSuccess(null)} />

      {/* Bloque Hero Superior (Asimétrico 12 columnas: 5 izq protagonista / 7 der grilla 2x2) */}
      <section aria-label="Indicadores financieros">
        <div className="grid gap-5 lg:grid-cols-12 items-stretch">
          {/* Izquierda (5 cols): Tarjeta protagonista oscura Total Recaudado */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl bg-[#1E3A2F] p-6 text-white shadow-xs">
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium uppercase tracking-wider text-emerald-100/80">
                  Total Recaudado
                </span>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-emerald-200">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              <p className="mt-4 font-mono text-4xl font-bold tracking-tight tabular-nums text-white">
                {loading ? "—" : formatBs(totalGeneral)}
              </p>

              <p className="mt-2 text-xs text-emerald-100/75">
                {periodoLabel} · {totalPagos}{" "}
                {totalPagos === 1 ? "movimiento" : "movimientos"}
              </p>
            </div>

            {/* Barra apilada bicoloreada Sesiones vs. Productos */}
            <div className="mt-6 space-y-2.5 pt-4 border-t border-white/15">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-emerald-100">
                  <span
                    className="h-2 w-2 rounded-full bg-emerald-400"
                    aria-hidden="true"
                  />
                  Sesiones ({sesionesPct.toFixed(0)}%)
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-100">
                  <span
                    className="h-2 w-2 rounded-full bg-amber-400"
                    aria-hidden="true"
                  />
                  Productos ({ventasPct.toFixed(0)}%)
                </span>
              </div>

              <div
                className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10"
                aria-hidden="true"
              >
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, sesionesPct))}%`,
                  }}
                />
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, ventasPct))}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Derecha (7 cols): Grilla 2x2 compacta de desgloses secundarios */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {secondaryKpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="flex flex-col justify-between rounded-xl border border-[#E7E5E4] bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[#78716C]">
                      {kpi.label}
                    </span>
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${kpi.iconBox}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>

                  <p className="mt-3 font-mono text-xl font-semibold tracking-tight tabular-nums text-[#1C1917]">
                    {kpi.value}
                  </p>

                  <div className="mt-2 flex items-center justify-between text-xs text-[#78716C]">
                    <span>{kpi.meta}</span>
                    <span className="font-mono font-medium tabular-nums text-[#44403C]">
                      {kpi.pct}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bloque Inferior (7 cols izquierda / 5 cols derecha) */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Izquierda (7 cols): Sesiones con saldo pendiente (50%) */}
        <section
          aria-labelledby="pendientes-heading"
          className="lg:col-span-7 rounded-xl border border-[#E7E5E4] bg-white shadow-xs overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-[#E7E5E4] px-5 py-4">
            <h3
              id="pendientes-heading"
              className="text-sm font-semibold text-[#1C1917]"
            >
              Sesiones con saldo pendiente (50%)
            </h3>
            <span className="rounded-md bg-[#FAFAF9] border border-[#E7E5E4] px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-[#57534E]">
              {data?.sesionesSaldoPendiente.length ?? 0}
            </span>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="pendientes-heading"
            className="table-wrapper"
          >
            <table className="text-left text-sm">
              <thead className="bg-[#FAFAF9] text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                <tr>
                  <th scope="col" className="border-b border-[#E7E5E4] px-5 py-3">
                    Paciente
                  </th>
                  <th scope="col" className="border-b border-[#E7E5E4] px-4 py-3">
                    Fecha
                  </th>
                  <th scope="col" className="border-b border-[#E7E5E4] px-4 py-3">
                    Estado
                  </th>
                  <th
                    scope="col"
                    className="border-b border-[#E7E5E4] px-4 py-3 text-right"
                  >
                    Saldo
                  </th>
                  <th
                    scope="col"
                    className="border-b border-[#E7E5E4] px-5 py-3 text-right"
                  >
                    Acción
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E4]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-8 text-center text-[#78716C]"
                    >
                      Cargando...
                    </td>
                  </tr>
                ) : !data?.sesionesSaldoPendiente.length ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-8 text-center text-[#78716C]"
                    >
                      Sin saldos pendientes.
                    </td>
                  </tr>
                ) : (
                  data.sesionesSaldoPendiente.map((row) => {
                    const saldo = safeNum(row.saldo_por_pagar);
                    const puedeCobrar =
                      row.estado === "Reservada" && saldo > 0;
                    return (
                      <tr key={row.id_sesion} className="hover:bg-[#FAFAF9]">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <ClientAvatar name={row.cliente} />
                            <span className="font-medium text-[#1C1917]">
                              {row.cliente}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-xs text-[#78716C]">
                          {formatFecha(row.fecha)}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusPill estado={row.estado} />
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-amber-700">
                          {formatBs(row.saldo_por_pagar)}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          {puedeCobrar ? (
                            <button
                              type="button"
                              onClick={() => openCobroModal(row)}
                              className="rounded-lg bg-[#1E3A2F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#162C23] transition-colors"
                            >
                              Cobrar saldo
                            </button>
                          ) : row.estado === "Reprogramada" ? (
                            <span className="text-xs text-[#78716C]">
                              Pendiente de abono
                            </span>
                          ) : row.estado === "Ausente" ? (
                            <span className="text-xs text-[#78716C]">
                              Retenido (50%)
                            </span>
                          ) : (
                            <span className="text-xs text-[#78716C]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Derecha (5 cols): Esencias más utilizadas con ranking numerado */}
        <section
          aria-labelledby="esencias-heading"
          className="lg:col-span-5 rounded-xl border border-[#E7E5E4] bg-white shadow-xs overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-[#E7E5E4] px-5 py-4">
            <h3
              id="esencias-heading"
              className="text-sm font-semibold text-[#1C1917]"
            >
              Esencias más utilizadas
            </h3>
            <Flower2 className="h-4 w-4 text-[#78716C]" aria-hidden="true" />
          </div>

          <ol className="divide-y divide-[#E7E5E4]">
            {loading ? (
              <li className="px-5 py-8 text-center text-sm text-[#78716C]">
                Cargando...
              </li>
            ) : !data?.topFlores.length ? (
              <li className="px-5 py-8 text-center text-sm text-[#78716C]">
                Sin registros en este período.
              </li>
            ) : (
              data.topFlores.slice(0, 8).map((item, idx) => {
                const count = Number(item.cantidad);
                const widthPct = Math.round((count / maxFlorCount) * 100);
                return (
                  <li key={item.flor} className="px-5 py-3 space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 font-medium text-[#1C1917]">
                        <span className="w-5 font-mono text-xs tabular-nums text-[#78716C]">
                          {idx + 1}.
                        </span>
                        <span>{item.flor}</span>
                      </span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#44403C]">
                        {count}
                      </span>
                    </div>
                    <div className="pl-7">
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-[#F5F5F4]"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full bg-[#1E3A2F]/75 transition-all"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  </li>
                );
              })
            )}
          </ol>
        </section>
      </div>

      {/* Modal rápido Cobrar saldo desde Resumen */}
      <dialog
        ref={liquidarDialogRef}
        aria-labelledby="resumen-cobro-title"
        className="m-auto w-full max-w-md rounded-xl border border-[#E7E5E4] bg-white p-6 text-[#1C1917] shadow-lg"
      >
        {cobroRow && (
          <form onSubmit={handleConfirmCobro} className="space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-[#E7E5E4]">
              <div>
                <h2 id="resumen-cobro-title" className="text-base font-semibold">
                  Cobrar saldo pendiente
                </h2>
                <p className="mt-0.5 text-xs text-[#78716C]">
                  {cobroRow.cliente} · {formatFecha(cobroRow.fecha)}
                </p>
              </div>
              <button
                type="button"
                onClick={closeCobroModal}
                aria-label="Cerrar"
                className="rounded p-1 text-[#78716C] hover:bg-[#F5F5F4] hover:text-[#1C1917]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <DbErrorAlert
              error={cobroError}
              onClose={() => setCobroError(null)}
            />

            <div className="flex items-center justify-between rounded-lg border border-[#E7E5E4] bg-[#FAFAF9] px-4 py-3 text-sm">
              <span className="text-[#78716C]">Saldo restante</span>
              <span className="font-mono font-semibold tabular-nums text-amber-700">
                {formatBs(cobroRow.saldo_por_pagar)}
              </span>
            </div>

            <fieldset>
              <legend className="text-xs font-medium text-[#1C1917] mb-2">
                Método de pago
              </legend>
              <div className="grid grid-cols-2 gap-3">
                {(["QR", "Efectivo"] as const).map((m) => (
                  <label
                    key={m}
                    className={`flex items-center justify-center rounded-lg border px-3 py-2.5 text-sm font-medium cursor-pointer transition-colors ${
                      cobroMetodo === m
                        ? "border-[#1E3A2F] bg-[#1E3A2F] text-white"
                        : "border-[#E7E5E4] bg-white text-[#57534E]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="resumen_cobro_metodo"
                      value={m}
                      checked={cobroMetodo === m}
                      onChange={() => setCobroMetodo(m)}
                      className="sr-only"
                    />
                    <span>{m}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={closeCobroModal}
                className="min-h-10 rounded-lg border border-[#E7E5E4] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#F5F5F4]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={cobroLoading}
                className="min-h-10 rounded-lg bg-[#1E3A2F] px-4 py-2 text-sm font-medium text-white hover:bg-[#162C23] disabled:opacity-50"
              >
                {cobroLoading
                  ? "Procesando..."
                  : `Cobrar ${formatBs(cobroRow.saldo_por_pagar)}`}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
