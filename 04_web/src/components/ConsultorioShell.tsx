"use client";

import { KeyboardEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  LayoutDashboard,
  LogOut,
  ShoppingBag,
  Users,
} from "lucide-react";
import { DashboardTab } from "@/components/DashboardTab";
import { ClientesTab } from "@/components/ClientesTab";
import { AgendaTab } from "@/components/AgendaTab";
import { VentasLabTab } from "@/components/VentasLabTab";

type TabId = "resumen" | "clientes" | "agenda" | "ventas";

interface TabDef {
  id: TabId;
  label: string;
  icon: typeof LayoutDashboard;
}

const TABS: TabDef[] = [
  { id: "resumen", label: "Resumen", icon: LayoutDashboard },
  { id: "clientes", label: "Clientes", icon: Users },
  { id: "agenda", label: "Agenda", icon: Calendar },
  { id: "ventas", label: "Ventas", icon: ShoppingBag },
];

export function ConsultorioShell() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>("resumen");
  const [ventaPreset, setVentaPreset] = useState<{
    id_cliente: number;
    id_sesion: number;
  } | null>(null);
  const [dbStatus, setDbStatus] = useState<"checking" | "connected" | "error">(
    "checking"
  );
  const [loggingOut, setLoggingOut] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  };

  const selectTab = (tabId: TabId) => {
    if (tabId !== "ventas") {
      setVentaPreset(null);
    }
    setActiveTab(tabId);
  };

  const handleIrAVenta = (idCliente: number, idSesion: number) => {
    setVentaPreset({ id_cliente: idCliente, id_sesion: idSesion });
    setActiveTab("ventas");
  };

  useEffect(() => {
    const onUnauthorized = () => {
      router.replace("/login");
      router.refresh();
    };
    window.addEventListener("auth:unauthorized", onUnauthorized);
    return () => {
      window.removeEventListener("auth:unauthorized", onUnauthorized);
    };
  }, [router]);

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => {
        if (active) {
          setDbStatus(data?.connected ? "connected" : "error");
        }
      })
      .catch(() => {
        if (active) setDbStatus("error");
      });
    return () => {
      active = false;
    };
  }, []);

  const handleTabKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIndex = (index + 1) % TABS.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F4] text-[#1C1917]">
      {/* Sidebar fijo en escritorio (240px) */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-[240px] lg:flex-col lg:justify-between bg-[#1C1917] text-white border-r border-[#292524]">
        <div>
          <div className="px-5 pt-6 pb-5 border-b border-white/10">
            <h1 className="text-base font-semibold tracking-tight text-white">
              Carola Mansilla
            </h1>
            <p className="mt-0.5 text-xs text-[#A8A29E]">
              Gestión de Consultorio
            </p>
          </div>

          <nav aria-label="Navegación principal" className="px-3 py-4">
            <div
              role="tablist"
              aria-label="Secciones"
              className="flex flex-col gap-1"
            >
              {TABS.map((tab, index) => {
                const Icon = tab.icon;
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`tab-${tab.id}`}
                    aria-selected={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => selectTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                    className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      selected
                        ? "bg-[#292524] text-white"
                        : "text-[#A8A29E] hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    {selected && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 inset-y-2 w-0.5 rounded-r bg-emerald-400"
                      />
                    )}
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        selected ? "text-emerald-400" : "text-[#78716C]"
                      }`}
                      aria-hidden="true"
                    />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>

        <div className="border-t border-white/10 px-5 py-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#A8A29E]">PostgreSQL</span>
            <span className="inline-flex items-center gap-1.5 font-medium text-[#E7E5E4]">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  dbStatus === "connected"
                    ? "bg-emerald-400"
                    : dbStatus === "checking"
                      ? "bg-amber-400"
                      : "bg-red-400"
                }`}
              />
              {dbStatus === "connected"
                ? "Conectado"
                : dbStatus === "checking"
                  ? "Conectando"
                  : "Sin conexión"}
            </span>
          </div>

          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-[#E7E5E4] hover:bg-white/10 hover:text-white disabled:opacity-50 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loggingOut ? "Saliendo..." : "Cerrar sesión"}</span>
          </button>
        </div>
      </aside>

      {/* Header compacto móvil / tablet */}
      <header className="lg:hidden bg-[#1C1917] text-white border-b border-[#292524]">
        <div className="flex items-center justify-between px-4 py-3.5">
          <div>
            <p className="text-sm font-semibold tracking-tight">
              Carola Mansilla
            </p>
            <p className="text-[11px] text-[#A8A29E]">
              Gestión de Consultorio
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs text-[#E7E5E4]">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  dbStatus === "connected"
                    ? "bg-emerald-400"
                    : dbStatus === "checking"
                      ? "bg-amber-400"
                      : "bg-red-400"
                }`}
              />
              {dbStatus === "connected"
                ? "Conectado"
                : dbStatus === "checking"
                  ? "Conectando"
                  : "Sin conexión"}
            </span>
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void handleLogout()}
              aria-label="Cerrar sesión"
              className="inline-flex items-center gap-1 rounded-md border border-white/15 px-2.5 py-1 text-xs text-[#E7E5E4] hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Salir</span>
            </button>
          </div>
        </div>

        <nav
          aria-label="Navegación móvil"
          className="flex gap-1 overflow-x-auto px-3 pb-2.5"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => selectTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                  selected
                    ? "bg-[#292524] text-white"
                    : "text-[#A8A29E] hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Área principal */}
      <main className="lg:pl-[240px]">
        <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:px-9 lg:py-8">
          <div
            role="tabpanel"
            aria-labelledby={`tab-${activeTab}`}
            tabIndex={0}
          >
            {activeTab === "resumen" && <DashboardTab />}
            {activeTab === "clientes" && <ClientesTab />}
            {activeTab === "agenda" && (
              <AgendaTab onIrAVenta={handleIrAVenta} />
            )}
            {activeTab === "ventas" && (
              <VentasLabTab initialPreset={ventaPreset} />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
