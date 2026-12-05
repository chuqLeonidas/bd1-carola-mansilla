-- -------------------------------------------------------------------------
-- 02_datos.sql
-- Carga inicial de catalogos y datos de prueba
-- ------------------------------------------------------------------------


-- Funcion para agrupar todo y que ejecute y en caso de error que haga rollback
begin;

-- 1. paises
insert into pais (nombre) values
('Bolivia'),
('Argentina');

-- 2. ciudades
insert into ciudad (id_pais, nombre) values
(1, 'Santa Cruz de la Sierra'),
(1, 'Cochabamba'),
(1, 'La Paz'),
(1, 'El Alto'),
(2, 'Buenos Aires');

-- 3. zonas
insert into zona (id_ciudad, nombre) values
(1, 'Sin Zona'),
(1, 'Zona Norte'),
(1, 'Zona Sur'),
(1, 'Zona Este'),
(1, 'Zona Oeste'),
(1, 'Centro'),
(2, 'Sin Zona'),
(2, 'Zona Sur'),
(2, 'Terminal'),
(2, 'Beijing'),
(2, 'Zona Norte'),
(3, 'Sin Zona'),
(3, 'Zona Sur'),
(3, 'Sopocachi'),
(3, 'La Terminal'),
(4, 'Sin Zona'),
(5, 'Sin Zona');

-- 4. motivos / interes
insert into motivo (nombre) values
('Ansiedad'),
('Estres'),
('Depresion'),
('Trauma'),
('Insomio'),
('Miedo'),
('Panico'),
('Separacion/Divorcio'),
('Baja Autoestima'),
('Intolerancia'),
('Rigidez');

-- 5. catalogo flores de bach
insert into flor_bach (nombre, descripcion) values
('Agrimony', 'Tortura mental detrás de una cara alegre; ocultamiento de preocupaciones.'),
('Aspen', 'Miedos o presagios vagos de origen desconocido.'),
('Beech', 'Intolerancia, crítica excesiva hacia los demás.'),
('Centaury', 'Dificultad para decir no, sometimiento y complacencia excesiva.'),
('Cerato', 'Falta de confianza en el propio criterio; búsqueda constante de confirmación.'),
('Cherry Plum', 'Miedo a perder el control mental o emocional; impulsos contenidos.'),
('Chestnut Bud', 'Repetición de los mismos errores por falta de observación.'),
('Chicory', 'Posesividad afectiva, sobreprotección y demanda de atención.'),
('Clematis', 'Soñar despierto, falta de interés en el presente, distracción.'),
('Crab Apple', 'Sensación de impureza física o mental; perfeccionismo con detalles.'),
('Elm', 'Abrumamiento temporal por exceso de responsabilidades.'),
('Gentian', 'Desánimo y duda tras un contratiempo o retraso.'),
('Gorse', 'Desesperanza profunda y rendición ante una situación.'),
('Heather', 'Egocentrismo, locuacidad y necesidad constante de ser escuchado.'),
('Holly', 'Celos, envidia, desconfianza, rabia o rencor.'),
('Honeysuckle', 'Nostalgia excesiva y apego al pasado.'),
('Hornbeam', 'Cansancio mental anticipado ante la rutina diaria ("lunes por la mañana").'),
('Impatiens', 'Impaciencia, irritabilidad y tensión por ritmo acelerado.'),
('Larch', 'Falta de confianza en sí mismo y miedo al fracaso.'),
('Mimulus', 'Miedos conocidos y concretos (enfermedad, hablar en público, soledad).'),
('Mustard', 'Tristeza profunda o melancolía repentina sin causa aparente.'),
('Oak', 'Lucha incansable más allá del agotamiento; exceso de sentido del deber.'),
('Olive', 'Agotamiento físico y mental extremo tras un largo esfuerzo.'),
('Pine', 'Culpa, autorreproche y asumir responsabilidades ajenas.'),
('Red Chestnut', 'Preocupación excesiva y temor por el bienestar de los seres queridos.'),
('Rock Rose', 'Terror, pánico agudo o parálisis por emergencia.'),
('Rock Water', 'Autoexigencia rígida, represión y perfeccionismo moral.'),
('Scleranthus', 'Indecisión constante entre dos opciones y cambios de humor.'),
('Star of Bethlehem', 'Secuelas de shock, trauma físico o emocional reciente o antiguo.'),
('Sweet Chestnut', 'Angustia extrema al límite de la resistencia emocional.'),
('Vervain', 'Entusiasmo excesivo, tensión nerviosa e hiperactividad mental.'),
('Vine', 'Dominancia, inflexibilidad y autoritarismo.'),
('Walnut', 'Protección frente a influencias externas y adaptación a grandes cambios.'),
('Water Violet', 'Orgullo reservado, aislamiento y dificultad para abrirse.'),
('White Chestnut', 'Pensamientos repetitivos, diálogo interno incesante e insomnio.'),
('Wild Oat', 'Incertidumbre sobre el rumbo vocacional o propósito de vida.'),
('Wild Rose', 'Apatía, resignación y falta de motivación vital.'),
('Willow', 'Resentimiento, amargura y sensación de injusticia.');

