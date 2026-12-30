// Todos los datos de la demostración. Personas, proveedores y montos son inventados.

export const PERSONAS = [
  { id: 'camila', nombre: 'Camila Rojas', cargo: 'Colaboradora', iniciales: 'CR', correo: 'camila.rojas@example.com', crea: true, saldo: 20 },
  { id: 'diego', nombre: 'Diego Muñoz', cargo: 'Jefatura', iniciales: 'DM', correo: 'diego.munoz@example.com', crea: true, saldo: 20 },
  { id: 'valentina', nombre: 'Valentina Soto', cargo: 'Finanzas', iniciales: 'VS', correo: 'valentina.soto@example.com' },
  { id: 'andrea', nombre: 'Andrea Pérez', cargo: 'Recursos Humanos', iniciales: 'AP', correo: 'andrea.perez@example.com' },
  { id: 'martin', nombre: 'Martín Silva', cargo: 'Gerencia', iniciales: 'MS', correo: 'martin.silva@example.com', veTodo: true },
];

export const PASOS = {
  jefatura: { nombre: 'Jefatura', persona: 'diego', reemplazo: 'martin' },
  finanzas: { nombre: 'Finanzas', persona: 'valentina' },
  rrhh: { nombre: 'Recursos Humanos', persona: 'andrea' },
  gerencia: { nombre: 'Gerencia', persona: 'martin' },
};

// Montos de corte de las compras. "hasta: null" significa sin tope.
export const TRAMOS_COMPRA = [
  { hasta: 200000, ruta: ['jefatura'] },
  { hasta: 1000000, ruta: ['jefatura', 'finanzas'] },
  { hasta: null, ruta: ['jefatura', 'finanzas', 'gerencia'] },
];

export const TIPOS = {
  compra: { nombre: 'Compra', ayuda: 'Un producto o servicio para el trabajo' },
  reembolso: { nombre: 'Reembolso', ayuda: 'Un gasto que ya pagaste', ruta: ['jefatura', 'finanzas'] },
  vacaciones: { nombre: 'Vacaciones', ayuda: 'Días libres con cargo a tu saldo', ruta: ['jefatura', 'rrhh'] },
};

export const ESTADOS = {
  borrador: 'Borrador',
  revision: 'En revisión',
  devuelta: 'Devuelta',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
  anulada: 'Anulada',
};

export const COMENTARIO_MINIMO = 5;

// Feriados nacionales de Chile. Fuentes y forma de comprobación: LEEME.md.
export const FERIADOS = {
  '2026-01-01': 'Año Nuevo',
  '2026-04-03': 'Viernes Santo',
  '2026-04-04': 'Sábado Santo',
  '2026-05-01': 'Día Nacional del Trabajo',
  '2026-05-21': 'Día de las Glorias Navales',
  '2026-06-21': 'Día Nacional de los Pueblos Indígenas',
  '2026-06-29': 'San Pedro y San Pablo',
  '2026-07-16': 'Día de la Virgen del Carmen',
  '2026-08-15': 'Asunción de la Virgen',
  '2026-09-18': 'Independencia Nacional',
  '2026-09-19': 'Día de las Glorias del Ejército',
  '2026-10-12': 'Encuentro de Dos Mundos',
  '2026-10-31': 'Día de las Iglesias Evangélicas y Protestantes',
  '2026-11-01': 'Día de Todos los Santos',
  '2026-12-08': 'Inmaculada Concepción',
  '2026-12-25': 'Navidad',
  '2027-01-01': 'Año Nuevo',
  '2027-03-26': 'Viernes Santo',
  '2027-03-27': 'Sábado Santo',
  '2027-05-01': 'Día Nacional del Trabajo',
  '2027-05-21': 'Día de las Glorias Navales',
  '2027-06-21': 'Día Nacional de los Pueblos Indígenas',
  '2027-06-28': 'San Pedro y San Pablo',
  '2027-07-16': 'Día de la Virgen del Carmen',
  '2027-08-15': 'Asunción de la Virgen',
  '2027-09-17': 'Feriado adicional de Fiestas Patrias',
  '2027-09-18': 'Independencia Nacional',
  '2027-09-19': 'Día de las Glorias del Ejército',
  '2027-10-11': 'Encuentro de Dos Mundos',
  '2027-10-31': 'Día de las Iglesias Evangélicas y Protestantes',
  '2027-11-01': 'Día de Todos los Santos',
  '2027-12-08': 'Inmaculada Concepción',
  '2027-12-25': 'Navidad',
  '2028-01-01': 'Año Nuevo',
  '2028-04-14': 'Viernes Santo',
  '2028-04-15': 'Sábado Santo',
  '2028-05-01': 'Día Nacional del Trabajo',
  '2028-05-21': 'Día de las Glorias Navales',
  '2028-06-20': 'Día Nacional de los Pueblos Indígenas',
  '2028-06-26': 'San Pedro y San Pablo',
  '2028-07-16': 'Día de la Virgen del Carmen',
  '2028-08-15': 'Asunción de la Virgen',
  '2028-09-18': 'Independencia Nacional',
  '2028-09-19': 'Día de las Glorias del Ejército',
  '2028-10-09': 'Encuentro de Dos Mundos',
  '2028-10-27': 'Día de las Iglesias Evangélicas y Protestantes',
  '2028-11-01': 'Día de Todos los Santos',
  '2028-12-08': 'Inmaculada Concepción',
  '2028-12-25': 'Navidad',
};

