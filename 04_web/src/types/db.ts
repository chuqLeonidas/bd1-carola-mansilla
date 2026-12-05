// Tipos estrictamente alineados con 03_sql/01_ddl.sql y 03_sql/06_operaciones_vistas.sql

export interface Pais {
  id_pais: number;
  nombre: string;
}

export interface Ciudad {
  id_ciudad: number;
  id_pais: number;
  nombre: string;
}

export interface Zona {
  id_zona: number;
  id_ciudad: number;
  nombre: string;
}

export interface ClienteListado {
  id_cliente: number;
  nombre: string;
  apellido: string;
  fecha_nacimiento: string | null;
  telefono: string;
  correo: string | null;
  profesion: string | null;
  direccion: string | null;
  id_zona: number;
  zona: string;
  id_ciudad: number;
  ciudad: string;
  id_pais: number;
  pais: string;
  proxima_visita: number;
}

export interface VentaHistorial {
  id_venta: number;
  fecha: string;
  total: string;
  id_sesion: number | null;
  sesion_numero_visita: number | null;
  metodo_pago: string | null;
  items: {
    id_detalle_venta: number;
    producto: string;
    cantidad: number;
    precio_unitario: string;
    flores: string[];
  }[];
}

export interface ClienteHistorial {
  cliente: {
    id_cliente: number;
    nombre: string;
    apellido: string;
    fecha_nacimiento: string | null;
    telefono: string;
    correo: string | null;
    profesion: string | null;
    direccion: string | null;
    id_pais: number;
    id_ciudad: number;
    id_zona: number;
    pais: string;
    ciudad: string;
    zona: string;
  };
  totalGastado: string;
  sesiones: {
    id_sesion: number;
    fecha: string;
    numero_visita: number;
    estado: string;
    coste: string;
    modalidad: string;
    observaciones: string | null;
    pagado_bs: string;
    motivos: string[];
    flores: string[];
    ventas: VentaHistorial[];
  }[];
  ventas: VentaHistorial[];
}

export interface Motivo {
  id_motivo: number;
  nombre: string;
}

export interface FlorBach {
  id_flor: number;
  nombre: string;
  descripcion: string;
}

export interface Producto {
  id_producto: number;
  nombre: string;
  descripcion: string | null;
  precio: string;
}

export interface AgendaCobroRow {
  id_sesion: number;
  fecha_cita: string;
  numero_visita: number;
  modalidad: "Presencial" | "Online";
  estado: "Reservada" | "Completada" | "Cancelada" | "Reprogramada" | "Ausente";
  paciente: string;
  telefono: string;
  coste_sesion_bs: string;
  pagado_bs: string;
  saldo_pendiente_bs: string;
}

export interface FormulaFrascoRow {
  id_venta: number;
  fecha_venta: string;
  cliente: string;
  nro_frasco: number;
  producto: string;
  flor_bach: string;
}

export interface SesionClienteResumen {
  id_sesion: number;
  id_cliente: number;
  fecha: string;
  numero_visita: number;
  estado: string;
  modalidad: string;
}

export interface DashboardData {
  mesesDisponibles: string[];
  totalRecaudado: string;
  totalPagos: string;
  pagosPorMetodo: {
    metodo: string;
    total: string;
    cantidad_pagos: string;
  }[];
  ingresosPorTipo: {
    tipo_ingreso: string;
    cantidad_pagos: string;
    recaudado: string;
    porcentaje: string | null;
  }[];
  topFlores: {
    flor: string;
    cantidad: string;
  }[];
  sesionesSaldoPendiente: {
    id_sesion: number;
    cliente: string;
    fecha: string;
    estado: string;
    coste_total_bs: string;
    pagado_bs: string;
    saldo_por_pagar: string;
  }[];
}