-- 6. catalogo productos
insert into producto (nombre, descripcion, precio) values
('Frasco Personalizado 30ml', 'Preparado floral individualizado según evaluación terapéutica o solicitud directa.', 150.00),
('Rescue Remedy 30ml', 'Fórmula estándar de 5 esencias: Rock Rose, Impatiens, Clematis, Star of Bethlehem y Cherry Plum.', 150.00),
('Esencia Individual 30ml', 'Frasco preparado con una única esencia floral específica del sistema Bach.', 130.00);

-- 7. clientes
insert into cliente (nombre, apellido, fecha_nacimiento, telefono, correo, profesion, direccion, id_zona) values
('Paula', 'Chávez', '1994-05-12', '70011223', 'paula.chavez@gmail.com', 'Arquitecta', 'Av. San Martín #420', 2),
('Valeria', 'Mendoza', '1988-11-03', '71022334', 'valeria.mendoza@hotmail.com', 'Médica Pediatra', 'Calle Los Gomeros #115', 2),
('Carlos', 'Rojas', '1991-02-19', '72133445', 'carlos.rojas@gmail.com', 'Ingeniero Civil', 'Av. Busch y 3er Anillo #88', 5),
('Mariana', 'Salazar', '1997-08-25', '73144556', 'mariana.salazar@gmail.com', 'Diseñadora Gráfica', 'Condominio Las Palmas Torre B', 3),
('Fernando', 'Gutiérrez', '1982-01-30', '74155667', 'fgutierrez@empresa.bo', 'Administrador', 'Calle Bolívar #210', 6),
('Lucía', 'Paredes', '1995-09-14', '69066778', 'lucia.paredes@gmail.com', 'Psicóloga', 'Av. América y Beijing #302', 10),
('Andrea', 'Vargas', '1990-04-07', '75077889', 'andrea.vargas@yahoo.com', 'Contadora', 'Av. Panamericana #512', 8),
('Diego', 'Antelo', '1985-12-18', '76088990', null, null, 'Av. Banzer Km 6', 2),
('Sofía', 'Torrico', '1999-07-22', '77099001', 'sofia.torrico@gmail.com', 'Estudiante', 'Calle Belisario Salinas #140', 14),
('Camila', 'Navarro', '1993-03-11', '78911223', 'camila.navarro@gmail.com', 'Consultora', null, 16),
('Mateo', 'Pereira', '1989-10-05', '+5491133445566', 'mateo.pereira@gmail.com', 'Docente', null, 17),
('Gabriela', 'Suárez', '1979-06-28', '78011224', 'gabriela.suarez@gmail.com', 'Abogada', 'Calle 4 Oeste #77', 5),
('Rodrigo', 'Paz', null, '78522335', null, 'Chef', 'Av. Beni #910', 2),
('Elena', 'Castillo', '1984-08-09', '79033446', 'elena.castillo@gmail.com', null, null, 1),
('Natalia', 'Ibáñez', '2001-01-20', '69144557', 'natalia.ibanez@gmail.com', null, null, 4),
('Jorge', 'Morales', null, '69255668', null, 'Empresario', 'Radial 19 #330', 3);