// Solicitudes iniciales. Cada acción es [días hábiles atrás, hora, acción, comentario].
// Se reproducen con las mismas reglas que usa la pantalla (logica.js), en orden de fecha.
// Fechas: { habilesAtras: n } o { semanas: n, dia: 1 a 5 } contadas desde el lunes de esta semana.
export const SOLICITUDES_INICIALES = [
  // Compras
  { autor: 'camila', tipo: 'compra',
    datos: { que: 'Dos sillas ergonómicas', proveedor: 'Muebles Andamio', monto: 389900, motivo: 'Reemplazan las del puesto de atención, que ya no se pueden regular.' },
    acciones: [
      [24, '09:12', 'enviar'], [24, '15:40', 'aprobar'],
      [23, '11:05', 'devolver', 'Indica si el valor incluye el despacho.'],
      [22, '09:30', 'corregir', 'Sí, lo incluye. Lo dejé escrito en el motivo.', { motivo: 'Reemplazan las del puesto de atención, que ya no se pueden regular. El valor incluye despacho.' }],
      [22, '12:18', 'aprobar'], [20, '10:02', 'aprobar', 'Con cargo al presupuesto de oficina.'],
    ] },
  { autor: 'diego', tipo: 'compra',
    datos: { que: 'Equipo de respaldo de datos', proveedor: 'Nodo Sur Tecnología', monto: 2480000, motivo: 'El equipo actual está al 94% de su capacidad.' },
    acciones: [
      [19, '10:20', 'enviar'], [18, '09:45', 'aprobar'], [16, '16:10', 'aprobar', 'Hay presupuesto disponible.'],
      [15, '11:30', 'aprobar', 'De acuerdo. Coordinar la instalación fuera de horario.'],
    ] },
  { autor: 'diego', tipo: 'compra',
    datos: { que: 'Cambio de mobiliario de la recepción', proveedor: 'Taller Alerce', monto: 3900000, motivo: 'Renovar mesones y asientos de la entrada.' },
    acciones: [
      [17, '12:00', 'enviar'], [16, '10:15', 'aprobar'],
      [14, '15:25', 'rechazar', 'No está en el presupuesto de este año. Se puede proponer para el próximo.'],
    ] },
  { autor: 'camila', tipo: 'compra',
    datos: { que: 'Licencia anual de diseño', proveedor: 'Trazo Digital', monto: 184900, motivo: 'La licencia actual vence a fin de mes.' },
    acciones: [[8, '11:10', 'enviar'], [7, '09:20', 'aprobar', 'Renovar por un año.']] },
  { autor: 'camila', tipo: 'compra',
    datos: { que: 'Impresora de etiquetas', proveedor: 'Papel y Punto', monto: 318000, motivo: 'Rotular los despachos sin hacerlo a mano.' },
    acciones: [
      [6, '10:40', 'enviar'], [5, '12:35', 'aprobar'],
      [3, '16:05', 'devolver', 'Falta indicar cuántos rollos vienen incluidos y la garantía.'],
    ] },
  { autor: 'camila', tipo: 'compra',
    datos: { que: 'Tres monitores de 27 pulgadas', proveedor: 'Nodo Sur Tecnología', monto: 1260000, motivo: 'Para las tres personas que revisan planos todo el día.' },
    acciones: [[7, '09:50', 'enviar'], [6, '11:25', 'aprobar', 'Es prioritario para el equipo.'], [4, '10:30', 'aprobar']] },
  { autor: 'diego', tipo: 'compra',
    datos: { que: 'Proyector para la sala de reuniones', proveedor: 'Imagen Clara', monto: 649000, motivo: 'El actual se apaga durante las presentaciones.' },
    acciones: [[4, '15:15', 'enviar'], [2, '09:35', 'aprobar']] },
  { autor: 'camila', tipo: 'compra',
    datos: { que: 'Curso de planillas avanzadas', proveedor: 'Aula Abierta', monto: 240000, motivo: 'Para preparar el informe mensual con menos trabajo manual.' },
    acciones: [[3, '10:05', 'enviar'], [1, '12:10', 'aprobar']] },
  { autor: 'camila', tipo: 'compra',
    datos: { que: 'Teclado y mouse inalámbricos', proveedor: 'Papel y Punto', monto: 74900, motivo: 'Reemplazo por falla del teclado actual.' },
    acciones: [[1, '09:25', 'enviar']] },
  { autor: 'camila', tipo: 'compra',
    datos: { que: 'Disco externo de 2 TB', proveedor: '', monto: 96000, motivo: '' },
    acciones: [[2, '17:20', 'guardar']] },

  // Reembolsos
  { autor: 'diego', tipo: 'reembolso',
    datos: { motivo: 'Pasajes a Concepción por visita a terreno', monto: 86300, fecha: { habilesAtras: 14 }, comprobante: 'pasajes-concepcion.pdf' },
    acciones: [[13, '09:40', 'enviar'], [12, '10:55', 'aprobar'], [11, '15:00', 'aprobar']] },
  { autor: 'camila', tipo: 'reembolso',
    datos: { motivo: 'Estacionamiento por reunión externa', monto: 9500, fecha: { habilesAtras: 30 }, comprobante: 'estacionamiento.jpg' },
    acciones: [[12, '16:30', 'enviar'], [11, '09:15', 'rechazar', 'Este gasto ya se pagó con la caja chica.']] },
  { autor: 'camila', tipo: 'reembolso',
    datos: { motivo: 'Taxi a la visita de un cliente', monto: 18400, fecha: { habilesAtras: 9 }, comprobante: 'boleta-taxi.jpg' },
    acciones: [[9, '17:05', 'enviar'], [8, '09:30', 'aprobar'], [5, '11:45', 'aprobar']] },
  { autor: 'camila', tipo: 'reembolso',
    datos: { motivo: 'Envío de muestras a regiones', monto: 14900, fecha: { habilesAtras: 7 }, comprobante: 'envio-muestras.pdf' },
    acciones: [[6, '15:50', 'enviar'], [6, '16:20', 'anular', 'La ingresé dos veces.']] },
  { autor: 'diego', tipo: 'reembolso',
    datos: { motivo: 'Materiales para el taller de inducción', monto: 57800, fecha: { habilesAtras: 6 }, comprobante: 'boleta-materiales.pdf' },
    acciones: [[5, '10:10', 'enviar'], [3, '12:40', 'aprobar']] },
  { autor: 'diego', tipo: 'reembolso',
    datos: { motivo: 'Alojamiento por capacitación', monto: 92000, fecha: { habilesAtras: 4 }, comprobante: 'alojamiento.pdf' },
    acciones: [[2, '11:35', 'enviar']] },
  { autor: 'camila', tipo: 'reembolso',
    datos: { motivo: 'Almuerzo con proveedor', monto: 42600, fecha: { habilesAtras: 3 }, comprobante: 'boleta-almuerzo.jpg' },
    acciones: [[2, '15:30', 'enviar']] },

  // Vacaciones
  { autor: 'camila', tipo: 'vacaciones',
    datos: { desde: { semanas: -3, dia: 1 }, hasta: { semanas: -3, dia: 5 } },
    acciones: [[35, '10:00', 'enviar'], [34, '11:20', 'aprobar'], [33, '09:55', 'aprobar', 'Registradas.']] },
  { autor: 'diego', tipo: 'vacaciones',
    datos: { desde: { semanas: 1, dia: 4 }, hasta: { semanas: 1, dia: 5 } },
    acciones: [[12, '09:05', 'enviar'], [11, '16:45', 'anular', 'Cambio de planes.']] },
  { autor: 'diego', tipo: 'vacaciones',
    datos: { desde: { semanas: 3, dia: 1 }, hasta: { semanas: 3, dia: 5 } },
    acciones: [[10, '12:30', 'enviar'], [9, '10:25', 'aprobar'], [8, '15:35', 'aprobar', 'Aprobadas. Deja a alguien a cargo de tus pendientes.']] },
  { autor: 'camila', tipo: 'vacaciones',
    datos: { desde: { semanas: 2, dia: 3 }, hasta: { semanas: 2, dia: 5 } },
    acciones: [
      [7, '16:15', 'enviar'], [6, '09:10', 'aprobar'],
      [4, '12:05', 'devolver', 'Esos días coinciden con el cierre de inventario. ¿Puedes moverlos una semana?'],
    ] },
  { autor: 'diego', tipo: 'vacaciones',
    datos: { desde: { semanas: 9, dia: 1 }, hasta: { semanas: 9, dia: 5 } },
    acciones: [[4, '09:20', 'enviar'], [2, '16:00', 'aprobar']] },
  { autor: 'camila', tipo: 'vacaciones',
    datos: { desde: { semanas: 6, dia: 1 }, hasta: { semanas: 7, dia: 3 } },
    acciones: [[3, '11:50', 'enviar'], [1, '10:45', 'aprobar', 'El equipo queda cubierto.']] },
  { autor: 'camila', tipo: 'vacaciones',
    datos: { desde: { semanas: 12, dia: 3 }, hasta: { semanas: 12, dia: 5 } },
    acciones: [[1, '17:10', 'guardar']] },
];

// Textos del recorrido guiado.
export const RECORRIDO = {
  compra: { que: 'Notebook para el equipo de proyectos', proveedor: 'Nodo Sur Tecnología', monto: 850000, motivo: 'El equipo actual tarda varios minutos en abrir los planos.' },
  devolucion: 'Falta la cotización. Agrega su número y hasta cuándo es válida.',
  correccion: { motivo: 'El equipo actual tarda varios minutos en abrir los planos. Cotización N.º 2087, válida por 30 días.' },
  respuesta: 'Agregué el número de la cotización y su vigencia.',
};
