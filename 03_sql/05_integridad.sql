-- ------------------------------------------------------------------------------
-- 05_integridad.sql
-- Pruebas negativas controladas de integridad (PK, FK, UNIQUE, CHECK, NOT NULL)
-- Cada sentencia debe ser rechazada por PostgreSQL con el error indicado.
-- -------------------------------------------------------------------------------

-- PRUEBA 1 [NOT NULL]: Intentar registrar un cliente sin telefono obligatorio
insert into cliente (nombre, apellido, telefono, id_zona)
values ('Luis', 'Méndez', null, 2);


-- PRUEBA 2 [NOT NULL]: Intentar registrar un cliente sin id_zona obligatorio
insert into cliente (nombre, apellido, telefono, id_zona)
values ('Luis', 'Méndez', '70099887', null);


-- PRUEBA 3 [UNIQUE]: Intentar duplicar una Flor de Bach existente en el catalogo
insert into flor_bach (nombre, descripcion)
values ('Mimulus', 'Intento de duplicado de esencia.');


-- PRUEBA 4 [UNIQUE compuesto]: Repetir la misma flor dos veces en un mismo frasco
insert into detalle_frasco (id_detalle_venta, id_flor)
values (1, 11);


-- PRUEBA 5 [CHECK dominio]: Intentar insertar una sesion con estado no permitido
insert into sesion (fecha, numero_visita, estado, coste, modalidad, id_cliente)
values ('2026-12-20 10:00:00', 1, 'En espera', 200.00, 'Presencial', 1);


-- PRUEBA 6 [CHECK numérico]: Intentar registrar un pago con monto menor o igual a 0
insert into pago (fecha, metodo, monto, id_sesion, id_venta)
values ('2026-12-20 10:05:00', 'QR', 0.00, 16, null);


-- PRUEBA 7 [CHECK arco exclusivo]: Pago apuntando a sesión Y venta simultáneamente
insert into pago (fecha, metodo, monto, id_sesion, id_venta)
values ('2026-12-20 10:10:00', 'Efectivo', 150.00, 1, 1);


-- PRUEBA 8 [CHECK fecha]: Intentar registrar un cliente con fecha de nacimiento futura
insert into cliente (nombre, apellido, fecha_nacimiento, telefono, id_zona)
values ('Carlos', 'Futuro', '2030-01-01', '71122334', 1);


-- PRUEBA 9 [FOREIGN KEY insercion]: Asignar una zona inexistente a un cliente
insert into cliente (nombre, apellido, telefono, id_zona)
values ('Marta', 'Gómez', '72233445', 999);


-- PRUEBA 10 [FOREIGN KEY - ON DELETE RESTRICT]: Borrar cliente con historial clínico
delete from cliente
where id_cliente = 1;


-- PRUEBA 11 [FOREIGN KEY - ON DELETE RESTRICT]: Borrar flor usada en frascos vendidos
delete from flor_bach
where id_flor = 33;