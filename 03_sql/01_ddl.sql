---------------------------------------------------------------------------------
-- 01_ddl.sql
-- Sistema de Gestión Terapéutica y Ventas (Consultorio Carola Mansilla)
---------------------------------------------------------------------------------

create table pais (
	id_pais				integer			generated always as identity primary key,
	nombre				varchar(40)		not null unique
);

create table ciudad (
	id_ciudad			integer			generated always as identity primary key,
	id_pais				integer			not null,
	nombre				varchar(50)		not null,
	constraint fk_ciudad_pais
		foreign key (id_pais)
		references pais (id_pais)
		on delete restrict,
	constraint un_pais_nombre
		unique (id_pais, nombre)
);

create table zona (
	id_zona				integer			generated always as identity primary key,
	id_ciudad			integer			not null,
	nombre				varchar(50)		not null,
	constraint fk_zona_ciudad
		foreign key (id_ciudad)
		references ciudad (id_ciudad)
		on delete restrict,
	constraint un_ciudad_nombre
		unique (id_ciudad, nombre)
);

create table cliente (
	id_cliente			integer			generated always as identity primary key,
	nombre				varchar(60)		not null,
	apellido			varchar(60)		not null,
	fecha_nacimiento	date			check (fecha_nacimiento <= current_date),
	telefono			varchar(20)		not null,
	correo				varchar(120),
	profesion			varchar(80),
	direccion			varchar(250),
	id_zona				integer			not null,
	constraint fk_cliente_zona
		foreign key (id_zona)
		references zona (id_zona)
		on delete restrict,
	constraint check_cliente_correo
		check (correo is null or correo ilike '%@%')
);

create table sesion (
	id_sesion			integer			generated always as identity primary key,
	fecha				timestamp		not null,
	numero_visita		integer			not null check (numero_visita > 0),
	estado				varchar(20)		not null default 'Reservada'
										check (estado in ('Reservada', 'Completada', 'Cancelada', 'Reprogramada', 'Ausente')),
	coste				numeric(10, 2)	not null check (coste >= 0),
	modalidad			varchar(20)		not null check (modalidad in ('Presencial', 'Online')),
	observaciones		text,
	id_cliente			integer			not null,
	constraint fk_sesion_cliente
		foreign key (id_cliente)
		references cliente (id_cliente)
		on delete restrict
);

create table producto (
	id_producto			integer			generated always as identity primary key,
	nombre				varchar(80)		not null unique,
	descripcion			text,
	precio				numeric(10, 2)	not null check (precio > 0)
);

create table venta (
	id_venta			integer			generated always as identity primary key,
	fecha				timestamp		not null default current_timestamp,
	total				numeric(10, 2)	not null check (total >= 0),
	id_cliente			integer			not null,
	id_sesion			integer,
	constraint fk_venta_cliente
		foreign key (id_cliente)
		references cliente (id_cliente)
		on delete restrict,
	constraint fk_venta_sesion
		foreign key (id_sesion)
		references sesion (id_sesion)
		on delete restrict
);

create table detalle_venta (
	id_detalle_venta	integer			generated always as identity primary key,
	id_venta			integer			not null,
	id_producto			integer			not null,
	cantidad			integer			not null check (cantidad > 0),
	precio_unitario		numeric(10, 2)	not null check (precio_unitario > 0),
	constraint fk_detalle_venta
		foreign key (id_venta)
		references venta (id_venta)
		on delete restrict,
	constraint fk_detalle_venta_producto
		foreign key (id_producto)
		references producto (id_producto)
		on delete restrict
);

create table pago (
	id_pago				integer			generated always as identity primary key,
	fecha				timestamp		not null default current_timestamp,
	metodo				varchar(20)		not null check (metodo in ('Efectivo', 'QR')),
	monto				numeric(10, 2)	not null check (monto > 0),
	id_sesion			integer,
	id_venta			integer			unique,
	constraint fk_pago_sesion
		foreign key (id_sesion)
		references sesion (id_sesion)
		on delete restrict,
	constraint fk_pago_venta
		foreign key (id_venta)
		references venta (id_venta)
		on delete restrict,
	constraint check_pago_origen_exclusivo
		check (
			(id_sesion is not null and id_venta is null) or
			(id_sesion is null and id_venta is not null)
		)
);

create table motivo (
	id_motivo			integer			generated always as identity primary key,
	nombre				varchar(80)		not null unique
);

create table detalle_motivo (
	id_detalle_motivo	integer			generated always as identity primary key,
	id_motivo			integer			not null,
	id_sesion			integer			not null,
	constraint fk_detalle_motivo
		foreign key (id_motivo)
		references motivo (id_motivo)
		on delete restrict,
	constraint fk_detalle_motivo_sesion
		foreign key (id_sesion)
		references sesion (id_sesion)
		on delete restrict,
	constraint uq_detalle_motivo
		unique (id_sesion, id_motivo)
);

create table flor_bach (
	id_flor				integer			generated always as identity primary key,
	nombre				varchar(50)		not null unique,
	descripcion			text			not null
);

create table detalle_flor (
	id_detalle_flor		integer			generated always as identity primary key,
	id_flor				integer			not null,
	id_sesion			integer			not null,
	constraint fk_detalle_flor
		foreign key (id_flor)
		references flor_bach (id_flor)
		on delete restrict,
	constraint fk_detalle_flor_sesion
		foreign key (id_sesion)
		references sesion (id_sesion)
		on delete restrict,
	constraint uq_detalle_flor
		unique (id_sesion, id_flor)
);

create table detalle_frasco (
	id_detalle_frasco	integer			generated always as identity primary key,
	id_flor				integer			not null,
	id_detalle_venta	integer			not null,
	constraint fk_detalle_frasco_flor
		foreign key (id_flor)
		references flor_bach (id_flor)
		on delete restrict,
	constraint fk_detalle_frasco_venta
		foreign key (id_detalle_venta)
		references detalle_venta (id_detalle_venta)
		on delete restrict,
	constraint uq_detalle_frasco
		unique (id_detalle_venta, id_flor)
);