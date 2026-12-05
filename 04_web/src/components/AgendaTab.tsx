"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, ShoppingBag, X } from "lucide-react";
import type { AgendaCobroRow, FlorBach, Motivo } from "@/types/db";
import { DbApiError, fetchJson, formatBs, formatFecha } from "@/lib/api-client";
import { DbErrorAlert, SuccessBanner } from "@/components/Alerts";
import { ClientAvatar, ModalityBadge, StatusPill } from "@/components/UiBadges";

interface ClienteResumen {
  id_cliente: number;
  nombre: string;
  apellido: string;
  telefono: string;
  proxima_visita: number;
}

interface VentaSesionItem {
  id_venta: number;
  fecha: string;
  total: string;
  metodo_pago: string | null;
  items: {
    id_detalle_venta: number;
    producto: string;
    cantidad: number;
    precio_unitario: string;
    flores: string[];
  }[];
}

interface SesionDetalleResponse {
  sesion: {
    id_sesion: number;
    fecha: string;
    numero_visita: number;
    estado: "Reservada" | "Completada" | "Reprogramada" | "Cancelada" | "Ausente";
    coste: string;
    modalidad: "Presencial" | "Online";
    observaciones: string | null;
    id_cliente: number;
    paciente: string;
    pagado_bs: string;
    saldo_pendiente_bs: string;
  };
  motivos: number[];
  flores: number[];
  ventas: VentaSesionItem[];
}

const ESTADOS_FILTRO = [
  "Todas",
  "Reservada",
  "Completada",
  "Reprogramada",
  "Ausente",
  "Cancelada",
] as const;

function defaultDateTimeLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

interface AgendaTabProps {
  onIrAVenta?: (idCliente: number, idSesion: number) => void;
}

