# Proceso de Normalización (1FN a 3FN)

Este documento detalla la transformación del Modelo Entidad-Relación conceptual hacia el Modelo Relacional normalizado de 12 tablas, garantizando la integridad de los datos y eliminando redundancias.

---

## 1. Primera Forma Normal (1FN)
**Objetivo:** Asegurar que todos los atributos sean atómicos y eliminar grupos repetitivos.

* **Descomposición de atributos compuestos (`cliente`):**
  * El atributo `nombre_completo` se dividió en dos columnas atómicas: `nombre` y `apellido`.
  * El atributo `ubicacion` se descompuso inicialmente en `ciudad` y `zona` para evitar cadenas de texto combinadas.
* **Eliminación de atributos multivaluados (`sesion`):**
  * En una misma consulta se pueden abordar varios motivos y recetar múltiples esencias florales. Para evitar listas separadas por comas en una sola celda, ambos conceptos se extrajeron fuera de la tabla `sesion` hacia estructuras independientes (`motivo` y `flor_bach`).

---

## 2. Segunda Forma Normal (2FN)
**Objetivo:** Garantizar que todos los atributos no clave dependan por completo de la clave primaria (eliminando dependencias parciales en relaciones muchos a muchos).

* **Resolución de relaciones `N:M` mediante tablas asociativas:**
  * **`detalle_venta` (`venta` N:M `producto`):** Atributos como `cantidad` y `precio_unitario` no dependen únicamente de `id_venta` ni de `id_producto` por separado, sino de la combinación exacta de ambos en cada línea de venta.
  * **`detalle_flor` (`sesion` N:M `flor_bach`):** Registra cada esencia floral específica administrada en una sesión determinada.
  * **`detalle_motivo` (`sesion` N:M `motivo`):** Vincula cada sesión con uno o varios motivos estandarizados del catálogo clínico.

---

## 3. Tercera Forma Normal (3FN)
**Objetivo:** Eliminar dependencias transitivas entre atributos no clave.

* **Separación geográfica (`cliente` $\rightarrow$ `zona` $\rightarrow$ `ciudad`):**
  * Si `ciudad` permaneciera como atributo dentro de `cliente`, existiría una dependencia transitiva (`id_cliente` $\rightarrow$ `id_zona` $\rightarrow$ `ciudad`), ya que una zona pertenece siempre a una misma ciudad.
  * Al crear la tabla catálogo `ciudad` y vincularla mediante `id_zona` en `zona`, cada tabla almacena únicamente atributos que dependen directamente de su propia clave primaria.
* **Separación de dominios y flujo de caja:**
  * **`pago`:** Centraliza los ingresos financieros dependiendo exclusivamente de `id_pago`, vinculándose mediante claves foráneas opcionales hacia `sesion` (`1:N`, permitiendo adelantos del 50% y saldos) o hacia `venta` (`1:1` con restricción, garantizando un único pago al contado).
  * **Catálogos independientes (`producto` y `flor_bach`):** El precio comercial depende únicamente de `id_producto`, mientras que las propiedades terapéuticas dependen únicamente de `id_flor`.

---

## 4. Esquema Relacional Resultante (3FN)

1. `ciudad (id_ciudad, nombre)`
2. `zona (id_zona, id_ciudad, nombre)`
3. `cliente (id_cliente, nombre, apellido, edad, telefono, correo, id_zona)`
4. `sesion (id_sesion, fecha, numero_visita, estado, coste, id_cliente)`
5. `motivo (id_motivo, nombre)`
6. `detalle_motivo (id_detalle_motivo, id_motivo, id_sesion)`
7. `flor_bach (id_flor, nombre, descripcion)`
8. `detalle_flor (id_detalle_flor, id_flor, id_sesion)`
9. `producto (id_producto, nombre, descripcion, precio)`
10. `venta (id_venta, fecha, total, id_cliente)`
11. `detalle_venta (id_detalle_venta, id_venta, id_producto, cantidad, precio_unitario)`
12. `pago (id_pago, fecha, metodo, monto, id_sesion, id_venta)`