-- 8. sesiones
insert into sesion (fecha, numero_visita, estado, coste, modalidad, observaciones, id_cliente) values
('2026-09-10 10:00:00', 1, 'Completada', 200.00, 'Presencial', 'Primera sesión; sobrecarga laboral y dificultad para conciliar el sueño.', 1),
('2026-10-08 10:00:00', 2, 'Completada', 200.00, 'Presencial', 'Evolución positiva en descanso; se ajusta fórmula para límites personales.', 1),
('2026-11-12 10:30:00', 3, 'Completada', 200.00, 'Presencial', 'Cierre de etapa laboral; se prepara frasco de refuerzo.', 1),
('2026-09-18 16:00:00', 1, 'Completada', 200.00, 'Presencial', 'Agotamiento físico tras guardias hospitalarias.', 2),
('2026-10-20 16:00:00', 2, 'Completada', 200.00, 'Presencial', 'Mayor energía; persiste preocupación por entorno familiar.', 2),
('2026-09-25 11:00:00', 1, 'Completada', 200.00, 'Presencial', 'Tensión por entrega de obra y falta de paciencia.', 3),
('2026-10-02 15:00:00', 1, 'Completada', 200.00, 'Presencial', 'Inseguridad creativa y autocrítica elevada.', 4),
('2026-10-15 09:30:00', 1, 'Completada', 200.00, 'Presencial', 'Duelo reciente; contención emocional inicial.', 5),
('2026-11-05 09:30:00', 2, 'Completada', 200.00, 'Presencial', 'Proceso de aceptación; se cambia mezcla floral al cierre.', 5),
('2026-10-19 17:00:00', 1, 'Completada', 200.00, 'Online', 'Sesión por videollamada desde Cochabamba; ansiedad por mudanza.', 6),
('2026-10-28 18:00:00', 1, 'Completada', 200.00, 'Online', 'Atención online desde El Alto; adaptación migratoria.', 10),
('2026-11-04 18:00:00', 1, 'Completada', 200.00, 'Online', 'Atención online desde Buenos Aires; crisis vocacional.', 11),
('2026-11-18 11:00:00', 1, 'Ausente', 200.00, 'Presencial', 'No asistió sin aviso previo; pierde adelanto del 50%.', 7),
('2026-11-22 15:30:00', 1, 'Cancelada', 200.00, 'Presencial', null, 8),
('2026-12-05 10:00:00', 1, 'Reprogramada', 200.00, 'Presencial', 'Movida de fecha a solicitud de la paciente.', 9),
('2026-12-10 16:30:00', 1, 'Reservada', 200.00, 'Presencial', null, 12);

-- 9. detalle_motivo
insert into detalle_motivo (id_sesion, id_motivo) values
(1, 2), (1, 5),
(2, 9),
(3, 2), (3, 11),
(4, 2),
(5, 1),
(6, 1), (6, 10),
(7, 6), (7, 9),
(8, 3), (8, 4),
(9, 3), (9, 5),
(10, 1), (10, 6),
(11, 1),
(12, 8),
(15, 7),
(16, 1);

-- 10. detalle_flor
insert into detalle_flor (id_sesion, id_flor) values
(1, 11), (1, 35), (1, 23),
(2, 4), (2, 33),
(3, 33), (3, 36),
(4, 23), (4, 22),
(5, 25), (5, 33),
(6, 18), (6, 31),
(7, 19), (7, 10),
(8, 29), (8, 16),
(9, 29), (9, 33),
(10, 20), (10, 33),
(11, 33), (11, 16),
(12, 36), (12, 28);

-- 11. ventas
insert into venta (fecha, total, id_cliente, id_sesion) values
('2026-09-10 11:05:00', 150.00, 1, 1),
('2026-10-08 11:05:00', 150.00, 1, 2),
('2026-11-12 11:35:00', 150.00, 1, 3),
('2026-11-12 11:45:00', 150.00, 1, 3),
('2026-09-18 17:05:00', 150.00, 2, 4),
('2026-10-20 17:05:00', 260.00, 2, 5),
('2026-09-25 12:05:00', 150.00, 3, 6),
('2026-10-02 16:05:00', 150.00, 4, 7),
('2026-10-15 10:35:00', 150.00, 5, 8),
('2026-11-05 10:35:00', 150.00, 5, 9),
('2026-10-19 18:15:00', 150.00, 6, 10),
('2026-11-01 14:20:00', 150.00, 14, null),
('2026-11-08 16:10:00', 150.00, 15, null),
('2026-11-15 12:00:00', 260.00, 16, null),
('2026-11-20 17:30:00', 130.00, 13, null),
('2026-11-26 10:15:00', 300.00, 14, null);

