-------------------------------------------------------------------------
-- CONSULTAS SQL
-------------------------------------------------------------------------
-- BASICAS
-- C-01 Sesiones pendientes
select
	id_sesion,
	fecha::date,
	modalidad,
	estado,
	id_cliente
from sesion
where estado in ('Reservada', 'Reprogramada')
order by fecha;

-- C-02 Clientes con correo registrado
select
	id_cliente as id,
	concat_ws(' ', nombre, apellido) as nombre_completo,
	telefono,
	correo,
	profesion
from cliente
where correo is not null;

-- C-03 Pagos por QR que superaron los 150bs
select
	metodo,
	fecha::date,
	monto
from pago
where metodo = 'QR' and monto > 150;

-- CONSULTAS CON JOIN
-- C-04 De que pais, ciudad y zona viene cada cliente?
select
	concat_ws(' ', c.nombre, c.apellido) as nombre_completo,
	p.nombre as pais,
	ci.nombre as ciudad,
	z.nombre as zona
from cliente as c
inner join zona as z
	on c.id_zona = z.id_zona
inner join ciudad as ci
	on z.id_ciudad = ci.id_ciudad
inner join pais as p
	on p.id_pais = ci.id_pais;

-- C-05 Que flores lleva cada frasco personalizado vendido en cada boleta?
select
	dv.id_detalle_venta,
	p.nombre, 
	f.nombre
from venta as v
inner join cliente as c
	on c.id_cliente = v.id_cliente
inner join detalle_venta as dv
	on v.id_venta = dv.id_venta
inner join producto as p
	on dv.id_producto = p.id_producto
inner join detalle_frasco as df
	on dv.id_detalle_venta = df.id_detalle_venta
inner join flor_bach as f
	on f.id_flor = df.id_flor
where dv.id_producto = 1;

-- C-06 Que clientes compran productos pero nunca han tenido una sesion
select
	c.id_cliente,
	concat_ws(' ', c.nombre, c.apellido) as cliente,
	c.telefono,
	count(v.id_venta) as nro_compras
from cliente as c
left join sesion as s
	on c.id_cliente = s.id_cliente
inner join venta as v
	on v.id_cliente = c.id_cliente
where s.id_sesion is null
group by 1, 2, 3
order by 4 desc;

-- C-07 Historial completo de visitas y motivos de Paula Chavez
select
	concat_ws(' ', c.nombre, c.apellido) as cliente,
	s.id_sesion,
	s.fecha::date,
	s.numero_visita,
	m.nombre
from cliente as c
inner join sesion as s
	on c.id_cliente = s.id_cliente
inner join detalle_motivo as dm
	on dm.id_sesion = s.id_sesion
inner join motivo as m
	on m.id_motivo = dm.id_motivo
where c.nombre ilike ('paula');


-- FUNCIONES DE AGREGACION 
-- C-08 Cuanto dinero recaude en total segun el metodo de pago (QR vs. Efectivo)?
select
	metodo,
	sum(monto),
	count(id_pago)
from pago
group by metodo;

-- C-09 cuales son las Flores de Bach mas utilizadas en mis frascos personalizados?
select
	f.nombre as flor,
	count(f.id_flor) as cantidad
from detalle_venta as dv
inner join producto as p
	on p.id_producto = dv.id_producto
inner join detalle_frasco as df
	on dv.id_detalle_venta = df.id_detalle_venta
inner join flor_bach as f
	on f.id_flor = df.id_flor
where p.id_producto = 1
group by 1
order by 2 desc;

-- C-10 que pacientes son recurrentes (tienen dos o mas sesiones completadas)?
select
	c.nombre,
	c.apellido,
	count(s.id_sesion) as sesiones
from cliente as c
inner join sesion as s
	on s.id_cliente = c.id_cliente
where s.estado = 'Completada'
group by 1, 2
having (count(s.id_sesion) > 1);

-- C-11 que flores no han sido usadas todavia del catalogo en ningun frasco vendido?
select
	f.id_flor,
	f.nombre as flor_sin_uso,
	f.descripcion
from flor_bach as f
where f.id_flor not in (
	select distinct df.id_flor
	from detalle_frasco as df
	where df.id_flor is not null
)
order by 2;

-- C-12 cual es la edad y categoria de gasto total (Alto, Medio, Bajo) de cada cliente?

select
    c.id_cliente,
    concat_ws(' ', c.nombre, c.apellido) as cliente,
    coalesce(extract(year from age(current_date, c.fecha_nacimiento))::text || ' años', 'Sin dato') as edad,
    coalesce(gastos.total_pagado_bs, 0.00) as total_pagado_bs,
    case
        when coalesce(gastos.total_pagado_bs, 0) >= 600 then 'Cliente Frecuente (Alto)'
        when coalesce(gastos.total_pagado_bs, 0) >= 300 then 'Cliente Regular (Medio)'
        else 'Cliente Ocasional / Nuevo (Bajo)'
    end as segmento_cliente
from cliente as c
left join (
    select
        coalesce(s.id_cliente, v.id_cliente) as id_cliente,
        sum(p.monto) as total_pagado_bs
    from pago as p
    left join sesion as s on p.id_sesion = s.id_sesion
    left join venta as v on p.id_venta = v.id_venta
    group by coalesce(s.id_cliente, v.id_cliente)
) as gastos
    on c.id_cliente = gastos.id_cliente
order by total_pagado_bs desc, cliente asc;


-- C-13 Cuanto dinero genero en total con sesiones vs venta de productos?

select
	case
		when p.id_sesion is not null then 'Sesiones Terapeuticas'
		else 'Venta de Productos' end as tipo_ingreso,
	count(p.id_pago) as cantidad_pagos,
	sum(p.monto) as recaudado,
	round(100.0 * sum(p.monto) / (select sum(monto) from pago), 2) as porcentaje
from pago as p
group by 1
order by 3 desc;

-- C-14 Que sesiones reservadas aun deben el 50% de saldo y cuanto se retuvo por pacientes ausentes?
select
	s.id_sesion,
	concat_ws(' ', c.nombre, c.apellido) as cliente,
	s.fecha::date as fecha,
	s.estado,
	s.coste as coste_total_bs,
	sum(p.monto) as pagado_bs,
	(s.coste - sum(p.monto)) as saldo_por_pagar
from sesion as s
inner join cliente as c
	on c.id_cliente = s.id_cliente
inner join pago as p
	on s.id_sesion = p.id_sesion
where s.estado in ('Reservada', 'Ausente')
group by 1, 2, 3, 4, 5
having sum(p.monto) < s.coste
order by s.fecha;

-- C-15 Cuales son los principales motivos emocionales por los que acuden los pacientes?
select
	m.nombre as interes,
	count(dm.id_sesion) as total_sesiones
from motivo as m
inner join detalle_motivo as dm
	on dm.id_motivo = m.id_motivo
group by 1
order by total_sesiones desc;

-- C-16 Cuantas unidades y cuánto dinero genero cada producto (incluyendo precios promocionales)?
select
	p.nombre as producto,
	p.precio as precio_catalogo,
	sum(dv.cantidad) as unidades,
	sum(dv.precio_unitario * dv.cantidad) as total_ganancias
from detalle_venta as dv
inner join producto as p
	on dv.id_producto = p.id_producto
group by 1, 2
order by 4 desc;