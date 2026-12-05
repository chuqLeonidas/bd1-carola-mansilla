-- ----------------------------------------------------------------------------------
-- 04_dml.sql
-- Operaciones DML controladas (INSERT, UPDATE y DELETE con WHERE y verificación)
-- ----------------------------------------------------------------------------------


-- 1. INSERT: Registro de nuevo cliente, motivo de prueba y nueva reserva
insert into cliente (nombre, apellido, fecha_nacimiento, telefono, correo, profesion, direccion, id_zona)
values ('Andrés', 'Vaca', '1992-07-14', '76543210', 'andres.vaca@gmail.com', 'Contador', 'Av. Cristo Redentor Km 4', 2);

insert into motivo (nombre)
values ('Motivo Temporal Prueba');

insert into sesion (fecha, numero_visita, estado, coste, modalidad, observaciones, id_cliente)
values (
    '2026-12-15 09:30:00',
    1,
    'Reservada',
    200.00,
    'Presencial',
    null,
    (select max(id_cliente) from cliente where nombre = 'Andrés' and apellido = 'Vaca')
);

-- Verificacion
select * from cliente where nombre = 'Andrés' and apellido = 'Vaca';
select * from sesion where id_cliente = (select max(id_cliente) from cliente where nombre = 'Andrés' and apellido = 'Vaca');


-- 2. UPDATE CON WHERE: Completar sesion reprogramada y actualizar datos de contacto
-- Estado antes
select id_sesion, fecha, estado, observaciones
from sesion
where id_sesion = 15;

select id_cliente, nombre, apellido, correo, profesion
from cliente
where id_cliente = 8;

-- Ejecucion
update sesion
set estado = 'Completada',
    observaciones = 'Sesión realizada tras reprogramación; manejo de crisis de pánico.'
where id_sesion = 15;

update cliente
set correo = 'diego.antelo@gmail.com',
    profesion = 'Comerciante Importador'
where id_cliente = 8;

-- Estado despues
select id_sesion, fecha, estado, observaciones
from sesion
where id_sesion = 15;

select id_cliente, nombre, apellido, correo, profesion
from cliente
where id_cliente = 8;


-- 3. DELETE CON WHERE: Eliminacion segura de registros sin dependencias hijas
-- Verificacion
select * from motivo where nombre = 'Motivo Temporal Prueba';
select id_sesion, estado, id_cliente from sesion where id_sesion = 14;

-- Eliminacion controlada
delete from motivo
where nombre = 'Motivo Temporal Prueba';

delete from sesion
where id_sesion = 14
  and estado = 'Cancelada';

-- Verificación posterior
select * from motivo where nombre = 'Motivo Temporal Prueba';
select * from sesion where id_sesion = 14;