-- 12. detalle_venta
insert into detalle_venta (id_venta, id_producto, cantidad, precio_unitario) values
(1, 1, 1, 150.00),
(2, 1, 1, 150.00),
(3, 1, 1, 150.00),
(4, 2, 1, 150.00),
(5, 1, 1, 150.00),
(6, 1, 1, 130.00),
(6, 1, 1, 130.00),
(7, 1, 1, 150.00),
(8, 1, 1, 150.00),
(9, 1, 1, 150.00),
(10, 1, 1, 150.00),
(11, 1, 1, 150.00),
(12, 1, 1, 150.00),
(13, 2, 1, 150.00),
(14, 1, 1, 130.00),
(14, 1, 1, 130.00),
(15, 3, 1, 130.00),
(16, 1, 1, 150.00),
(16, 2, 1, 150.00);

-- 13. detalle_frasco
insert into detalle_frasco (id_detalle_venta, id_flor) values
(1, 11), (1, 35), (1, 23),
(2, 4), (2, 33),
(3, 33), (3, 36),
(5, 23), (5, 22),
(6, 25), (6, 33),
(7, 20), (7, 29),
(8, 18), (8, 31),
(9, 19), (9, 10),
(10, 29), (10, 16),
(11, 29), (11, 33), (11, 20),
(12, 20), (12, 33),
(13, 1), (13, 35),
(15, 11), (15, 22),
(16, 18), (16, 35),
(17, 26),
(18, 33), (18, 12);

-- 14. pagos
insert into pago (fecha, metodo, monto, id_sesion, id_venta) values
-- pago sesiones
('2026-09-10 11:00:00', 'QR', 200.00, 1, null),
('2026-10-08 11:00:00', 'Efectivo', 200.00, 2, null),
('2026-11-12 11:30:00', 'QR', 200.00, 3, null),
('2026-09-18 17:00:00', 'QR', 200.00, 4, null),
('2026-10-20 17:00:00', 'QR', 200.00, 5, null),
('2026-09-25 12:00:00', 'Efectivo', 200.00, 6, null),
('2026-10-02 16:00:00', 'QR', 200.00, 7, null),
('2026-10-15 10:30:00', 'Efectivo', 200.00, 8, null),
('2026-11-05 10:30:00', 'QR', 200.00, 9, null),
('2026-10-19 18:00:00', 'QR', 200.00, 10, null),
('2026-10-28 19:00:00', 'QR', 200.00, 11, null),
('2026-11-04 19:00:00', 'QR', 200.00, 12, null),
('2026-11-15 09:00:00', 'QR', 100.00, 13, null),
('2026-12-01 14:00:00', 'QR', 100.00, 16, null),
--pago ventas
('2026-09-10 11:05:00', 'QR', 150.00, null, 1),
('2026-10-08 11:05:00', 'Efectivo', 150.00, null, 2),
('2026-11-12 11:35:00', 'QR', 150.00, null, 3),
('2026-11-12 11:45:00', 'Efectivo', 150.00, null, 4),
('2026-09-18 17:05:00', 'QR', 150.00, null, 5),
('2026-10-20 17:05:00', 'QR', 260.00, null, 6),
('2026-09-25 12:05:00', 'Efectivo', 150.00, null, 7),
('2026-10-02 16:05:00', 'QR', 150.00, null, 8),
('2026-10-15 10:35:00', 'Efectivo', 150.00, null, 9),
('2026-11-05 10:35:00', 'QR', 150.00, null, 10),
('2026-10-19 18:15:00', 'QR', 150.00, null, 11),
('2026-11-01 14:20:00', 'QR', 150.00, null, 12),
('2026-11-08 16:10:00', 'Efectivo', 150.00, null, 13),
('2026-11-15 12:00:00', 'QR', 260.00, null, 14),
('2026-11-20 17:30:00', 'Efectivo', 130.00, null, 15),
('2026-11-26 10:15:00', 'QR', 300.00, null, 16);

commit;