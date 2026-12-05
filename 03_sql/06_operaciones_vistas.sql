-- ----------------------------------------------------------------------------
-- 06_operaciones_vistas.sql
-- 3 operaciones habituales del negocio (INSERT / UPDATE) y Vistas por rol
-- ----------------------------------------------------------------------------

-- ----------------------------------------------------------------------------
-- OPERACION 1: Registrar una venta completa con su detalle, flores y pago
-- (Cliente: Gabriela Suarez id_cliente = 12, tras su sesion id_sesion = 16)
-- ----------------------------------------------------------------------------
insert into venta (fecha, total, id_cliente, id_sesion)
values ('2026-12-10 17:35:00', 150.00, 12, 16);


insert into detalle_venta (id_venta, id_producto, cantidad, precio_unitario)
values ((select max(id_venta) from venta), 1, 1, 150.00);


insert into detalle_frasco (id_detalle_venta, id_flor)
values
    ((select max(id_detalle_venta) from detalle_venta), 20), -- Mimulus
    ((select max(id_detalle_venta) from detalle_venta), 33), -- Walnut
    ((select max(id_detalle_venta) from detalle_venta), 35); -- White Chestnut


insert into pago (fecha, metodo, monto, id_sesion, id_venta)
values ('2026-12-10 17:35:00', 'QR', 150.00, null, (select max(id_venta) from venta));

-- Verificacion
select
    v.id_venta,
    v.fecha,
    concat_ws(' ', c.nombre, c.apellido) as cliente,
    pr.nombre as producto,
    v.total,
    p.metodo
from venta as v
inner join cliente as c on v.id_cliente = c.id_cliente
inner join detalle_venta as dv on v.id_venta = dv.id_venta
inner join producto as pr on dv.id_producto = pr.id_producto
inner join pago as p on v.id_venta = p.id_venta
where v.id_cliente = 12;

-- ----------------------------------------------------------------------------
-- OPERACION 2: Liquidar el 50% restante y marcar una sesion como Completada
-- (Sesion 16 de Gabriela Suarez: tenia 100 Bs pagados y debia 100 Bs)
-- ----------------------------------------------------------------------------
-- Verificacion antes
select id_sesion, fecha, estado, coste
from sesion
where id_sesion = 16;


insert into pago (fecha, metodo, monto, id_sesion, id_venta)
values ('2026-12-10 17:30:00', 'QR', 100.00, 16, null);


update sesion
set estado = 'Completada',
    observaciones = 'Sesión presencial realizada; saldo del 50% completado.'
where id_sesion = 16;

-- Verificacion despues
select
    s.id_sesion,
    s.estado,
    s.coste,
    sum(p.monto) as total_pagado_bs
from sesion as s
inner join pago as p on s.id_sesion = p.id_sesion
where s.id_sesion = 16
group by s.id_sesion, s.estado, s.coste;

-- ----------------------------------------------------------------------------
-- OPERACION 3: Actualizar el precio de catalogo de un producto
-- (Ajuste de precio de 'Esencia Individual 30ml' de 130.00 Bs a 140.00 Bs)
-- ----------------------------------------------------------------------------
-- Verificacion antes
select id_producto, nombre, precio
from producto
where id_producto = 3;


update producto
set precio = 140.00
where id_producto = 3;

-- Verificación despues
select id_producto, nombre, precio
from producto
where id_producto = 3;

select id_detalle_venta, id_venta, precio_unitario as precio_historico_cobrado
from detalle_venta
where id_producto = 3;

-- ----------------------------------------------------------------------------
-- VISTAS DEL NEGOCIO (CREATE VIEW)
-- ----------------------------------------------------------------------------
drop view if exists v_agenda_cobros;
drop view if exists v_formulas_frascos;

-- VISTA 1: Para Recepcion / Asistente de Agenda (control de citas y saldos)
create view v_agenda_cobros as
select
    s.id_sesion,
    s.fecha::date as fecha_cita,
    s.numero_visita,
    s.modalidad,
    s.estado,
    concat_ws(' ', c.nombre, c.apellido) as paciente,
    c.telefono,
    s.coste as coste_sesion_bs,
    coalesce(sum(p.monto), 0.00) as pagado_bs,
    (s.coste - coalesce(sum(p.monto), 0.00)) as saldo_pendiente_bs
from sesion as s
inner join cliente as c on s.id_cliente = c.id_cliente
left join pago as p on s.id_sesion = p.id_sesion
group by
    s.id_sesion, s.fecha, s.numero_visita, s.modalidad,
    s.estado, c.nombre, c.apellido, c.telefono, s.coste;

-- VISTA 2: Para Preparador de Laboratorio Floral (formulas a envasar)
create view v_formulas_frascos as
select
    v.id_venta,
    v.fecha::date as fecha_venta,
    concat_ws(' ', c.nombre, c.apellido) as cliente,
    dv.id_detalle_venta as nro_frasco,
    pr.nombre as producto,
    fb.nombre as flor_bach
from venta as v
inner join cliente as c on v.id_cliente = c.id_cliente
inner join detalle_venta as dv on v.id_venta = dv.id_venta
inner join producto as pr on dv.id_producto = pr.id_producto
inner join detalle_frasco as df on dv.id_detalle_venta = df.id_detalle_venta
inner join flor_bach as fb on df.id_flor = fb.id_flor;

-- Consulta de prueba sobre ambas vistas
select * from v_agenda_cobros order by fecha_cita desc;
select * from v_formulas_frascos order by id_venta, nro_frasco;