export function AgendaTab({ onIrAVenta }: AgendaTabProps) {
  const [agenda, setAgenda] = useState<AgendaCobroRow[]>([]);
  const [clientes, setClientes] = useState<ClienteResumen[]>([]);
  const [motivos, setMotivos] = useState<Motivo[]>([]);
  const [flores, setFlores] = useState<FlorBach[]>([]);

  const [estadoFiltro, setEstadoFiltro] =
    useState<(typeof ESTADOS_FILTRO)[number]>("Todas");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<DbApiError | Error | null>(null);
  const [modalError, setModalError] = useState<DbApiError | Error | null>(null);
  const [editError, setEditError] = useState<DbApiError | Error | null>(null);
  const [cobroError, setCobroError] = useState<DbApiError | Error | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const nuevaSesionDialogRef = useRef<HTMLDialogElement>(null);
  const editarSesionDialogRef = useRef<HTMLDialogElement>(null);
  const liquidarDialogRef = useRef<HTMLDialogElement>(null);

  // Form state: Nueva sesión (Reserva rápida)
  const [idCliente, setIdCliente] = useState<number | "">("");
  const [fecha, setFecha] = useState<string>(defaultDateTimeLocal);
  const [modalidad, setModalidad] = useState<"Presencial" | "Online">("Presencial");
  const [coste, setCoste] = useState<string>("200.00");
  const [selectedIntereses, setSelectedIntereses] = useState<number[]>([]);
  const [adelantoMetodo, setAdelantoMetodo] = useState<"QR" | "Efectivo">("QR");
  const [adelantoMonto, setAdelantoMonto] = useState<string>("100.00");

  // Form state: Atender / Editar sesión
  const [editLoading, setEditLoading] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editIdSesion, setEditIdSesion] = useState<number | null>(null);
  const [editIdCliente, setEditIdCliente] = useState<number | null>(null);
  const [editPaciente, setEditPaciente] = useState("");
  const [editVisita, setEditVisita] = useState<number>(1);
  const [editFecha, setEditFecha] = useState("");
  const [editEstado, setEditEstado] = useState<
    "Reservada" | "Completada" | "Reprogramada" | "Cancelada" | "Ausente"
  >("Reservada");
  const [editModalidad, setEditModalidad] = useState<"Presencial" | "Online">(
    "Presencial"
  );
  const [editCoste, setEditCoste] = useState("200.00");
  const [editPagadoActual, setEditPagadoActual] = useState(0);
  const [editObservaciones, setEditObservaciones] = useState("");
  const [editIntereses, setEditIntereses] = useState<number[]>([]);
  const [editFlores, setEditFlores] = useState<number[]>([]);
  const [editVentas, setEditVentas] = useState<VentaSesionItem[]>([]);
  const [editFlorFiltro, setEditFlorFiltro] = useState("");
  const [editRegistrarPago, setEditRegistrarPago] = useState(false);
  const [editPagoMetodo, setEditPagoMetodo] = useState<"QR" | "Efectivo">("QR");
  const [editPagoMonto, setEditPagoMonto] = useState("");

  // Liquidacion / Abono dialog state
  const [liquidandoRow, setLiquidandoRow] = useState<AgendaCobroRow | null>(null);
  const [cobroModo, setCobroModo] = useState<"abono" | "saldo">("saldo");
  const [liquidarMonto, setLiquidarMonto] = useState("");
  const [liquidarMetodo, setLiquidarMetodo] = useState<"QR" | "Efectivo">("QR");
  const [liquidarObs, setLiquidarObs] = useState("");
  const [liquidandoLoading, setLiquidandoLoading] = useState(false);

  const fetchAgendaData = useCallback(async () => {
    const [agendaRes, catRes] = await Promise.all([
      fetchJson<{ agenda: AgendaCobroRow[] }>("/api/sesiones"),
      fetchJson<{
        clientes: ClienteResumen[];
        motivos: Motivo[];
        flores: FlorBach[];
      }>("/api/catalogos"),
    ]);
    return { agendaRes, catRes };
  }, []);

  const applyAgendaData = useCallback(
    (
      agendaRes: { agenda: AgendaCobroRow[] },
      catRes: {
        clientes: ClienteResumen[];
        motivos: Motivo[];
        flores: FlorBach[];
      }
    ) => {
      setAgenda(agendaRes.agenda);
      setClientes(catRes.clientes);
      setMotivos(catRes.motivos);
      setFlores(catRes.flores);
      setIdCliente((prev) =>
        prev === "" && catRes.clientes.length > 0
          ? catRes.clientes[0].id_cliente
          : prev
      );
    },
    []
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const { agendaRes, catRes } = await fetchAgendaData();
      applyAgendaData(agendaRes, catRes);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Error cargando agenda"));
    } finally {
      setLoading(false);
    }
  }, [fetchAgendaData, applyAgendaData]);

  useEffect(() => {
    let active = true;
    fetchAgendaData()
      .then(({ agendaRes, catRes }) => {
        if (active) applyAgendaData(agendaRes, catRes);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err : new Error("Error cargando agenda")
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAgendaData, applyAgendaData]);

  const filteredAgenda = useMemo(() => {
    if (estadoFiltro === "Todas") return agenda;
    return agenda.filter((row) => row.estado === estadoFiltro);
  }, [agenda, estadoFiltro]);

  const selectedCliente = useMemo(
    () => clientes.find((c) => c.id_cliente === idCliente) ?? null,
    [clientes, idCliente]
  );

  const filteredEditFlores = useMemo(() => {
    const q = editFlorFiltro.trim().toLowerCase();
    if (!q) return flores;
    return flores.filter((f) => f.nombre.toLowerCase().includes(q));
  }, [flores, editFlorFiltro]);

  const editCosteNum = Number(editCoste || 0);
  const editSaldoActual = Math.max(
    0,
    Number(((Number.isFinite(editCosteNum) ? editCosteNum : 0) - editPagadoActual).toFixed(2))
  );

  const toggleInteres = (id: number) => {
    setSelectedIntereses((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleEditInteres = (id: number) => {
    setEditIntereses((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleEditFlor = (id: number) => {
    setEditFlores((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCosteChange = (val: string) => {
    setCoste(val);
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0) {
      setAdelantoMonto((num / 2).toFixed(2));
    }
  };

  const handleEditEstadoChange = (
    nextEstado:
      | "Reservada"
      | "Completada"
      | "Reprogramada"
      | "Cancelada"
      | "Ausente"
  ) => {
    setEditEstado(nextEstado);
    if (nextEstado === "Completada" && editSaldoActual > 0) {
      setEditRegistrarPago(true);
      setEditPagoMonto(editSaldoActual.toFixed(2));
    }
  };

  const openNuevaSesionModal = () => {
    setModalError(null);
    setFecha(defaultDateTimeLocal());
    setCoste("200.00");
    setAdelantoMonto("100.00");
    setSelectedIntereses([]);
    nuevaSesionDialogRef.current?.showModal();
  };

  const closeNuevaSesionModal = () => {
    nuevaSesionDialogRef.current?.close();
    setModalError(null);
  };

  const handleCreateSession = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    setError(null);
    setSuccess(null);

    try {
      const formattedFecha = fecha ? fecha.replace("T", " ") + ":00" : null;
      const adelantoNum =
        adelantoMonto.trim() === "" ? 0 : Number(adelantoMonto);

      const res = await fetchJson<{
        sesion: { id_sesion: number; numero_visita: number; estado: string };
      }>("/api/sesiones", {
        method: "POST",
        body: JSON.stringify({
          id_cliente: idCliente === "" ? null : idCliente,
          fecha: formattedFecha,
          modalidad,
          estado: "Reservada",
          coste: coste === "" ? null : Number(coste),
          observaciones: null,
          motivos: selectedIntereses,
          flores: [],
          registrar_pago_inicial: adelantoNum !== 0,
          adelanto_metodo: adelantoMetodo,
          adelanto_monto: adelantoNum,
        }),
      });

      setSelectedIntereses([]);
      closeNuevaSesionModal();
      setSuccess(
        `Cita reservada (Visita #${res.sesion.numero_visita}${
          adelantoNum > 0
            ? `, adelanto ${formatBs(adelantoNum)} por ${adelantoMetodo}`
            : ", saldo pendiente"
        }).`
      );
      await loadData();
    } catch (err) {
      setModalError(
        err instanceof Error ? err : new Error("Error al agendar cita")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openEditarSesionModal = async (row: AgendaCobroRow) => {
    setEditError(null);
    setEditLoading(true);
    setEditIdSesion(row.id_sesion);
    setEditPaciente(row.paciente);
    setEditVisita(row.numero_visita);
    setEditFlorFiltro("");
    setEditRegistrarPago(false);
    setEditPagoMetodo("QR");
    setEditPagoMonto("");
    editarSesionDialogRef.current?.showModal();

    try {
      const res = await fetchJson<SesionDetalleResponse>(
        `/api/sesiones/${row.id_sesion}`
      );
      setEditIdCliente(res.sesion.id_cliente);
      setEditFecha(res.sesion.fecha);
      setEditEstado(res.sesion.estado);
      setEditModalidad(res.sesion.modalidad);
      setEditCoste(Number(res.sesion.coste).toFixed(2));
      setEditPagadoActual(Number(res.sesion.pagado_bs));
      setEditObservaciones(res.sesion.observaciones ?? "");
      setEditIntereses(res.motivos);
      setEditFlores(res.flores);
      setEditVentas(res.ventas ?? []);
      if (Number(res.sesion.saldo_pendiente_bs) > 0) {
        setEditPagoMonto(
          res.sesion.estado === "Reprogramada" &&
            Number(res.sesion.pagado_bs) === 0
            ? (Number(res.sesion.coste) / 2).toFixed(2)
            : Number(res.sesion.saldo_pendiente_bs).toFixed(2)
        );
      }
    } catch (err) {
      setEditError(
        err instanceof Error ? err : new Error("Error cargando sesión")
      );
    } finally {
      setEditLoading(false);
    }
  };

  const closeEditarSesionModal = () => {
    editarSesionDialogRef.current?.close();
    setEditIdSesion(null);
    setEditError(null);
  };

  const handleSaveEditarSesion = async (e: FormEvent) => {
    e.preventDefault();
    if (editIdSesion === null) return;
    setEditError(null);

    const costeNum = Number(editCoste);
    const pagoNuevoNum = editRegistrarPago
      ? editPagoMonto.trim() === ""
        ? NaN
        : Number(editPagoMonto)
      : 0;

    if (editRegistrarPago && (!Number.isFinite(pagoNuevoNum) || pagoNuevoNum <= 0)) {
      setEditError(
        new Error("Ingresa un monto mayor a Bs. 0.00 para registrar el pago.")
      );
      return;
    }

    const totalPagadoPost = Number((editPagadoActual + pagoNuevoNum).toFixed(2));
    if (editEstado === "Completada" && totalPagadoPost < costeNum) {
      const faltante = Number((costeNum - totalPagadoPost).toFixed(2));
      setEditError(
        new Error(
          `No se puede marcar como Completada con saldo pendiente (faltan ${formatBs(
            faltante
          )}). Registra el pago del 100% antes de completar.`
        )
      );
      return;
    }

    setEditSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const formattedFecha = editFecha
        ? editFecha.replace("T", " ") + (editFecha.length === 16 ? ":00" : "")
        : null;

      const res = await fetchJson<{
        sesion: { id_sesion: number; estado: string };
      }>(`/api/sesiones/${editIdSesion}`, {
        method: "PATCH",
        body: JSON.stringify({
          fecha: formattedFecha,
          estado: editEstado,
          modalidad: editModalidad,
          coste: editCoste === "" ? null : Number(editCoste),
          observaciones: editObservaciones,
          motivos: editIntereses,
          flores: editFlores,
          registrar_pago: editRegistrarPago,
          nuevo_pago_metodo: editPagoMetodo,
          nuevo_pago_monto: editRegistrarPago ? pagoNuevoNum : null,
        }),
      });

      closeEditarSesionModal();
      setSuccess(
        `Sesión #${editIdSesion} (${editPaciente}) actualizada (${res.sesion.estado}).`
      );
      await loadData();
    } catch (err) {
      setEditError(
        err instanceof Error ? err : new Error("Error al actualizar sesión")
      );
    } finally {
      setEditSaving(false);
    }
  };

  const openCobroDialog = (row: AgendaCobroRow, modo: "abono" | "saldo") => {
    setCobroError(null);
    setLiquidandoRow(row);
    setCobroModo(modo);
    setLiquidarMetodo("QR");
    setLiquidarObs("");
    if (modo === "abono") {
      const mitad = Number(row.coste_sesion_bs) / 2;
      const saldo = Number(row.saldo_pendiente_bs);
      setLiquidarMonto(Math.min(mitad, saldo).toFixed(2));
    } else {
      setLiquidarMonto(Number(row.saldo_pendiente_bs).toFixed(2));
    }
    liquidarDialogRef.current?.showModal();
  };

  const closeLiquidarDialog = () => {
    liquidarDialogRef.current?.close();
    setLiquidandoRow(null);
    setCobroError(null);
  };

  const handleConfirmLiquidar = async (e: FormEvent) => {
    e.preventDefault();
    if (!liquidandoRow) return;
    setLiquidandoLoading(true);
    setCobroError(null);
    setError(null);
    setSuccess(null);

    try {
      const montoNum =
        liquidarMonto.trim() === "" ? null : Number(liquidarMonto);

      const res = await fetchJson<{
        monto_liquidado: number;
        saldo_restante: number;
        metodo: string;
        sesion: { id_sesion: number; estado: string };
      }>(`/api/sesiones/${liquidandoRow.id_sesion}/liquidar`, {
        method: "POST",
        body: JSON.stringify({
          metodo: liquidarMetodo,
          monto: montoNum,
          observaciones: liquidarObs || null,
        }),
      });

      closeLiquidarDialog();
      setSuccess(
        `Pago de ${formatBs(res.monto_liquidado)} registrado (${
          res.metodo
        }). Estado actual: ${res.sesion.estado}.`
      );
      await loadData();
    } catch (err) {
      setCobroError(
        err instanceof Error ? err : new Error("Error al registrar cobro")
      );
    } finally {
      setLiquidandoLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-semibold tracking-tight text-[#1C1917]">
          Agenda
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Filtrar por estado"
            className="flex flex-wrap items-center gap-1.5"
          >
            {ESTADOS_FILTRO.map((item) => {
              const active = estadoFiltro === item;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setEstadoFiltro(item)}
                  className={`min-h-9 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-[#292524] bg-[#292524] text-white"
                      : "border-[#E7E5E4] bg-white text-[#78716C] hover:text-[#1C1917]"
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={openNuevaSesionModal}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#1E3A2F] px-4 py-2 text-sm font-medium text-white hover:bg-[#162C23] shadow-xs transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nueva sesión
          </button>
        </div>
      </div>

      <DbErrorAlert error={error} onClose={() => setError(null)} />
      <SuccessBanner message={success} onClose={() => setSuccess(null)} />

      {/* Tabla sobre v_agenda_cobros */}
      <section
        aria-label="Agenda de sesiones"
        className="rounded-xl border border-[#E7E5E4] bg-white shadow-xs overflow-hidden"
      >
        <div
          tabIndex={0}
          role="region"
          aria-label="Tabla de agenda"
          className="table-wrapper"
        >
          <table className="text-left text-sm">
            <thead className="bg-[#FAFAF9] text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
              <tr>
                <th scope="col" className="border-b border-[#E7E5E4] px-5 py-3">
                  Fecha
                </th>
                <th scope="col" className="border-b border-[#E7E5E4] px-4 py-3">
                  Visita
                </th>
                <th scope="col" className="border-b border-[#E7E5E4] px-4 py-3">
                  Paciente
                </th>
                <th scope="col" className="border-b border-[#E7E5E4] px-4 py-3">
                  Teléfono
                </th>
                <th scope="col" className="border-b border-[#E7E5E4] px-4 py-3">
                  Modalidad
                </th>
                <th scope="col" className="border-b border-[#E7E5E4] px-4 py-3">
                  Estado
                </th>
                <th
                  scope="col"
                  className="border-b border-[#E7E5E4] px-4 py-3 text-right"
                >
                  Cobro (Pagado / Total)
                </th>
                <th
                  scope="col"
                  className="border-b border-[#E7E5E4] px-5 py-3 text-right"
                >
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E4]">
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-8 text-center text-[#78716C]"
                  >
                    Cargando...
                  </td>
                </tr>
              ) : filteredAgenda.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-5 py-8 text-center text-[#78716C]"
                  >
                    No hay sesiones para este filtro.
                  </td>
                </tr>
              ) : (
                filteredAgenda.map((row) => {
                  const pagado = Number(row.pagado_bs);
                  const saldo = Number(row.saldo_pendiente_bs);
                  const esActivaConSaldo =
                    (row.estado === "Reservada" ||
                      row.estado === "Reprogramada") &&
                    saldo > 0;
                  const sinAbono = esActivaConSaldo && pagado === 0;
                  const conSaldoParcial = esActivaConSaldo && pagado > 0;

                  return (
                    <tr key={row.id_sesion} className="hover:bg-[#FAFAF9]">
                      <td className="px-5 py-3.5 whitespace-nowrap text-xs font-medium text-[#1C1917]">
                        {formatFecha(row.fecha_cita)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#78716C]">
                        #{row.numero_visita}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <ClientAvatar name={row.paciente} />
                          <span className="font-medium text-[#1C1917]">
                            {row.paciente}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs tabular-nums text-[#78716C]">
                        {row.telefono}
                      </td>
                      <td className="px-4 py-3.5">
                        <ModalityBadge modalidad={row.modalidad} />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusPill estado={row.estado} />
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap font-mono text-xs tabular-nums">
                        <span
                          className={
                            saldo > 0
                              ? "font-semibold text-amber-700"
                              : "font-medium text-emerald-700"
                          }
                        >
                          {formatBs(row.pagado_bs)}
                        </span>
                        <span className="text-[#78716C]">
                          {" "}
                          / {formatBs(row.coste_sesion_bs)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => void openEditarSesionModal(row)}
                            className="rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F5F5F4] transition-colors"
                          >
                            Atender / Editar
                          </button>

                          {sinAbono ? (
                            <button
                              type="button"
                              onClick={() => openCobroDialog(row, "abono")}
                              className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 transition-colors"
                            >
                              Registrar abono
                            </button>
                          ) : conSaldoParcial ? (
                            <button
                              type="button"
                              onClick={() => openCobroDialog(row, "saldo")}
                              className="rounded-lg bg-[#1E3A2F] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#162C23] transition-colors"
                            >
                              Cobrar saldo
                            </button>
                          ) : row.estado === "Ausente" && saldo > 0 ? (
                            <span className="text-xs text-[#78716C]">
                              Retenido (50%)
                            </span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal 1: + Nueva sesión (Reserva rápida de cita) */}
      <dialog
        ref={nuevaSesionDialogRef}
        aria-labelledby="modal-sesion-title"
        className="m-auto w-full max-w-lg rounded-xl border border-[#E7E5E4] bg-white p-6 text-[#1C1917] shadow-lg"
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#E7E5E4]">
          <div className="flex items-center gap-3">
            <h2 id="modal-sesion-title" className="text-base font-semibold">
              Agendar cita
            </h2>
            {selectedCliente && (
              <span className="rounded-md border border-[#E7E5E4] bg-[#FAFAF9] px-2 py-0.5 font-mono text-xs tabular-nums text-[#57534E]">
                Visita #{selectedCliente.proxima_visita}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={closeNuevaSesionModal}
            aria-label="Cerrar"
            className="rounded p-1 text-[#78716C] hover:bg-[#F5F5F4] hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleCreateSession} className="mt-4 space-y-4">
          <DbErrorAlert
            error={modalError}
            onClose={() => setModalError(null)}
          />

          <div>
            <label
              htmlFor="ses-cliente"
              className="block text-xs font-medium text-[#1C1917] mb-1"
            >
              Paciente *
            </label>
            <select
              id="ses-cliente"
              required
              value={idCliente}
              onChange={(e) =>
                setIdCliente(e.target.value ? Number(e.target.value) : "")
              }
              className="w-full min-h-10 rounded-lg border border-[#E7E5E4] bg-white px-3 py-2 text-sm"
            >
              {clientes.map((c) => (
                <option key={c.id_cliente} value={c.id_cliente}>
                  {c.nombre} {c.apellido} (Visita #{c.proxima_visita})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ses-fecha"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Fecha y hora *
              </label>
              <input
                id="ses-fecha"
                type="datetime-local"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full min-h-10 rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm"
              />
            </div>

            <fieldset>
              <legend className="text-xs font-medium text-[#1C1917] mb-2">
                Modalidad
              </legend>
              <div className="flex gap-4 pt-1">
                {(["Presencial", "Online"] as const).map((mod) => (
                  <label
                    key={mod}
                    className="inline-flex items-center gap-2 text-sm cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="modalidad"
                      value={mod}
                      checked={modalidad === mod}
                      onChange={() => setModalidad(mod)}
                      className="accent-[#1E3A2F]"
                    />
                    <span>{mod}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-[#E7E5E4] bg-[#FAFAF9] p-3">
            <div>
              <label
                htmlFor="ses-coste"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Coste (Bs.) *
              </label>
              <input
                id="ses-coste"
                type="number"
                step="0.01"
                required
                value={coste}
                onChange={(e) => handleCosteChange(e.target.value)}
                className="w-full min-h-9 rounded-lg border border-[#E7E5E4] bg-white px-2.5 font-mono text-sm tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="adelanto-monto"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Adelanto (Bs.)
              </label>
              <input
                id="adelanto-monto"
                type="number"
                step="0.01"
                value={adelantoMonto}
                onChange={(e) => setAdelantoMonto(e.target.value)}
                className="w-full min-h-9 rounded-lg border border-[#E7E5E4] bg-white px-2.5 font-mono text-sm tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="adelanto-metodo"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Método
              </label>
              <select
                id="adelanto-metodo"
                value={adelantoMetodo}
                onChange={(e) =>
                  setAdelantoMetodo(e.target.value as "QR" | "Efectivo")
                }
                className="w-full min-h-9 rounded-lg border border-[#E7E5E4] bg-white px-2.5 text-sm"
              >
                <option value="QR">QR</option>
                <option value="Efectivo">Efectivo</option>
              </select>
            </div>
          </div>

          <fieldset>
            <legend className="text-xs font-medium text-[#1C1917] mb-1.5">
              Interés preliminar (opcional)
            </legend>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto rounded-lg border border-[#E7E5E4] p-2.5">
              {motivos.map((m) => {
                const active = selectedIntereses.includes(m.id_motivo);
                return (
                  <label
                    key={m.id_motivo}
                    className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs cursor-pointer transition-colors ${
                      active
                        ? "border-[#1E3A2F] bg-[#1E3A2F] text-white"
                        : "border-[#E7E5E4] bg-white text-[#57534E] hover:text-[#1C1917]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={active}
                      onChange={() => toggleInteres(m.id_motivo)}
                    />
                    <span>{m.nombre}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={closeNuevaSesionModal}
              className="min-h-10 rounded-lg border border-[#E7E5E4] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#F5F5F4]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-10 rounded-lg bg-[#1E3A2F] px-4 py-2 text-sm font-medium text-white hover:bg-[#162C23] disabled:opacity-50"
            >
              {submitting ? "Reservando..." : "Reservar cita"}
            </button>
          </div>
        </form>
      </dialog>

      {/* Modal 2: Atender / Editar sesión (Atención clínica + pago integrado) */}
      <dialog
        ref={editarSesionDialogRef}
        aria-labelledby="modal-editar-sesion-title"
        className="m-auto w-full max-w-2xl rounded-xl border border-[#E7E5E4] bg-white p-6 text-[#1C1917] shadow-lg"
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#E7E5E4]">
          <div>
            <h2
              id="modal-editar-sesion-title"
              className="text-base font-semibold"
            >
              Atender / Editar sesión
            </h2>
            <p className="mt-0.5 text-xs text-[#78716C]">
              {editPaciente} · Visita #{editVisita}
            </p>
          </div>
          <button
            type="button"
            onClick={closeEditarSesionModal}
            aria-label="Cerrar"
            className="rounded p-1 text-[#78716C] hover:bg-[#F5F5F4] hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSaveEditarSesion} className="mt-4 space-y-4">
          <DbErrorAlert error={editError} onClose={() => setEditError(null)} />

          {editLoading ? (
            <p className="py-8 text-center text-sm text-[#78716C]">
              Cargando datos de la sesión...
            </p>
          ) : (
            <>
              {/* Resumen financiero de la sesión */}
              <div className="grid grid-cols-3 gap-3 rounded-lg border border-[#E7E5E4] bg-[#FAFAF9] px-4 py-3 text-xs">
                <div>
                  <span className="block text-[#78716C]">Coste total</span>
                  <span className="mt-0.5 block font-mono text-sm font-semibold tabular-nums text-[#1C1917]">
                    {formatBs(editCosteNum)}
                  </span>
                </div>
                <div>
                  <span className="block text-[#78716C]">Pagado hasta ahora</span>
                  <span className="mt-0.5 block font-mono text-sm font-semibold tabular-nums text-emerald-700">
                    {formatBs(editPagadoActual)}
                  </span>
                </div>
                <div>
                  <span className="block text-[#78716C]">Saldo pendiente</span>
                  <span
                    className={`mt-0.5 block font-mono text-sm font-semibold tabular-nums ${
                      editSaldoActual > 0 ? "text-amber-700" : "text-emerald-700"
                    }`}
                  >
                    {formatBs(editSaldoActual)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label
                    htmlFor="edit-estado"
                    className="block text-xs font-medium text-[#1C1917] mb-1"
                  >
                    Estado *
                  </label>
                  <select
                    id="edit-estado"
                    value={editEstado}
                    onChange={(e) =>
                      handleEditEstadoChange(
                        e.target.value as
                          | "Reservada"
                          | "Completada"
                          | "Reprogramada"
                          | "Cancelada"
                          | "Ausente"
                      )
                    }
                    className="w-full min-h-10 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-2 text-sm"
                  >
                    <option value="Reservada">Reservada</option>
                    <option value="Completada">Completada</option>
                    <option value="Reprogramada">Reprogramada</option>
                    <option value="Ausente">Ausente</option>
                    <option value="Cancelada">Cancelada</option>
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <label
                    htmlFor="edit-fecha"
                    className="block text-xs font-medium text-[#1C1917] mb-1"
                  >
                    Fecha y hora *
                  </label>
                  <input
                    id="edit-fecha"
                    type="datetime-local"
                    required
                    value={editFecha}
                    onChange={(e) => setEditFecha(e.target.value)}
                    className="w-full min-h-10 rounded-lg border border-[#E7E5E4] px-2.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-coste"
                    className="block text-xs font-medium text-[#1C1917] mb-1"
                  >
                    Coste (Bs.) *
                  </label>
                  <input
                    id="edit-coste"
                    type="number"
                    step="0.01"
                    required
                    value={editCoste}
                    onChange={(e) => setEditCoste(e.target.value)}
                    className="w-full min-h-10 rounded-lg border border-[#E7E5E4] px-2.5 py-2 font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              <fieldset>
                <legend className="text-xs font-medium text-[#1C1917] mb-1.5">
                  Modalidad
                </legend>
                <div className="flex gap-4">
                  {(["Presencial", "Online"] as const).map((mod) => (
                    <label
                      key={mod}
                      className="inline-flex items-center gap-2 text-sm cursor-pointer"
                    >
                      <input
                        type="radio"
                        name="edit_modalidad"
                        value={mod}
                        checked={editModalidad === mod}
                        onChange={() => setEditModalidad(mod)}
                        className="accent-[#1E3A2F]"
                      />
                      <span>{mod}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {/* Sección integrada: Registrar pago en esta sesión */}
              {editSaldoActual > 0 && (
                <fieldset className="rounded-lg border border-[#E7E5E4] bg-[#FAFAF9] p-3.5 space-y-3">
                  <legend className="sr-only">
                    Registrar pago en esta sesión
                  </legend>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1C1917] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editRegistrarPago}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setEditRegistrarPago(checked);
                        if (checked && !editPagoMonto) {
                          setEditPagoMonto(editSaldoActual.toFixed(2));
                        }
                      }}
                      className="h-4 w-4 accent-[#1E3A2F]"
                    />
                    <span>Registrar pago en esta sesión</span>
                  </label>

                  {editRegistrarPago && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="edit-pago-monto"
                          className="block text-xs font-medium text-[#1C1917] mb-1"
                        >
                          Monto a abonar (Bs.)
                        </label>
                        <input
                          id="edit-pago-monto"
                          type="number"
                          step="0.01"
                          value={editPagoMonto}
                          onChange={(e) => setEditPagoMonto(e.target.value)}
                          className="w-full min-h-9 rounded-lg border border-[#E7E5E4] bg-white px-2.5 font-mono text-sm tabular-nums"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="edit-pago-metodo"
                          className="block text-xs font-medium text-[#1C1917] mb-1"
                        >
                          Método de pago
                        </label>
                        <select
                          id="edit-pago-metodo"
                          value={editPagoMetodo}
                          onChange={(e) =>
                            setEditPagoMetodo(
                              e.target.value as "QR" | "Efectivo"
                            )
                          }
                          className="w-full min-h-9 rounded-lg border border-[#E7E5E4] bg-white px-2.5 text-sm"
                        >
                          <option value="QR">QR</option>
                          <option value="Efectivo">Efectivo</option>
                        </select>
                      </div>
                    </div>
                  )}
                </fieldset>
              )}

              <fieldset>
                <legend className="text-xs font-medium text-[#1C1917] mb-1.5">
                  Intereses ({editIntereses.length})
                </legend>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto rounded-lg border border-[#E7E5E4] p-2.5">
                  {motivos.map((m) => {
                    const active = editIntereses.includes(m.id_motivo);
                    return (
                      <label
                        key={m.id_motivo}
                        className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs cursor-pointer transition-colors ${
                          active
                            ? "border-[#1E3A2F] bg-[#1E3A2F] text-white"
                            : "border-[#E7E5E4] bg-white text-[#57534E] hover:text-[#1C1917]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={active}
                          onChange={() => toggleEditInteres(m.id_motivo)}
                        />
                        <span>{m.nombre}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <legend className="text-xs font-medium text-[#1C1917]">
                    Flores utilizadas ({editFlores.length})
                  </legend>
                  <input
                    type="search"
                    value={editFlorFiltro}
                    onChange={(e) => setEditFlorFiltro(e.target.value)}
                    placeholder="Buscar flor..."
                    aria-label="Buscar flor utilizada"
                    className="min-h-8 w-40 rounded-md border border-[#E7E5E4] px-2.5 text-xs"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto rounded-lg border border-[#E7E5E4] bg-[#FAFAF9] p-2.5">
                  {filteredEditFlores.map((f) => {
                    const active = editFlores.includes(f.id_flor);
                    return (
                      <label
                        key={f.id_flor}
                        title={f.descripcion}
                        className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs cursor-pointer transition-colors ${
                          active
                            ? "border-[#1E3A2F] bg-[#1E3A2F] text-white font-medium"
                            : "border-[#E7E5E4] bg-white text-[#57534E] hover:text-[#1C1917]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={active}
                          onChange={() => toggleEditFlor(f.id_flor)}
                        />
                        <span>{f.nombre}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <label
                  htmlFor="edit-obs"
                  className="block text-xs font-medium text-[#1C1917] mb-1"
                >
                  Observaciones breves
                </label>
                <textarea
                  id="edit-obs"
                  rows={2}
                  value={editObservaciones}
                  onChange={(e) => setEditObservaciones(e.target.value)}
                  className="w-full rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm"
                />
              </div>

              {/* Bloque informativo: Productos adquiridos en esta sesión */}
              <div className="rounded-lg border border-[#E7E5E4] bg-[#FAFAF9] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#1C1917]">
                    Productos adquiridos en esta sesión
                  </span>
                  {onIrAVenta &&
                    editIdCliente !== null &&
                    editIdSesion !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          const cId = editIdCliente;
                          const sId = editIdSesion;
                          closeEditarSesionModal();
                          onIrAVenta(cId, sId);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#E7E5E4] bg-white px-2.5 py-1 text-xs font-medium text-[#1C1917] hover:bg-[#F5F5F4] transition-colors"
                      >
                        <ShoppingBag
                          className="h-3.5 w-3.5 text-[#1E3A2F]"
                          aria-hidden="true"
                        />
                        Registrar venta asociada
                      </button>
                    )}
                </div>

                {editVentas.length === 0 ? (
                  <p className="text-xs text-[#78716C]">
                    Sin productos adquiridos en esta sesión.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {editVentas.flatMap((v) =>
                      v.items.map((item) => (
                        <li
                          key={item.id_detalle_venta}
                          className="text-xs text-[#1C1917]"
                        >
                          <span className="font-medium">
                            {item.cantidad > 1 ? `${item.cantidad}× ` : ""}
                            {item.producto}
                          </span>{" "}
                          <span className="font-mono text-[#57534E]">
                            ({formatBs(item.precio_unitario)})
                          </span>
                          {item.flores.length > 0 && (
                            <span className="text-[#57534E]">
                              {" "}
                              — Fórmula:{" "}
                              <span className="font-medium text-[#1C1917]">
                                {item.flores.join(", ")}
                              </span>
                            </span>
                          )}
                        </li>
                      ))
                    )}
                  </ul>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeEditarSesionModal}
                  className="min-h-10 rounded-lg border border-[#E7E5E4] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#F5F5F4]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="min-h-10 rounded-lg bg-[#1E3A2F] px-4 py-2 text-sm font-medium text-white hover:bg-[#162C23] disabled:opacity-50"
                >
                  {editSaving ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </>
          )}
        </form>
      </dialog>

      {/* Modal 3: Registrar abono / Cobrar saldo */}
      <dialog
        ref={liquidarDialogRef}
        aria-labelledby="dialog-liquidar-title"
        className="m-auto w-full max-w-md rounded-xl border border-[#E7E5E4] bg-white p-6 text-[#1C1917] shadow-lg"
      >
        {liquidandoRow && (
          <form onSubmit={handleConfirmLiquidar} className="space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-[#E7E5E4]">
              <div>
                <h2 id="dialog-liquidar-title" className="text-base font-semibold">
                  {cobroModo === "abono"
                    ? "Registrar abono de cita"
                    : "Cobrar saldo pendiente"}
                </h2>
                <p className="mt-0.5 text-xs text-[#78716C]">
                  {liquidandoRow.paciente} · Visita #{liquidandoRow.numero_visita}
                </p>
              </div>
              <button
                type="button"
                onClick={closeLiquidarDialog}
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
              <span className="text-[#78716C]">Saldo pendiente</span>
              <span className="font-mono font-semibold tabular-nums text-amber-700">
                {formatBs(liquidandoRow.saldo_pendiente_bs)}
              </span>
            </div>

            <div>
              <label
                htmlFor="liquidar-monto"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Monto a cobrar (Bs.) *
              </label>
              <input
                id="liquidar-monto"
                type="number"
                step="0.01"
                required
                value={liquidarMonto}
                onChange={(e) => setLiquidarMonto(e.target.value)}
                className="w-full min-h-10 rounded-lg border border-[#E7E5E4] px-3 py-2 font-mono text-sm tabular-nums"
              />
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
                      liquidarMetodo === m
                        ? "border-[#1E3A2F] bg-[#1E3A2F] text-white"
                        : "border-[#E7E5E4] bg-white text-[#57534E]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="liquidar_metodo"
                      value={m}
                      checked={liquidarMetodo === m}
                      onChange={() => setLiquidarMetodo(m)}
                      className="sr-only"
                    />
                    <span>{m}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label
                htmlFor="liquidar-obs"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Nota (opcional)
              </label>
              <input
                id="liquidar-obs"
                type="text"
                value={liquidarObs}
                onChange={(e) => setLiquidarObs(e.target.value)}
                className="w-full min-h-10 rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={closeLiquidarDialog}
                className="min-h-10 rounded-lg border border-[#E7E5E4] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#F5F5F4]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={liquidandoLoading}
                className="min-h-10 rounded-lg bg-[#1E3A2F] px-4 py-2 text-sm font-medium text-white hover:bg-[#162C23] disabled:opacity-50"
              >
                {liquidandoLoading
                  ? "Procesando..."
                  : `Confirmar ${formatBs(liquidarMonto || 0)}`}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
