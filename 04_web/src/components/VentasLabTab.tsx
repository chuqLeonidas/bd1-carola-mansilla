"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  FlorBach,
  FormulaFrascoRow,
  Producto,
  SesionClienteResumen,
} from "@/types/db";
import { DbApiError, fetchJson, formatBs, formatFecha } from "@/lib/api-client";
import { DbErrorAlert, SuccessBanner } from "@/components/Alerts";
import { ClientAvatar } from "@/components/UiBadges";

interface ClienteSimple {
  id_cliente: number;
  nombre: string;
  apellido: string;
  telefono: string;
}

interface VentaItemState {
  key: number;
  id_producto: number | "";
  cantidad: string;
  precio_unitario: string;
  flores: number[];
  florFiltro: string;
}

interface VentasLabTabProps {
  initialPreset?: {
    id_cliente: number;
    id_sesion: number;
  } | null;
}

export function VentasLabTab({ initialPreset = null }: VentasLabTabProps) {
  const [formulas, setFormulas] = useState<FormulaFrascoRow[]>([]);
  const [clientes, setClientes] = useState<ClienteSimple[]>([]);
  const [sesiones, setSesiones] = useState<SesionClienteResumen[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [flores, setFlores] = useState<FlorBach[]>([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<DbApiError | Error | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Form state
  const [idCliente, setIdCliente] = useState<number | "">(
    initialPreset?.id_cliente ?? ""
  );
  const [idSesion, setIdSesion] = useState<number | "">(
    initialPreset?.id_sesion ?? ""
  );
  const [metodo, setMetodo] = useState<"QR" | "Efectivo">("QR");
  const [nextItemKey, setNextItemKey] = useState(2);
  const [items, setItems] = useState<VentaItemState[]>([
    {
      key: 1,
      id_producto: "",
      cantidad: "1",
      precio_unitario: "150.00",
      flores: [],
      florFiltro: "",
    },
  ]);

  const fetchVentasData = useCallback(async () => {
    const [ventasRes, catRes] = await Promise.all([
      fetchJson<{ formulas: FormulaFrascoRow[] }>("/api/ventas"),
      fetchJson<{
        clientes: ClienteSimple[];
        sesiones: SesionClienteResumen[];
        productos: Producto[];
        flores: FlorBach[];
      }>("/api/catalogos"),
    ]);
    return { ventasRes, catRes };
  }, []);

  const applyVentasData = useCallback(
    (
      ventasRes: { formulas: FormulaFrascoRow[] },
      catRes: {
        clientes: ClienteSimple[];
        sesiones: SesionClienteResumen[];
        productos: Producto[];
        flores: FlorBach[];
      }
    ) => {
      setFormulas(ventasRes.formulas);
      setClientes(catRes.clientes);
      setSesiones(catRes.sesiones);
      setProductos(catRes.productos);
      setFlores(catRes.flores);

      setIdCliente((prev) =>
        prev === "" && catRes.clientes.length > 0
          ? catRes.clientes[0].id_cliente
          : prev
      );

      if (catRes.productos.length > 0) {
        const first = catRes.productos[0];
        setItems((prev) =>
          prev.map((it) =>
            it.id_producto === ""
              ? {
                  ...it,
                  id_producto: first.id_producto,
                  precio_unitario: Number(first.precio).toFixed(2),
                }
              : it
          )
        );
      }
    },
    []
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const { ventasRes, catRes } = await fetchVentasData();
      applyVentasData(ventasRes, catRes);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Error cargando ventas"));
    } finally {
      setLoading(false);
    }
  }, [fetchVentasData, applyVentasData]);

  useEffect(() => {
    let active = true;
    fetchVentasData()
      .then(({ ventasRes, catRes }) => {
        if (active) applyVentasData(ventasRes, catRes);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err : new Error("Error cargando ventas")
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchVentasData, applyVentasData]);

  const clientSessions = useMemo(() => {
    if (idCliente === "") return [];
    return sesiones.filter((s) => Number(s.id_cliente) === Number(idCliente));
  }, [sesiones, idCliente]);

  const handleClienteChange = (val: string) => {
    setIdCliente(val ? Number(val) : "");
    setIdSesion("");
  };

  const handleAddItem = () => {
    const firstProd = productos[0];
    setItems((prev) => [
      ...prev,
      {
        key: nextItemKey,
        id_producto: firstProd ? firstProd.id_producto : "",
        cantidad: "1",
        precio_unitario: firstProd ? Number(firstProd.precio).toFixed(2) : "150.00",
        flores: [],
        florFiltro: "",
      },
    ]);
    setNextItemKey((k) => k + 1);
  };

  const handleRemoveItem = (key: number) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.key !== key) : prev));
  };

  const handleItemProductoChange = (key: number, val: string) => {
    const prodId = val ? Number(val) : "";
    const found = productos.find((p) => p.id_producto === prodId);
    setItems((prev) =>
      prev.map((it) => {
        if (it.key !== key) return it;
        return {
          ...it,
          id_producto: prodId,
          precio_unitario: found ? Number(found.precio).toFixed(2) : it.precio_unitario,
          flores:
            found?.nombre === "Frasco Personalizado 30ml" ? it.flores : [],
        };
      })
    );
  };

  const updateItemField = (
    key: number,
    patch: Partial<Pick<VentaItemState, "cantidad" | "precio_unitario" | "florFiltro">>
  ) => {
    setItems((prev) =>
      prev.map((it) => (it.key === key ? { ...it, ...patch } : it))
    );
  };

  const toggleItemFlor = (key: number, idFlor: number) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.key !== key) return it;
        const exists = it.flores.includes(idFlor);
        return {
          ...it,
          flores: exists
            ? it.flores.filter((f) => f !== idFlor)
            : [...it.flores, idFlor],
        };
      })
    );
  };

  const totalCalculado = useMemo(() => {
    return items.reduce((acc, it) => {
      const c = Number(it.cantidad);
      const p = Number(it.precio_unitario);
      if (!Number.isFinite(c) || !Number.isFinite(p)) return acc;
      return acc + c * p;
    }, 0);
  }, [items]);

  const preparadosAgrupados = useMemo(() => {
    const map = new Map<
      number,
      {
        id_venta: number;
        fecha_venta: string;
        cliente: string;
        nro_frasco: number;
        producto: string;
        flores: string[];
      }
    >();

    for (const row of formulas) {
      const existing = map.get(row.nro_frasco);
      if (existing) {
        if (!existing.flores.includes(row.flor_bach)) {
          existing.flores.push(row.flor_bach);
        }
      } else {
        map.set(row.nro_frasco, {
          id_venta: row.id_venta,
          fecha_venta: row.fecha_venta,
          cliente: row.cliente,
          nro_frasco: row.nro_frasco,
          producto: row.producto,
          flores: [row.flor_bach],
        });
      }
    }

    return Array.from(map.values());
  }, [formulas]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const payloadItems = items.map((it) => {
        const prod = productos.find((p) => p.id_producto === it.id_producto);
        const esPersonalizado = prod?.nombre === "Frasco Personalizado 30ml";
        return {
          id_producto: it.id_producto === "" ? null : it.id_producto,
          cantidad: it.cantidad === "" ? null : Number(it.cantidad),
          precio_unitario:
            it.precio_unitario === "" ? null : Number(it.precio_unitario),
          flores: esPersonalizado ? it.flores : [],
        };
      });

      const res = await fetchJson<{
        venta: {
          id_venta: number;
          cantidad_items: number;
          total: string;
        };
      }>("/api/ventas", {
        method: "POST",
        body: JSON.stringify({
          id_cliente: idCliente === "" ? null : idCliente,
          id_sesion: idSesion === "" ? null : idSesion,
          metodo,
          items: payloadItems,
        }),
      });

      const firstProd = productos[0];
      setItems([
        {
          key: nextItemKey,
          id_producto: firstProd ? firstProd.id_producto : "",
          cantidad: "1",
          precio_unitario: firstProd
            ? Number(firstProd.precio).toFixed(2)
            : "150.00",
          flores: [],
          florFiltro: "",
        },
      ]);
      setNextItemKey((k) => k + 1);
      setSuccess(
        `Venta #${res.venta.id_venta} registrada (${res.venta.cantidad_items} ${
          res.venta.cantidad_items === 1 ? "producto" : "productos"
        } · ${formatBs(res.venta.total)} · ${metodo}).`
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err : new Error("Error al registrar venta")
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight text-[#1C1917]">
          Ventas y Preparados
        </h2>
      </div>

      <DbErrorAlert error={error} onClose={() => setError(null)} />
      <SuccessBanner message={success} onClose={() => setSuccess(null)} />

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Formulario compacto a la izquierda con múltiples frascos */}
        <section
          aria-labelledby="form-venta-heading"
          className="lg:col-span-5 rounded-xl border border-[#E7E5E4] bg-white p-5 shadow-xs"
        >
          <div className="flex items-center justify-between pb-3.5 border-b border-[#E7E5E4]">
            <h3
              id="form-venta-heading"
              className="text-sm font-semibold text-[#1C1917]"
            >
              Registrar venta
            </h3>
            <span className="font-mono text-sm font-semibold tabular-nums text-[#1E3A2F]">
              {formatBs(totalCalculado)}
            </span>
          </div>

          <form
            onSubmit={handleSubmit}
            aria-labelledby="form-venta-heading"
            className="mt-4 space-y-4"
          >
            <div>
              <label
                htmlFor="ven-cliente"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Cliente *
              </label>
              <select
                id="ven-cliente"
                required
                value={idCliente}
                onChange={(e) => handleClienteChange(e.target.value)}
                className="w-full min-h-10 rounded-lg border border-[#E7E5E4] bg-white px-3 py-2 text-sm"
              >
                {clientes.map((c) => (
                  <option key={c.id_cliente} value={c.id_cliente}>
                    {c.nombre} {c.apellido}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ven-sesion"
                className="block text-xs font-medium text-[#1C1917] mb-1"
              >
                Sesión asociada (opcional)
              </label>
              <select
                id="ven-sesion"
                value={idSesion}
                onChange={(e) =>
                  setIdSesion(e.target.value ? Number(e.target.value) : "")
                }
                className="w-full min-h-10 rounded-lg border border-[#E7E5E4] bg-white px-3 py-2 text-sm"
              >
                <option value="">Compra directa</option>
                {clientSessions.length === 0 ? (
                  <option value="" disabled>
                    Este cliente no tiene sesiones registradas
                  </option>
                ) : (
                  clientSessions.map((s) => (
                    <option key={s.id_sesion} value={s.id_sesion}>
                      Visita #{s.numero_visita} · {formatFecha(s.fecha)} ({s.estado})
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Líneas de productos / frascos */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#1C1917]">
                  Productos ({items.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E7E5E4] bg-[#FAFAF9] px-2.5 py-1 text-xs font-medium text-[#1C1917] hover:bg-[#F5F5F4] transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Agregar otro frasco
                </button>
              </div>

              {items.map((item, idx) => {
                const prod =
                  productos.find((p) => p.id_producto === item.id_producto) ??
                  null;
                const esPersonalizado =
                  prod?.nombre === "Frasco Personalizado 30ml";
                const q = item.florFiltro.trim().toLowerCase();
                const floresFiltradas = q
                  ? flores.filter((f) => f.nombre.toLowerCase().includes(q))
                  : flores;

                return (
                  <div
                    key={item.key}
                    className="rounded-lg border border-[#E7E5E4] bg-[#FAFAF9] p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#44403C]">
                        Frasco / Línea #{idx + 1}
                      </span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.key)}
                          aria-label={`Quitar línea ${idx + 1}`}
                          className="rounded p-1 text-[#78716C] hover:bg-red-50 hover:text-red-700 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`ven-producto-${item.key}`}
                        className="block text-xs font-medium text-[#1C1917] mb-1"
                      >
                        Producto *
                      </label>
                      <select
                        id={`ven-producto-${item.key}`}
                        required
                        value={item.id_producto}
                        onChange={(e) =>
                          handleItemProductoChange(item.key, e.target.value)
                        }
                        className="w-full min-h-9 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-sm"
                      >
                        {productos.map((p) => (
                          <option key={p.id_producto} value={p.id_producto}>
                            {p.nombre}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor={`ven-precio-${item.key}`}
                          className="block text-xs font-medium text-[#1C1917] mb-1"
                        >
                          Precio unitario (Bs.)
                        </label>
                        <input
                          id={`ven-precio-${item.key}`}
                          type="number"
                          step="0.01"
                          required
                          value={item.precio_unitario}
                          onChange={(e) =>
                            updateItemField(item.key, {
                              precio_unitario: e.target.value,
                            })
                          }
                          className="w-full min-h-9 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 font-mono text-sm tabular-nums"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`ven-cantidad-${item.key}`}
                          className="block text-xs font-medium text-[#1C1917] mb-1"
                        >
                          Cantidad
                        </label>
                        <input
                          id={`ven-cantidad-${item.key}`}
                          type="number"
                          required
                          value={item.cantidad}
                          onChange={(e) =>
                            updateItemField(item.key, {
                              cantidad: e.target.value,
                            })
                          }
                          className="w-full min-h-9 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 font-mono text-sm tabular-nums"
                        />
                      </div>
                    </div>

                    {esPersonalizado && (
                      <fieldset className="space-y-2 pt-1">
                        <div className="flex items-center justify-between gap-2">
                          <legend className="text-xs font-medium text-[#1C1917]">
                            Flores de Bach ({item.flores.length})
                          </legend>
                          <input
                            type="search"
                            value={item.florFiltro}
                            onChange={(e) =>
                              updateItemField(item.key, {
                                florFiltro: e.target.value,
                              })
                            }
                            placeholder="Buscar esencia..."
                            aria-label={`Buscar esencia frasco ${idx + 1}`}
                            className="min-h-7 w-32 rounded-md border border-[#E7E5E4] bg-white px-2 text-xs"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto rounded-lg border border-[#E7E5E4] bg-white p-2">
                          {floresFiltradas.map((flor) => {
                            const checked = item.flores.includes(flor.id_flor);
                            return (
                              <label
                                key={flor.id_flor}
                                title={flor.descripcion}
                                className={`flex items-center rounded-md border px-2 py-1 text-xs cursor-pointer transition-colors ${
                                  checked
                                    ? "border-[#1E3A2F] bg-[#1E3A2F] text-white font-medium"
                                    : "border-[#E7E5E4] bg-white text-[#1C1917] hover:bg-[#F5F5F4]"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    toggleItemFlor(item.key, flor.id_flor)
                                  }
                                  className="sr-only"
                                />
                                <span className="truncate">{flor.nombre}</span>
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                    )}
                  </div>
                );
              })}
            </div>

            <fieldset>
              <legend className="text-xs font-medium text-[#1C1917] mb-1.5">
                Método de pago
              </legend>
              <div className="grid grid-cols-2 gap-2.5">
                {(["QR", "Efectivo"] as const).map((m) => (
                  <label
                    key={m}
                    className={`flex items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium cursor-pointer transition-colors ${
                      metodo === m
                        ? "border-[#1E3A2F] bg-[#1E3A2F] text-white"
                        : "border-[#E7E5E4] bg-white text-[#57534E] hover:text-[#1C1917]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="venta_metodo"
                      value={m}
                      checked={metodo === m}
                      onChange={() => setMetodo(m)}
                      className="sr-only"
                    />
                    <span>{m}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-10 rounded-lg bg-[#1E3A2F] px-4 py-2 text-sm font-medium text-white hover:bg-[#162C23] disabled:opacity-50 transition-colors"
            >
              {submitting
                ? "Registrando..."
                : `Registrar venta (${formatBs(totalCalculado)})`}
            </button>
          </form>
        </section>

        {/* Columna derecha: Preparados recientes */}
        <section
          aria-labelledby="hoja-lab-heading"
          className="lg:col-span-7 rounded-xl border border-[#E7E5E4] bg-white shadow-xs overflow-hidden"
        >
          <div className="border-b border-[#E7E5E4] px-5 py-4">
            <h3
              id="hoja-lab-heading"
              className="text-sm font-semibold text-[#1C1917]"
            >
              Preparados recientes
            </h3>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="hoja-lab-heading"
            className="table-wrapper"
          >
            <table className="text-left text-sm">
              <thead className="bg-[#FAFAF9] text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                <tr>
                  <th scope="col" className="border-b border-[#E7E5E4] px-4 py-3">
                    Venta
                  </th>
                  <th scope="col" className="border-b border-[#E7E5E4] px-4 py-3">
                    Cliente
                  </th>
                  <th scope="col" className="border-b border-[#E7E5E4] px-4 py-3">
                    Producto
                  </th>
                  <th scope="col" className="border-b border-[#E7E5E4] px-4 py-3">
                    Fórmula floral
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E5E4]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-8 text-center text-[#78716C]"
                    >
                      Cargando...
                    </td>
                  </tr>
                ) : preparadosAgrupados.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-8 text-center text-[#78716C]"
                    >
                      Sin preparados registrados.
                    </td>
                  </tr>
                ) : (
                  preparadosAgrupados.map((item) => (
                    <tr key={item.nro_frasco} className="hover:bg-[#FAFAF9]">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-mono text-xs tabular-nums text-[#1C1917]">
                          #{item.id_venta}
                        </span>
                        <span className="block text-[11px] text-[#78716C]">
                          {formatFecha(item.fecha_venta)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <ClientAvatar name={item.cliente} />
                          <span className="font-medium text-[#1C1917]">
                            {item.cliente}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#78716C]">
                        {item.producto}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#1C1917]">
                        <div className="flex flex-wrap gap-1">
                          {item.flores.map((flor) => (
                            <span
                              key={flor}
                              className="inline-flex rounded-md border border-[#E7E5E4] bg-[#FAFAF9] px-2 py-0.5 text-[11px] font-medium text-[#44403C]"
                            >
                              {flor}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
