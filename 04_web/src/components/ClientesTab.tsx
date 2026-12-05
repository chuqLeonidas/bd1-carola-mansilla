"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import type {
  Ciudad,
  ClienteHistorial,
  ClienteListado,
  Pais,
  Zona,
} from "@/types/db";
import { DbApiError, fetchJson, formatBs, formatFecha } from "@/lib/api-client";
import { DbErrorAlert, SuccessBanner } from "@/components/Alerts";
import { ClientAvatar, ModalityBadge, StatusPill } from "@/components/UiBadges";

export function ClientesTab() {
  const [clientes, setClientes] = useState<ClienteListado[]>([]);
  const [paises, setPaises] = useState<Pais[]>([]);
  const [ciudades, setCiudades] = useState<Ciudad[]>([]);
  const [zonas, setZonas] = useState<Zona[]>([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState<DbApiError | Error | null>(null);
  const [modalError, setModalError] = useState<DbApiError | Error | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const modalRef = useRef<HTMLDialogElement>(null);
  const drawerRef = useRef<HTMLDialogElement>(null);

  // Drawer historial state
  const [historial, setHistorial] = useState<ClienteHistorial | null>(null);
  const [historialLoading, setHistorialLoading] = useState(false);
  const [historialError, setHistorialError] = useState<
    DbApiError | Error | null
  >(null);

  // Drawer inline edit state
  const [editingCliente, setEditingCliente] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editNombre, setEditNombre] = useState("");
  const [editApellido, setEditApellido] = useState("");
  const [editTelefono, setEditTelefono] = useState("");
  const [editFechaNacimiento, setEditFechaNacimiento] = useState("");
  const [editCorreo, setEditCorreo] = useState("");
  const [editProfesion, setEditProfesion] = useState("");
  const [editDireccion, setEditDireccion] = useState("");
  const [editPaisId, setEditPaisId] = useState<number | "">("");
  const [editCiudadId, setEditCiudadId] = useState<number | "">("");
  const [editZonaId, setEditZonaId] = useState<number | "">("");

  // Form state
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [telefono, setTelefono] = useState("");
  const [fechaNacimiento, setFechaNacimiento] = useState("");
  const [correo, setCorreo] = useState("");
  const [profesion, setProfesion] = useState("");
  const [direccion, setDireccion] = useState("");

  const [selectedPaisId, setSelectedPaisId] = useState<number | "">("");
  const [selectedCiudadId, setSelectedCiudadId] = useState<number | "">("");
  const [selectedZonaId, setSelectedZonaId] = useState<number | "">("");

  const loadClientes = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await fetchJson<{ clientes: ClienteListado[] }>(
        `/api/clientes?q=${encodeURIComponent(q)}`
      );
      setClientes(res.clientes);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Error cargando clientes"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchJson<{ paises: Pais[]; ciudades: Ciudad[]; zonas: Zona[] }>(
        "/api/ubicaciones"
      ),
      fetchJson<{ clientes: ClienteListado[] }>("/api/clientes?q="),
    ])
      .then(([ubRes, cliRes]) => {
        if (!active) return;
        setPaises(ubRes.paises);
        setCiudades(ubRes.ciudades);
        setZonas(ubRes.zonas);
        if (ubRes.paises.length > 0) {
          const firstPais = ubRes.paises[0].id_pais;
          setSelectedPaisId(firstPais);
          const firstCiudad = ubRes.ciudades.find(
            (c) => c.id_pais === firstPais
          );
          if (firstCiudad) {
            setSelectedCiudadId(firstCiudad.id_ciudad);
            const cityZones = ubRes.zonas.filter(
              (z) => z.id_ciudad === firstCiudad.id_ciudad
            );
            const sinZona = cityZones.find((z) => z.nombre === "Sin Zona");
            setSelectedZonaId(sinZona?.id_zona ?? cityZones[0]?.id_zona ?? "");
          }
        }
        setClientes(cliRes.clientes);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err : new Error("Error cargando clientes")
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredCiudades = useMemo(
    () => ciudades.filter((c) => c.id_pais === selectedPaisId),
    [ciudades, selectedPaisId]
  );

  const filteredZonas = useMemo(
    () => zonas.filter((z) => z.id_ciudad === selectedCiudadId),
    [zonas, selectedCiudadId]
  );

  const editFilteredCiudades = useMemo(
    () => ciudades.filter((c) => c.id_pais === editPaisId),
    [ciudades, editPaisId]
  );

  const editFilteredZonas = useMemo(
    () => zonas.filter((z) => z.id_ciudad === editCiudadId),
    [zonas, editCiudadId]
  );

  const handleEditPaisChange = (paisIdRaw: string) => {
    const paisId = paisIdRaw ? Number(paisIdRaw) : "";
    setEditPaisId(paisId);
    if (paisId === "") {
      setEditCiudadId("");
      setEditZonaId("");
      return;
    }
    const nextCiudades = ciudades.filter((c) => c.id_pais === paisId);
    const firstCiudad = nextCiudades[0];
    if (firstCiudad) {
      setEditCiudadId(firstCiudad.id_ciudad);
      const nextZonas = zonas.filter(
        (z) => z.id_ciudad === firstCiudad.id_ciudad
      );
      const sinZona = nextZonas.find((z) => z.nombre === "Sin Zona");
      setEditZonaId(sinZona?.id_zona ?? nextZonas[0]?.id_zona ?? "");
    } else {
      setEditCiudadId("");
      setEditZonaId("");
    }
  };

  const handleEditCiudadChange = (ciudadIdRaw: string) => {
    const ciudadId = ciudadIdRaw ? Number(ciudadIdRaw) : "";
    setEditCiudadId(ciudadId);
    if (ciudadId === "") {
      setEditZonaId("");
      return;
    }
    const nextZonas = zonas.filter((z) => z.id_ciudad === ciudadId);
    const sinZona = nextZonas.find((z) => z.nombre === "Sin Zona");
    setEditZonaId(sinZona?.id_zona ?? nextZonas[0]?.id_zona ?? "");
  };

  const handlePaisChange = (paisIdRaw: string) => {
    const paisId = paisIdRaw ? Number(paisIdRaw) : "";
    setSelectedPaisId(paisId);
    if (paisId === "") {
      setSelectedCiudadId("");
      setSelectedZonaId("");
      return;
    }
    const nextCiudades = ciudades.filter((c) => c.id_pais === paisId);
    const firstCiudad = nextCiudades[0];
    if (firstCiudad) {
      setSelectedCiudadId(firstCiudad.id_ciudad);
      const nextZonas = zonas.filter(
        (z) => z.id_ciudad === firstCiudad.id_ciudad
      );
      const sinZona = nextZonas.find((z) => z.nombre === "Sin Zona");
      setSelectedZonaId(sinZona?.id_zona ?? nextZonas[0]?.id_zona ?? "");
    } else {
      setSelectedCiudadId("");
      setSelectedZonaId("");
    }
  };

  const handleCiudadChange = (ciudadIdRaw: string) => {
    const ciudadId = ciudadIdRaw ? Number(ciudadIdRaw) : "";
    setSelectedCiudadId(ciudadId);
    if (ciudadId === "") {
      setSelectedZonaId("");
      return;
    }
    const nextZonas = zonas.filter((z) => z.id_ciudad === ciudadId);
    const sinZona = nextZonas.find((z) => z.nombre === "Sin Zona");
    setSelectedZonaId(sinZona?.id_zona ?? nextZonas[0]?.id_zona ?? "");
  };

  const openModal = () => {
    setModalError(null);
    modalRef.current?.showModal();
  };

  const closeModal = () => {
    modalRef.current?.close();
    setModalError(null);
  };

  const openHistorialDrawer = async (idCliente: number) => {
    setHistorial(null);
    setHistorialError(null);
    setEditingCliente(false);
    setHistorialLoading(true);
    drawerRef.current?.showModal();

    try {
      const res = await fetchJson<ClienteHistorial>(
        `/api/clientes/${idCliente}/historial`
      );
      setHistorial(res);
    } catch (err) {
      setHistorialError(
        err instanceof Error ? err : new Error("Error cargando historial")
      );
    } finally {
      setHistorialLoading(false);
    }
  };

  const closeHistorialDrawer = () => {
    drawerRef.current?.close();
    setHistorial(null);
    setHistorialError(null);
    setEditingCliente(false);
  };

  const startEditingCliente = () => {
    if (!historial) return;
    setHistorialError(null);
    setEditNombre(historial.cliente.nombre);
    setEditApellido(historial.cliente.apellido);
    setEditTelefono(historial.cliente.telefono);
    setEditFechaNacimiento(
      historial.cliente.fecha_nacimiento
        ? historial.cliente.fecha_nacimiento.slice(0, 10)
        : ""
    );
    setEditCorreo(historial.cliente.correo ?? "");
    setEditProfesion(historial.cliente.profesion ?? "");
    setEditDireccion(historial.cliente.direccion ?? "");
    setEditPaisId(historial.cliente.id_pais);
    setEditCiudadId(historial.cliente.id_ciudad);
    setEditZonaId(historial.cliente.id_zona);
    setEditingCliente(true);
  };

  const handleSaveEditCliente = async (e: FormEvent) => {
    e.preventDefault();
    if (!historial) return;
    setEditSaving(true);
    setHistorialError(null);

    try {
      await fetchJson(`/api/clientes/${historial.cliente.id_cliente}`, {
        method: "PATCH",
        body: JSON.stringify({
          nombre: editNombre,
          apellido: editApellido,
          telefono: editTelefono,
          fecha_nacimiento: editFechaNacimiento || null,
          correo: editCorreo || null,
          profesion: editProfesion || null,
          direccion: editDireccion || null,
          id_zona: editZonaId === "" ? null : editZonaId,
        }),
      });

      const refreshed = await fetchJson<ClienteHistorial>(
        `/api/clientes/${historial.cliente.id_cliente}/historial`
      );
      setHistorial(refreshed);
      setEditingCliente(false);
      setSuccess(
        `Datos de ${refreshed.cliente.nombre} ${refreshed.cliente.apellido} actualizados.`
      );
      await loadClientes(searchQuery);
    } catch (err) {
      setHistorialError(
        err instanceof Error ? err : new Error("Error al actualizar cliente")
      );
    } finally {
      setEditSaving(false);
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    void loadClientes(searchQuery);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setModalError(null);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetchJson<{
        cliente: { id_cliente: number; nombre: string; apellido: string };
      }>("/api/clientes", {
        method: "POST",
        body: JSON.stringify({
          nombre,
          apellido,
          telefono,
          fecha_nacimiento: fechaNacimiento || null,
          correo: correo || null,
          profesion: profesion || null,
          direccion: direccion || null,
          id_zona: selectedZonaId === "" ? null : selectedZonaId,
        }),
      });

      setNombre("");
      setApellido("");
      setTelefono("");
      setFechaNacimiento("");
      setCorreo("");
      setProfesion("");
      setDireccion("");
      closeModal();
      setSuccess(
        `Cliente registrado: ${res.cliente.nombre} ${res.cliente.apellido}.`
      );
      await loadClientes(searchQuery);
    } catch (err) {
      setModalError(
        err instanceof Error ? err : new Error("Error al registrar cliente")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (cliente: ClienteListado) => {
    setDeletingId(cliente.id_cliente);
    setError(null);
    setSuccess(null);

    try {
      await fetchJson(`/api/clientes/${cliente.id_cliente}`, {
        method: "DELETE",
      });
      setSuccess(`Cliente ${cliente.nombre} ${cliente.apellido} eliminado.`);
      await loadClientes(searchQuery);
    } catch (err) {
      setError(
        err instanceof Error ? err : new Error("Error al eliminar cliente")
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-xl font-semibold tracking-tight text-[#1C1917]">
          Clientes
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <search>
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <label htmlFor="buscar-cliente" className="sr-only">
                Buscar por nombre o teléfono
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
                  aria-hidden="true"
                />
                <input
                  id="buscar-cliente"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchQuery(val);
                    if (val === "") void loadClientes("");
                  }}
                  placeholder="Buscar nombre o teléfono..."
                  className="min-h-10 w-56 sm:w-64 rounded-lg border border-[#E7E5E4] bg-white pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-[#78716C] shadow-xs"
                />
              </div>
              <button
                type="submit"
                className="min-h-10 rounded-lg border border-[#E7E5E4] bg-white px-3.5 text-sm font-medium text-[#1C1917] hover:bg-[#FAFAF9] shadow-xs transition-colors"
              >
                Buscar
              </button>
            </form>
          </search>

          <button
            type="button"
            onClick={openModal}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#1E3A2F] px-4 py-2 text-sm font-medium text-white hover:bg-[#162C23] shadow-xs transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nuevo cliente
          </button>
        </div>
      </div>

      <DbErrorAlert error={error} onClose={() => setError(null)} />
      <SuccessBanner message={success} onClose={() => setSuccess(null)} />

      {/* Tabla limpia con filas clickeables */}
      <section
        aria-label="Listado de clientes"
        className="rounded-xl border border-[#E7E5E4] bg-white shadow-xs overflow-hidden"
      >
        <div
          tabIndex={0}
          role="region"
          aria-label="Tabla de clientes"
          className="table-wrapper"
        >
          <table className="text-left text-sm">
            <thead className="bg-[#FAFAF9] text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
              <tr>
                <th scope="col" className="border-b border-[#E7E5E4] px-5 py-3">
                  Cliente
                </th>
                <th scope="col" className="border-b border-[#E7E5E4] px-4 py-3">
                  Teléfono
                </th>
                <th scope="col" className="border-b border-[#E7E5E4] px-4 py-3">
                  Ubicación (Ciudad · Zona)
                </th>
                <th scope="col" className="border-b border-[#E7E5E4] px-4 py-3">
                  Correo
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
                    colSpan={5}
                    className="px-5 py-8 text-center text-[#78716C]"
                  >
                    Cargando...
                  </td>
                </tr>
              ) : clientes.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-[#78716C]"
                  >
                    No se encontraron clientes.
                  </td>
                </tr>
              ) : (
                clientes.map((c) => {
                  const nombreCompleto = `${c.nombre} ${c.apellido}`;
                  return (
                    <tr
                      key={c.id_cliente}
                      onClick={() => void openHistorialDrawer(c.id_cliente)}
                      className="cursor-pointer hover:bg-[#FAFAF9] transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <ClientAvatar name={nombreCompleto} />
                          <div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void openHistorialDrawer(c.id_cliente);
                              }}
                              className="text-left font-medium text-[#1C1917] hover:underline"
                            >
                              {nombreCompleto}
                            </button>
                            {c.profesion && (
                              <span className="block text-xs text-[#78716C]">
                                {c.profesion}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-mono text-xs tabular-nums text-[#1C1917]">
                        {c.telefono}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#1C1917]">
                        {c.ciudad} ·{" "}
                        <span className="text-[#78716C]">{c.zona}</span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#78716C]">
                        {c.correo ?? "—"}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDelete(c);
                          }}
                          disabled={deletingId === c.id_cliente}
                          className="rounded-md px-2.5 py-1 text-xs font-medium text-[#78716C] hover:bg-red-50 hover:text-red-700 disabled:opacity-50 transition-colors"
                        >
                          {deletingId === c.id_cliente
                            ? "Eliminando..."
                            : "Eliminar"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Drawer lateral derecho: Ficha detallada del cliente */}
      <dialog
        ref={drawerRef}
        aria-labelledby="drawer-cliente-title"
        onClick={(e) => {
          if (e.target === drawerRef.current) closeHistorialDrawer();
        }}
        className="ml-auto mr-0 my-0 h-full max-h-none w-full max-w-2xl border-l border-[#E7E5E4] bg-white p-0 text-[#1C1917] shadow-xl"
      >
        <div className="flex h-full flex-col">
          {/* Cabecera fija del drawer */}
          <div className="flex items-start justify-between gap-4 border-b border-[#E7E5E4] bg-[#FAFAF9] px-6 py-5">
            {historial ? (
              <div className="flex items-start gap-3.5">
                <ClientAvatar
                  name={`${historial.cliente.nombre} ${historial.cliente.apellido}`}
                />
                <div>
                  <h2
                    id="drawer-cliente-title"
                    className="text-lg font-semibold tracking-tight text-[#1C1917]"
                  >
                    {historial.cliente.nombre} {historial.cliente.apellido}
                  </h2>
                  {historial.cliente.profesion && (
                    <p className="text-xs text-[#78716C]">
                      {historial.cliente.profesion}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <h2
                id="drawer-cliente-title"
                className="text-base font-semibold text-[#1C1917]"
              >
                Ficha del cliente
              </h2>
            )}

            <button
              type="button"
              onClick={closeHistorialDrawer}
              aria-label="Cerrar ficha"
              className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#E7E5E4]/60 hover:text-[#1C1917] transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Cuerpo desplazable */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
            <DbErrorAlert
              error={historialError}
              onClose={() => setHistorialError(null)}
            />

            {historialLoading ? (
              <p className="py-10 text-center text-sm text-[#78716C]">
                Cargando historial...
              </p>
            ) : (
              historial && (
                <>
                  {/* Datos de contacto y total gastado */}
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2 rounded-xl border border-[#E7E5E4] bg-white p-4">
                      {editingCliente ? (
                        <form
                          onSubmit={handleSaveEditCliente}
                          className="space-y-3"
                        >
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label
                                htmlFor="edit-cli-nombre"
                                className="block text-[11px] font-medium text-[#1C1917] mb-1"
                              >
                                Nombre *
                              </label>
                              <input
                                id="edit-cli-nombre"
                                type="text"
                                required
                                value={editNombre}
                                onChange={(e) => setEditNombre(e.target.value)}
                                className="w-full min-h-9 rounded-lg border border-[#E7E5E4] px-2.5 text-xs"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="edit-cli-apellido"
                                className="block text-[11px] font-medium text-[#1C1917] mb-1"
                              >
                                Apellido *
                              </label>
                              <input
                                id="edit-cli-apellido"
                                type="text"
                                required
                                value={editApellido}
                                onChange={(e) =>
                                  setEditApellido(e.target.value)
                                }
                                className="w-full min-h-9 rounded-lg border border-[#E7E5E4] px-2.5 text-xs"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label
                                htmlFor="edit-cli-tel"
                                className="block text-[11px] font-medium text-[#1C1917] mb-1"
                              >
                                Teléfono *
                              </label>
                              <input
                                id="edit-cli-tel"
                                type="tel"
                                required
                                value={editTelefono}
                                onChange={(e) =>
                                  setEditTelefono(e.target.value)
                                }
                                className="w-full min-h-9 rounded-lg border border-[#E7E5E4] px-2.5 text-xs font-mono"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="edit-cli-fecha"
                                className="block text-[11px] font-medium text-[#1C1917] mb-1"
                              >
                                Fecha nacimiento
                              </label>
                              <input
                                id="edit-cli-fecha"
                                type="date"
                                value={editFechaNacimiento}
                                onChange={(e) =>
                                  setEditFechaNacimiento(e.target.value)
                                }
                                className="w-full min-h-9 rounded-lg border border-[#E7E5E4] px-2.5 text-xs"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label
                                htmlFor="edit-cli-correo"
                                className="block text-[11px] font-medium text-[#1C1917] mb-1"
                              >
                                Correo
                              </label>
                              <input
                                id="edit-cli-correo"
                                type="text"
                                inputMode="email"
                                value={editCorreo}
                                onChange={(e) => setEditCorreo(e.target.value)}
                                className="w-full min-h-9 rounded-lg border border-[#E7E5E4] px-2.5 text-xs"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="edit-cli-profesion"
                                className="block text-[11px] font-medium text-[#1C1917] mb-1"
                              >
                                Profesión
                              </label>
                              <input
                                id="edit-cli-profesion"
                                type="text"
                                value={editProfesion}
                                onChange={(e) =>
                                  setEditProfesion(e.target.value)
                                }
                                className="w-full min-h-9 rounded-lg border border-[#E7E5E4] px-2.5 text-xs"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label
                                htmlFor="edit-cli-pais"
                                className="block text-[11px] font-medium text-[#1C1917] mb-1"
                              >
                                País
                              </label>
                              <select
                                id="edit-cli-pais"
                                value={editPaisId}
                                onChange={(e) =>
                                  handleEditPaisChange(e.target.value)
                                }
                                className="w-full min-h-9 rounded-lg border border-[#E7E5E4] bg-white px-2 text-xs"
                              >
                                {paises.map((p) => (
                                  <option key={p.id_pais} value={p.id_pais}>
                                    {p.nombre}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label
                                htmlFor="edit-cli-ciudad"
                                className="block text-[11px] font-medium text-[#1C1917] mb-1"
                              >
                                Ciudad
                              </label>
                              <select
                                id="edit-cli-ciudad"
                                value={editCiudadId}
                                onChange={(e) =>
                                  handleEditCiudadChange(e.target.value)
                                }
                                className="w-full min-h-9 rounded-lg border border-[#E7E5E4] bg-white px-2 text-xs"
                              >
                                {editFilteredCiudades.map((c) => (
                                  <option key={c.id_ciudad} value={c.id_ciudad}>
                                    {c.nombre}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label
                                htmlFor="edit-cli-zona"
                                className="block text-[11px] font-medium text-[#1C1917] mb-1"
                              >
                                Zona
                              </label>
                              <select
                                id="edit-cli-zona"
                                value={editZonaId}
                                onChange={(e) =>
                                  setEditZonaId(
                                    e.target.value
                                      ? Number(e.target.value)
                                      : ""
                                  )
                                }
                                className="w-full min-h-9 rounded-lg border border-[#E7E5E4] bg-white px-2 text-xs"
                              >
                                {editFilteredZonas.map((z) => (
                                  <option key={z.id_zona} value={z.id_zona}>
                                    {z.nombre}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="edit-cli-dir"
                              className="block text-[11px] font-medium text-[#1C1917] mb-1"
                            >
                              Dirección
                            </label>
                            <input
                              id="edit-cli-dir"
                              type="text"
                              value={editDireccion}
                              onChange={(e) => setEditDireccion(e.target.value)}
                              className="w-full min-h-9 rounded-lg border border-[#E7E5E4] px-2.5 text-xs"
                            />
                          </div>

                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingCliente(false)}
                              className="min-h-8 rounded-lg border border-[#E7E5E4] bg-white px-3 text-xs font-medium text-[#1C1917] hover:bg-[#F5F5F4]"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              disabled={editSaving}
                              className="min-h-8 rounded-lg bg-[#1E3A2F] px-3 text-xs font-medium text-white hover:bg-[#162C23] disabled:opacity-50"
                            >
                              {editSaving ? "Guardando..." : "Guardar cambios"}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="space-y-2 text-xs text-[#57534E]">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Phone
                                className="h-3.5 w-3.5 text-[#78716C]"
                                aria-hidden="true"
                              />
                              <span className="font-mono text-[#1C1917]">
                                {historial.cliente.telefono}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={startEditingCliente}
                              className="inline-flex items-center gap-1 rounded-md border border-[#E7E5E4] bg-[#FAFAF9] px-2 py-1 text-[11px] font-medium text-[#1C1917] hover:bg-[#F5F5F4] transition-colors"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              Editar datos
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <Mail
                              className="h-3.5 w-3.5 text-[#78716C]"
                              aria-hidden="true"
                            />
                            <span>
                              {historial.cliente.correo ?? "Sin correo"}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin
                              className="h-3.5 w-3.5 text-[#78716C]"
                              aria-hidden="true"
                            />
                            <span>
                              {historial.cliente.pais} ·{" "}
                              {historial.cliente.ciudad} ·{" "}
                              {historial.cliente.zona}
                              {historial.cliente.direccion
                                ? ` (${historial.cliente.direccion})`
                                : ""}
                            </span>
                          </div>
                          {historial.cliente.fecha_nacimiento && (
                            <div className="flex items-center gap-2">
                              <Calendar
                                className="h-3.5 w-3.5 text-[#78716C]"
                                aria-hidden="true"
                              />
                              <span>
                                Nacimiento:{" "}
                                {formatFecha(historial.cliente.fecha_nacimiento)}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-[#E7E5E4] bg-[#FAFAF9] p-4 flex flex-col justify-between">
                      <span className="text-xs font-medium text-[#78716C]">
                        Total gastado
                      </span>
                      <span className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#1E3A2F]">
                        {formatBs(historial.totalGastado)}
                      </span>
                      <span className="mt-1 text-[11px] text-[#78716C]">
                        {historial.sesiones.length} sesiones ·{" "}
                        {historial.ventas.length} compras
                      </span>
                    </div>
                  </div>

                  {/* Bloque 1: Historial de Sesiones */}
                  <section
                    aria-labelledby="hist-sesiones-heading"
                    className="space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h3
                        id="hist-sesiones-heading"
                        className="text-sm font-semibold text-[#1C1917]"
                      >
                        Historial de Sesiones
                      </h3>
                      <span className="font-mono text-xs text-[#78716C]">
                        {historial.sesiones.length}
                      </span>
                    </div>

                    {historial.sesiones.length === 0 ? (
                      <div className="rounded-xl border border-[#E7E5E4] bg-[#FAFAF9] px-4 py-6 text-center text-xs text-[#78716C]">
                        Sin sesiones registradas.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {historial.sesiones.map((s) => (
                          <article
                            key={s.id_sesion}
                            className="rounded-xl border border-[#E7E5E4] bg-white p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs font-semibold text-[#1C1917]">
                                  Visita #{s.numero_visita}
                                </span>
                                <span className="text-xs text-[#78716C]">
                                  {formatFecha(s.fecha)}
                                </span>
                                <ModalityBadge modalidad={s.modalidad} />
                                <StatusPill estado={s.estado} />
                              </div>

                              <span className="font-mono text-xs tabular-nums text-[#44403C]">
                                Pagado{" "}
                                <strong className="font-semibold text-[#1C1917]">
                                  {formatBs(s.pagado_bs)}
                                </strong>{" "}
                                / {formatBs(s.coste)}
                              </span>
                            </div>

                            {s.observaciones && (
                              <p className="text-xs leading-relaxed text-[#57534E]">
                                {s.observaciones}
                              </p>
                            )}

                            {(s.motivos.length > 0 || s.flores.length > 0) && (
                              <div className="flex flex-wrap gap-4 pt-1">
                                {s.motivos.length > 0 && (
                                  <div className="space-y-1">
                                    <span className="block text-[11px] font-medium uppercase tracking-wider text-[#78716C]">
                                      Intereses
                                    </span>
                                    <div className="flex flex-wrap gap-1">
                                      {s.motivos.map((m) => (
                                        <span
                                          key={m}
                                          className="rounded-md border border-[#E7E5E4] bg-[#FAFAF9] px-2 py-0.5 text-xs text-[#44403C]"
                                        >
                                          {m}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {s.flores.length > 0 && (
                                  <div className="space-y-1">
                                    <span className="block text-[11px] font-medium uppercase tracking-wider text-[#78716C]">
                                      Flores utilizadas
                                    </span>
                                    <div className="flex flex-wrap gap-1">
                                      {s.flores.map((f) => (
                                        <span
                                          key={f}
                                          className="rounded-md border border-emerald-200 bg-emerald-50/70 px-2 py-0.5 text-xs font-medium text-emerald-900"
                                        >
                                          {f}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Productos adquiridos en esta sesión */}
                            <div className="pt-2 border-t border-[#F5F5F4] space-y-1.5">
                              <span className="block text-[11px] font-medium uppercase tracking-wider text-[#78716C]">
                                Productos adquiridos en esta sesión
                              </span>
                              {s.ventas.length === 0 ? (
                                <p className="text-xs text-[#78716C]">
                                  Sin productos adquiridos en esta sesión
                                </p>
                              ) : (
                                <ul className="space-y-1.5">
                                  {s.ventas.flatMap((v) =>
                                    v.items.map((item) => (
                                      <li
                                        key={item.id_detalle_venta}
                                        className="text-xs text-[#1C1917]"
                                      >
                                        <span className="font-medium">
                                          {item.cantidad > 1
                                            ? `${item.cantidad}× `
                                            : ""}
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
                          </article>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Bloque 2: Historial de Compras y Frascos */}
                  <section
                    aria-labelledby="hist-compras-heading"
                    className="space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h3
                        id="hist-compras-heading"
                        className="text-sm font-semibold text-[#1C1917]"
                      >
                        Historial de Compras y Frascos
                      </h3>
                      <span className="font-mono text-xs text-[#78716C]">
                        {historial.ventas.length}
                      </span>
                    </div>

                    {historial.ventas.length === 0 ? (
                      <div className="rounded-xl border border-[#E7E5E4] bg-[#FAFAF9] px-4 py-6 text-center text-xs text-[#78716C]">
                        Sin compras registradas.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {historial.ventas.map((v) => (
                          <article
                            key={v.id_venta}
                            className="rounded-xl border border-[#E7E5E4] bg-white p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F5F5F4]">
                              <div className="flex flex-wrap items-center gap-2">
                                <ShoppingBag
                                  className="h-3.5 w-3.5 text-[#78716C]"
                                  aria-hidden="true"
                                />
                                <span className="font-mono text-xs font-semibold text-[#1C1917]">
                                  Venta #{v.id_venta}
                                </span>
                                <span className="text-xs text-[#78716C]">
                                  {formatFecha(v.fecha)}
                                </span>
                                <span className="rounded border border-[#E7E5E4] bg-[#FAFAF9] px-2 py-0.5 text-[11px] font-medium text-[#57534E]">
                                  {v.id_sesion !== null
                                    ? `Sesión #${v.sesion_numero_visita ?? v.id_sesion}`
                                    : "Compra directa"}
                                </span>
                              </div>

                              <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                                {v.metodo_pago && (
                                  <span className="text-[#78716C]">
                                    {v.metodo_pago}
                                  </span>
                                )}
                                <span className="font-semibold text-[#1C1917]">
                                  {formatBs(v.total)}
                                </span>
                              </div>
                            </div>

                            <div className="space-y-2.5">
                              {v.items.map((item) => (
                                <div
                                  key={item.id_detalle_venta}
                                  className="space-y-1.5"
                                >
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="font-medium text-[#1C1917]">
                                      {item.cantidad}× {item.producto}
                                    </span>
                                    <span className="font-mono tabular-nums text-[#78716C]">
                                      {formatBs(item.precio_unitario)} c/u
                                    </span>
                                  </div>

                                  {item.flores.length > 0 && (
                                    <div className="flex flex-wrap gap-1 pl-2">
                                      {item.flores.map((flor) => (
                                        <span
                                          key={flor}
                                          className="rounded-md border border-[#E7E5E4] bg-[#FAFAF9] px-2 py-0.5 text-[11px] font-medium text-[#44403C]"
                                        >
                                          {flor}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>
                </>
              )
            )}
          </div>
        </div>
      </dialog>

      {/* Modal Nuevo Cliente */}
      <dialog
        ref={modalRef}
        aria-labelledby="modal-cliente-title"
        className="m-auto w-full max-w-lg rounded-xl border border-[#E7E5E4] bg-white p-6 text-[#1C1917] shadow-lg"
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#E7E5E4]">
          <h2 id="modal-cliente-title" className="text-base font-semibold">
            Nuevo cliente
          </h2>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Cerrar"
            className="rounded p-1 text-[#78716C] hover:bg-[#F5F5F4] hover:text-[#1C1917]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="mt-4 space-y-4">
          <DbErrorAlert
            error={modalError}
            onClose={() => setModalError(null)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cli-nombre"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Nombre *
              </label>
              <input
                id="cli-nombre"
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full min-h-10 rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="cli-apellido"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Apellido *
              </label>
              <input
                id="cli-apellido"
                type="text"
                required
                value={apellido}
                onChange={(e) => setApellido(e.target.value)}
                className="w-full min-h-10 rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cli-telefono"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Teléfono *
              </label>
              <input
                id="cli-telefono"
                type="tel"
                required
                autoComplete="tel"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                className="w-full min-h-10 rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="cli-fecha"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Fecha de nacimiento
              </label>
              <input
                id="cli-fecha"
                type="date"
                value={fechaNacimiento}
                onChange={(e) => setFechaNacimiento(e.target.value)}
                className="w-full min-h-10 rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cli-correo"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Correo
              </label>
              <input
                id="cli-correo"
                type="text"
                inputMode="email"
                autoComplete="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                className="w-full min-h-10 rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="cli-profesion"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Profesión
              </label>
              <input
                id="cli-profesion"
                type="text"
                value={profesion}
                onChange={(e) => setProfesion(e.target.value)}
                className="w-full min-h-10 rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="cli-pais"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                País
              </label>
              <select
                id="cli-pais"
                value={selectedPaisId}
                onChange={(e) => handlePaisChange(e.target.value)}
                className="w-full min-h-10 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-2 text-sm"
              >
                {paises.map((p) => (
                  <option key={p.id_pais} value={p.id_pais}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="cli-ciudad"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Ciudad
              </label>
              <select
                id="cli-ciudad"
                value={selectedCiudadId}
                onChange={(e) => handleCiudadChange(e.target.value)}
                className="w-full min-h-10 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-2 text-sm"
              >
                {filteredCiudades.map((c) => (
                  <option key={c.id_ciudad} value={c.id_ciudad}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="cli-zona"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Zona *
              </label>
              <select
                id="cli-zona"
                required
                value={selectedZonaId}
                onChange={(e) =>
                  setSelectedZonaId(e.target.value ? Number(e.target.value) : "")
                }
                className="w-full min-h-10 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-2 text-sm"
              >
                {filteredZonas.map((z) => (
                  <option key={z.id_zona} value={z.id_zona}>
                    {z.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="cli-direccion"
              className="block text-xs font-medium text-[#1C1917] mb-1"
            >
              Dirección
            </label>
            <input
              id="cli-direccion"
              type="text"
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              className="w-full min-h-10 rounded-lg border border-[#E7E5E4] px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="min-h-10 rounded-lg border border-[#E7E5E4] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#F5F5F4]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-10 rounded-lg bg-[#1E3A2F] px-4 py-2 text-sm font-medium text-white hover:bg-[#162C23] disabled:opacity-50"
            >
              {submitting ? "Guardando..." : "Guardar cliente"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
