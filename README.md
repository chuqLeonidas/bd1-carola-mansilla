# 🌿 Sistema de Gestión Terapéutica y Ventas — Consultorio Carola Mansilla

Base de datos relacional diseñada e implementada en **PostgreSQL** para la gestión integral de consultas terapéuticas (Flores de Bach y coaching), fórmulas florales personalizadas, ventas de productos y control de pagos del consultorio de **Carola Mansilla** (Santa Cruz de la Sierra, Bolivia).

![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+-336791?style=flat&logo=postgresql&logoColor=white)
![Normalización](https://img.shields.io/badge/Normalizaci%C3%B3n-3FN-success?style=flat)
![SQL](https://img.shields.io/badge/SQL-DDL%20%7C%20DML%20%7C%20DQL-blue?style=flat)

---

## 📋 Descripción del Proyecto

El consultorio operaba anteriormente con cuadernos físicos y registros dispersos en mensajería, lo que dificultaba el seguimiento correlativo de las visitas de cada paciente, la trazabilidad de las fórmulas preparadas por frasco y el control financiero entre citas reservadas y ventas directas.

Este proyecto resuelve esa necesidad mediante un modelo relacional normalizado en **Tercera Forma Normal (3FN)** compuesto por **14 tablas**, garantizando integridad referencial, confidencialidad clínica y trazabilidad histórica de precios y preparados florales.

---

## 📁 Estructura del Repositorio

```text
bd1-carola-mansilla/
├── 01_requerimientos/
│   ├── entrevista_carola.m4a         # Grabación original de la entrevista de levantamiento
│   ├── registro_cuaderno.jpg         # Evidencia física del registro actual del consultorio
│   └── REGLAS_NEGOCIO.md             # Levantamiento formal de reglas de negocio (RN-01 a RN-09)
├── 02_modelos/
│   ├── modelo_er_chen.drawio         # Archivo editable del Diagrama Entidad-Relación (Chen)
│   ├── modelo_er_chen.jpg            # Exportación del Diagrama Entidad-Relación
│   ├── modelo_relacional_3fn.drawio  # Archivo editable del Modelo Relacional en 3FN
│   ├── modelo_relacional_3fn.jpg     # Exportación del Esquema Relacional (14 tablas)
│   └── NORMALIZACION.md              # Proceso de normalización paso a paso (1FN, 2FN y 3FN)
├── 03_sql/
│   ├── 01_ddl.sql                    # Creación de las 14 tablas, PK, FK, UNIQUE, CHECK y NOT NULL
│   ├── 02_datos.sql                  # Carga inicial de datos realistas y casos límite
│   ├── 03_consultas.sql              # 16 consultas analíticas y operativas del negocio (C-01 a C-16)
│   ├── 04_dml.sql                    # Operaciones DML controladas (INSERT, UPDATE y DELETE con WHERE)
│   ├── 05_integridad.sql             # 11 pruebas negativas de restricciones e integridad referencial
│   └── 06_operaciones_vistas.sql     # 3 procesos operativos del negocio y 2 vistas por rol
├── BITACORA.md                       # Historial de iteraciones (v0.1 a v1.3) y decisiones de diseño
└── README.md                         # Documentación general del proyecto
```

---

## 🗄️ Arquitectura del Modelo de Datos (14 Tablas en 3FN)

El esquema separa limpiamente el **dominio clínico** del **dominio comercial y financiero**:

* **Ubicación Geográfica:** `pais`, `ciudad`, `zona` *(incluye el registro `'Sin Zona'` por ciudad para asegurar integridad referencial sin nulos)*.
* **Clientes:** `cliente` *(centraliza tanto pacientes de terapia como compradores directos)*.
* **Catálogos Maestros:**
  * `motivo`: 11 etiquetas emocionales generales de consulta.
  * `flor_bach`: Catálogo oficial completo de las 38 esencias florales del sistema del Dr. Edward Bach.
  * `producto`: Catálogo comercial (*Frasco Personalizado 30ml*, *Rescue Remedy 30ml*, *Esencia Individual 30ml*).
* **Dominio Clínico:** `sesion`, `detalle_motivo`, `detalle_flor` *(registro correlativo de visitas, estados de cita y esencias recomendadas en consulta)*.
* **Dominio Comercial y Preparados:** `venta`, `detalle_venta`, `detalle_frasco` *(ventas vinculadas a sesión o directas, precios históricos y composición floral física de cada frasco personalizado)*.
* **Control Financiero:** `pago` *(arco exclusivo entre sesión o venta, con métodos `QR` o `Efectivo`)*.

---

## ⚖️ Reglas de Negocio Implementadas (`RN-01` a `RN-09`)

| Código | Regla de Negocio | Implementación en BD |
| :--- | :--- | :--- |
| **RN-01** | Todo cliente debe registrarse con nombre, apellido y teléfono; fecha de nacimiento, correo, profesión y dirección son opcionales. | `NOT NULL` en `nombre`, `apellido`, `telefono`; `CHECK (fecha_nacimiento <= CURRENT_DATE)`. |
| **RN-02** | La ubicación se estructura jerárquicamente en país, ciudad y zona válida. | Jerarquía `pais → ciudad → zona` y `id_zona NOT NULL` en `cliente`. |
| **RN-03** | Cada sesión lleva un número correlativo de visita por cliente; los compradores directos no generan sesiones. | `numero_visita > 0` en `sesion` y `id_sesion` opcional (`NULL`) en `venta`. |
| **RN-04** | Por confidencialidad, la sesión registra etiquetas generales de motivo y notas resumidas. | Catálogo `motivo` + tabla puente `detalle_motivo` + `observaciones` breves. |
| **RN-05** | Las flores recomendadas en sesión se registran por separado de la mezcla física preparada en cada frasco vendido. | Separación entre `detalle_flor` (clínico) y `detalle_frasco` (comercial). |
| **RN-06** | Un cliente puede realizar compras directas o asociadas a una sesión (`1:N`), conservando el precio histórico cobrado y múltiples frascos por venta. | Relación `1:N` `sesion → venta`, columna `precio_unitario` en `detalle_venta` y `detalle_frasco` ligado a `detalle_venta`. |
| **RN-07** | Todo pago es al contado (`QR` o `Efectivo`) y pertenece exclusivamente a una sesión o a una venta. | `CHECK` de arco exclusivo (`(id_sesion IS NOT NULL) <> (id_venta IS NOT NULL)`). |
| **RN-08** | Las citas manejan 5 estados (`Reservada`, `Completada`, `Cancelada`, `Reprogramada`, `Ausente`); el adelanto del 50% no se reembolsa si el cliente figura como `Ausente`. | `CHECK` de dominio en `sesion.estado` y registro independiente de abonos en `pago`. |
| **RN-09** | El *Rescue Remedy* tiene fórmula estándar fija en catálogo; solo los frascos personalizados detallan su mezcla en `detalle_frasco`. | Composición estándar documentada en `producto` sin redundancia en `detalle_frasco`. |

---

## 🚀 Cómo Ejecutar el Proyecto en PostgreSQL (pgAdmin 4)

1. Crear una base de datos vacía en PostgreSQL (por ejemplo: `consultorio_carola`).
2. Abrir el **Query Tool** en pgAdmin 4 y ejecutar los scripts de la carpeta `03_sql/` en el siguiente orden estricto:

| Orden | Archivo | Descripción |
| :---: | :--- | :--- |
| **1** | `03_sql/01_ddl.sql` | Crea las 14 tablas y todas sus restricciones de integridad. |
| **2** | `03_sql/02_datos.sql` | Pobla los catálogos maestros y carga datos iniciales y casos límite. |
| **3** | `03_sql/03_consultas.sql` | Ejecuta las 16 consultas del negocio (`C-01` a `C-16`). |
| **4** | `03_sql/04_dml.sql` | Ejecuta inserciones, actualizaciones y borrados controlados con verificación `SELECT` antes y después. |
| **5** | `03_sql/05_integridad.sql` | *(Ejecutar sentencia por sentencia)* Verifica que PostgreSQL rechace 11 intentos de datos inválidos (`NOT NULL`, `UNIQUE`, `CHECK`, `FK` y `ON DELETE RESTRICT`). |
| **6** | `03_sql/06_operaciones_vistas.sql` | Ejecuta 3 procesos operativos habituales y crea las vistas por rol del negocio. |

---

## 🔍 Vistas del Sistema (`03_sql/06_operaciones_vistas.sql`)

* **`v_agenda_cobros`** *(Rol: Recepción / Asistente de Agenda)*: Expone fechas de cita, número de visita, modalidad, estado, paciente, teléfono, coste, monto abonado y saldo pendiente, **ocultando** las observaciones clínicas privadas (`RN-04`) y datos personales sensibles.
* **`v_formulas_frascos`** *(Rol: Preparador de Laboratorio Floral)*: Expone únicamente el identificador de venta, fecha, cliente, número de frasco, producto y las Flores de Bach a envasar (`RN-05`), **ocultando** información financiera y diagnósticos emocionales.

---

## 👤 Autor

* **Leonidas Chuquimia** — Proyecto Final de **Bases de Datos I** (PostgreSQL).