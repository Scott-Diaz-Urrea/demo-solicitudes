// Pantalla y eventos. Las reglas viven en logica.js; aquí solo se muestran y se piden.
// Todo texto se inserta como texto (nunca como HTML).

import { PERSONAS, PASOS, TRAMOS_COMPRA, TIPOS, ESTADOS, FERIADOS, COMENTARIO_MINIMO, RECORRIDO } from './datos.js';
import * as L from './logica.js';

const CLAVE = 'demo-solicitudes';
const $ = (id) => document.getElementById(id);

/* ---------- Construcción de elementos ---------- */

function h(etiqueta, props, ...hijos) {
  const [nombre, ...clases] = etiqueta.split('.');
  const el = document.createElement(nombre || 'div');
  if (clases.length) el.className = clases.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...hijos.flat(3).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}

const TRAZOS = {
  borrador: 'M4 20l1-4L16 5l3 3L8 19z',
  revision: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  devuelta: 'M9 6L4 11l5 5M4 11h10a6 6 0 0 1 6 6v1',
  aprobada: 'M5 12.5l4.5 4.5L19 7',
  rechazada: 'M6 6l12 12M18 6L6 18',
  anulada: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM6 18L18 6',
  bandeja: 'M4 13h4l2 3h4l2-3h4M4 13l3-8h10l3 8v6H4z',
  nueva: 'M12 5v14M5 12h14',
  todas: 'M4 6h16M4 12h16M4 18h16',
  resumen: 'M5 20v-7M12 20V5M19 20v-11',
  reglas: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7',
  volver: 'M15 5l-7 7 7 7',
  descarga: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  compra: 'M4 5h2l2 10h9l2-7H7M9 19.5h.01M16 19.5h.01',
  reembolso: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  vacaciones: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
  abajo: 'M6 9l6 6 6-6',
};
function icono(nombre) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icono');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', TRAZOS[nombre]);
  svg.append(p);
  return svg;
}

const avatar = (p) => h(`span.avatar.de-${p.id}`, { 'aria-hidden': 'true' }, p.iniciales);
const chip = (estado) => h(`span.chip.${estado}`, null, icono(estado), ESTADOS[estado]);

/* ---------- Textos de fecha ---------- */

const formato = (opciones) => new Intl.DateTimeFormat('es-CL', opciones);
const F_DIA = formato({ day: 'numeric', month: 'short', year: 'numeric' });
const F_CORTA = formato({ day: 'numeric', month: 'short' });
const F_NOMBRE = formato({ weekday: 'short' });
const F_SEMANA = { format: (f) => `${F_NOMBRE.format(f)} ${F_CORTA.format(f)}` };
const F_MES = formato({ month: 'long', year: 'numeric' });
const HORA = formato({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const fechaDia = (clave) => (clave ? F_DIA.format(L.aFecha(clave)) : 'Sin fecha');
const fechaHora = (iso) => `${F_SEMANA.format(new Date(iso))}, ${HORA.format(new Date(iso))}`;

function duracion(ms) {
  const horas = ms / 3600000;
  if (horas < 1 / 60) return 'menos de un minuto';
  if (horas < 1) return `${Math.round(horas * 60)} min`;
  if (horas < 24) return `${Math.round(horas)} h`;
  const d = Math.round(horas / 2.4) / 10;
  return `${String(d).replace('.', ',')} ${d === 1 ? 'día' : 'días'}`;
}
function hace(iso) {
  const cuando = new Date(iso);
  const n = Math.round((L.aFecha(L.claveDia(new Date())) - L.aFecha(L.claveDia(cuando))) / 86400000);
  if (n <= 0) return `hoy, ${HORA.format(cuando)}`;
  return n === 1 ? 'ayer' : `hace ${n} días`;
}
const valorDe = (s) => {
  if (s.tipo !== 'vacaciones') return s.datos.monto ? L.pesos(s.datos.monto) : 'Sin monto';
  const n = L.contarHabiles(s.datos.desde, s.datos.hasta).habiles;
  return n ? L.dias(n) : 'Sin fechas';
};
function tituloVacaciones({ desde, hasta }) {
  if (!desde || !hasta) return 'Vacaciones sin fechas';
  if (desde === hasta) return `Vacaciones, ${F_CORTA.format(L.aFecha(desde))}`;
  const mismoMes = desde.slice(0, 7) === hasta.slice(0, 7);
  return `Vacaciones, ${mismoMes ? L.aFecha(desde).getDate() : F_CORTA.format(L.aFecha(desde))} al ${F_CORTA.format(L.aFecha(hasta))}`;
}
const tituloLista = (s) => (s.tipo === 'vacaciones'
  ? tituloVacaciones(s.datos)
  : L.tituloDe(s));

/* ---------- Estado y almacenamiento ---------- */

function leer() {
  try { return L.leerGuardado(localStorage.getItem(CLAVE)); } catch { return null; }
}
const inicio = leer();
const estado = {
  persona: inicio?.persona || 'camila',
  solicitudes: inicio?.solicitudes || L.datosIniciales(new Date()),
  modificada: Boolean(inicio?.solicitudes),
  presentada: inicio?.presentada || false,
  filtros: {},
  prellenado: null, // datos con que se abre el formulario
  comentario: '', // comentario propuesto por el recorrido
  reciente: null, // solicitud recién decidida, para animar su ruta
};
let recorrido = null;

function guardar() {
  if (recorrido) return; // el recorrido trabaja sobre una copia
  try {
    localStorage.setItem(CLAVE, JSON.stringify({
      version: L.VERSION,
      persona: estado.persona,
      // Sin cambios no se guardan las solicitudes: así las fechas siguen al día.
      solicitudes: estado.modificada ? estado.solicitudes : null,
      presentada: estado.presentada,
    }));
  } catch { /* sin almacenamiento, la demo funciona igual mientras esté abierta */ }
}

const yo = () => L.persona(estado.persona);
const buscar = (id) => estado.solicitudes.find((s) => s.id === id);

let relojMensaje;
function avisar(texto) {
  if (recorrido) return; // la barra del recorrido ya cuenta lo que pasó
  const caja = $('mensaje');
  caja.textContent = texto;
  caja.classList.add('ver');
  clearTimeout(relojMensaje);
  relojMensaje = setTimeout(() => caja.classList.remove('ver'), 6000);
}

// Aplica el resultado de una regla. Devuelve false si la regla la rechazó.
function aplicar(resultado, texto) {
  if (!resultado.ok) return false;
  estado.solicitudes = L.guardarEn(estado.solicitudes, resultado.solicitud);
  estado.modificada = true;
  guardar();
  avisar(texto(resultado.solicitud));
  recorridoRevisar(resultado.solicitud);
  return true;
}

/* ---------- Navegación ---------- */

const SECCIONES = [
  { id: 'bandeja', nombre: 'Mi bandeja' },
  { id: 'nueva', nombre: 'Nueva solicitud', corto: 'Nueva', solo: (p) => p.crea },
  { id: 'todas', nombre: 'Todas', solo: (p) => p.veTodo },
  { id: 'resumen', nombre: 'Resumen', solo: (p) => p.veTodo },
  { id: 'reglas', nombre: 'Reglas' },
];
const permitidas = () => SECCIONES.filter((s) => !s.solo || s.solo(yo()));

function leerRuta() {
  const [, seccion = 'bandeja', id] = location.hash.split('/');
  if (seccion === 'corregir') return { seccion, id };
  return permitidas().some((s) => s.id === seccion) ? { seccion, id } : { seccion: 'bandeja' };
}
function ir(hash, { enfocar = true } = {}) {
  if (location.hash === hash) pintar({ enfocar });
  else { enfoqueSiguiente = enfocar; location.hash = hash; }
}
let enfoqueSiguiente = true;
const hashDe = (id) => (leerRuta().seccion === 'todas' ? `#/todas/${id}` : `#/bandeja/${id}`);

function cambiarPersona(id, destino) {
  if (recorridoAvanza(id)) return;
  estado.persona = id;
  estado.comentario = '';
  guardar();
  const { seccion, id: solicitud } = leerRuta();
  const s = solicitud && buscar(solicitud);
  let hash = destino;
  if (!hash) {
    if (seccion === 'corregir' || seccion === 'nueva') hash = '#/bandeja';
    else if (s && !L.puedeVer(id, s)) hash = `#/${seccion}`;
    else hash = location.hash || '#/bandeja';
  }
  ir(hash, { enfocar: Boolean(destino) });
  if (!destino) $('voz').textContent = `Ahora ves la demostración como ${yo().nombre}, ${yo().cargo}.`;
}

/* ---------- Cabecera ---------- */

function pintarCabecera() {
  const { seccion } = leerRuta();
  const activa = seccion === 'corregir' ? 'bandeja' : seccion;
  const pendientes = Object.fromEntries(PERSONAS.map((p) => [p.id, L.porDecidir(estado.solicitudes, p.id).length]));
  const foco = document.activeElement?.dataset?.persona;

  $('menu').replaceChildren(...permitidas().map((s) => h('a', { href: `#/${s.id}`, 'aria-current': s.id === activa && 'page' },
    icono(s.id), h('span.largo', null, s.nombre), h('span.breve', { 'aria-hidden': 'true' }, s.corto || s.nombre))));

  $('personas').replaceChildren(...PERSONAS.map((p) => botonPersona(p, pendientes[p.id], (e) => {
    cambiarPersona(e.currentTarget.dataset.persona);
  })));
  if (foco) $('personas').querySelector(`[data-persona=${foco}]`)?.focus({ preventScroll: true });

  $('persona-movil').replaceChildren(avatar(yo()), h('span.quien', null, h('b', null, yo().nombre), h('span', null, yo().cargo)), h('span.cambiar', null, 'Cambiar', icono('abajo')));
  $('persona-movil').setAttribute('aria-label', `Estás viendo como ${yo().nombre}, ${yo().cargo}. Cambiar de persona`);
}

const botonPersona = (p, n, onclick) => h('button.persona', {
  type: 'button', 'data-persona': p.id, 'aria-pressed': String(p.id === estado.persona), onclick,
}, avatar(p), h('span.quien', null, h('b', null, p.nombre), h('span', null, p.cargo)),
n > 0 && h('span.cuenta', null, String(n), h('span.oculto', null, ' por decidir')));

/* ---------- Ruta de aprobación (elemento central de la demo) ---------- */

const ICONO_PASO = { aprobado: 'aprobada', rechazado: 'rechazada', devuelto: 'devuelta' };
const TEXTO_PASO = { aprobado: 'Aprobó', rechazado: 'Rechazó', devuelto: 'Devolvió' };

const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);

function rutaGrande(s, { previa = false } = {}) {
  const pasos = previa ? L.rutaDe(s).map((p) => ({ ...p, estado: 'pendiente' })) : L.rutaConEstado(s);
  const autor = L.persona(s.autor);
  const enviada = !previa && s.historial.findLast((x) => x.accion === 'enviar' || x.accion === 'corregir');
  const decideDosVeces = new Set(pasos.map((p) => p.persona)).size < pasos.length;
  const nota = L.notaDeRuta(s);
  const nodos = [
    h(`li.paso${enviada ? '.aprobado' : previa ? '.inicio' : '.pendiente'}`, null,
      h('span.nodo', { 'aria-hidden': 'true' }, enviada ? icono('aprobada') : autor.iniciales),
      h('div', null, h('b', null, autor.nombre), h('span', null, enviada?.accion === 'corregir' ? 'Corrigió y reenvió' : 'Solicita'),
        enviada && h('small', null, fechaHora(enviada.cuando)))),
    ...pasos.map((p, i) => {
      const quien = L.persona(p.persona);
      const nuevo = estado.reciente === s.id && (p.estado === 'actual' || (s.paso === null && i === pasos.length - 1));
      return h(`li.paso.${p.estado}${nuevo ? '.llega' : ''}`, { 'aria-current': p.estado === 'actual' && 'step' },
        h('span.nodo', { 'aria-hidden': 'true' }, ICONO_PASO[p.estado] ? icono(ICONO_PASO[p.estado]) : quien.iniciales),
        h('div', null, h('b', null, quien.nombre), h('span', null, decideDosVeces || p.reemplazo ? mayuscula(L.calidadDe(p)) : p.nombre),
          p.cuando && h('small', null, `${TEXTO_PASO[p.estado]} el ${fechaHora(p.cuando)}`),
          p.cuando && h('small', null, `Respondió en ${duracion(p.demora)}`),
          p.estado === 'actual' && h('small.espera', null, `Le toca decidir. La recibió ${hace(p.desde)}`),
          p.estado === 'pendiente' && !previa && h('small', null, ['revision', 'borrador'].includes(s.estado) ? 'Todavía no le llega' : 'No llegó a este paso')));
    }),
  ];
  const ruta = h('ol.ruta', { 'aria-label': 'Ruta de aprobación' }, nodos);
  return nota ? h('div.ruta-con-nota', null, ruta, h('p.nota', null, nota)) : ruta;
}

function rutaChica(s) {
  if (s.estado === 'borrador') return h('span.rutita', null, 'Sin enviar');
  const pasos = L.rutaConEstado(s);
  const actual = L.pasoActual(s);
  let texto = L.persona(L.ultima(s).persona).nombre;
  if (actual) texto = `Paso ${s.paso + 1} de ${pasos.length}, ${actual.nombre}`;
  else if (s.estado === 'aprobada') texto = pasos.length === 1 ? '1 paso completo' : `${pasos.length} pasos completos`;
  else if (s.estado !== 'anulada') texto = `En ${pasos.find((p) => ['rechazado', 'devuelto'].includes(p.estado))?.nombre}`;
  else texto = 'Fuera de la ruta';
  return h('span.rutita', null, h('span.puntos', { 'aria-hidden': 'true' }, pasos.map((p) => h(`i.${p.estado}`))), texto);
}

/* ---------- Bandeja ---------- */

function fila(s, seleccionada, base = '#/bandeja') {
  return h('li', null, h('a.fila', { href: `${base}/${s.id}`, 'aria-current': seleccionada && 'true', 'data-fila': s.id },
    h('span.fila-arriba', null, h('span.fila-titulo', null, tituloLista(s)), h('span.fila-valor', null, valorDe(s))),
    h('span.fila-medio', null, `${s.id} · ${s.autor === estado.persona ? TIPOS[s.tipo].nombre : L.persona(s.autor).nombre} · ${hace(L.ultima(s).cuando)}`),
    h('span.fila-abajo', null, chip(s.estado), rutaChica(s))));
}

function grupo(titulo, lista, elegida, vacio) {
  return h('section.grupo', null,
    h('h2', null, titulo, h('span.total', null, String(lista.length))),
    lista.length ? h('ul.filas', null, lista.map((s) => fila(s, s.id === elegida))) : h('p.grupo-vacio', null, vacio));
}

function pantallaBandeja(id) {
  const p = yo();
  const lista = estado.solicitudes;
  const decidir = L.porDecidir(lista, p.id);
  const mias = L.pedidasPor(lista, p.id);
  const resueltas = L.decididasPor(lista, p.id);
  const decide = Object.values(PASOS).some((x) => x.persona === p.id);
  const pedida = id && buscar(id);
  const visible = pedida && L.puedeVer(p.id, pedida);
  const elegida = visible ? pedida : decidir[0] || mias[0] || resueltas[0];

  const grupos = h('div.lista', null,
    h('h1', { tabindex: '-1' }, 'Mi bandeja'),
    decide && grupo('Espera mi decisión', decidir, elegida?.id, 'Estás al día. Cuando alguien envíe una solicitud que te toque, aparecerá aquí.'),
    p.crea && grupo('Lo que yo pedí', mias, elegida?.id, 'Todavía no has pedido nada. Empieza con una nueva solicitud.'),
    decide && resueltas.length > 0 && h('details.grupo', { open: resueltas.some((s) => s.id === elegida?.id) },
      h('summary', null, 'Ya las decidí', h('span.total', null, String(resueltas.length))),
      h('ul.filas', null, resueltas.map((s) => fila(s, s.id === elegida?.id)))));

  return h(`div.bandeja${visible ? '.abierta' : ''}`, null,
    id && !visible ? noDisponible() : presentacion(),
    grupos,
    elegida ? detalle(elegida, '#/bandeja', 'Mi bandeja') : h('div.vacio.detalle', null, h('h2', null, 'No hay solicitudes para mostrar'), h('p', null, 'Cambia de persona para ver otra bandeja.')));
}

const noDisponible = () => h('p.nota.no-disponible', { role: 'status' }, `Esa solicitud no existe o ${yo().nombre} no puede verla. Los borradores solo los ve quien los creó.`);

function presentacion() {
  if (estado.presentada || recorrido) return null;
  return h('section.presentacion', { 'aria-labelledby': 'presenta' },
    h('div', null,
      h('h2', { id: 'presenta' }, 'Cada autorización, con nombre y fecha'),
      h('p', null, 'Compras, reembolsos y vacaciones siguen una ruta clara. Siempre se sabe quién aprobó, quién tiene que responder y desde cuándo.')),
    h('div.acciones', null,
      h('button.boton.principal', { type: 'button', onclick: iniciarRecorrido }, 'Hacer el recorrido guiado'),
      h('button.boton', { type: 'button', onclick: () => { estado.presentada = true; guardar(); pintar({ enfocar: true }); } }, 'Explorar por mi cuenta')));
}

/* ---------- Detalle ---------- */

const NOMBRE_CAMPO = {
  que: 'Qué se compra', proveedor: 'Proveedor', monto: 'Monto', motivo: 'Motivo', fecha: 'Fecha del gasto',
  comprobante: 'Comprobante', desde: 'Primer día', hasta: 'Último día',
};
const mostrarCampo = (campo, v) => {
  if (v === '' || v === null || v === undefined) return 'Sin completar';
  if (campo === 'monto') return L.pesos(v);
  return ['fecha', 'desde', 'hasta'].includes(campo) ? fechaDia(v) : v;
};

function detalle(s, volver, textoVolver) {
  const acciones = L.accionesDe(estado.persona, s);
  const vacaciones = s.tipo === 'vacaciones';
  const datos = L.camposDe(s.tipo).filter((c) => c !== 'monto');
  return h('article.detalle', { 'aria-labelledby': 'detalle-titulo' },
    h('a.volver', { href: volver }, icono('volver'), textoVolver),
    h('header.detalle-cabeza', null,
      h('div', null,
        h('p.numero', null, icono(s.tipo), `${TIPOS[s.tipo].nombre} · ${s.id}`),
        h('h2', { id: 'detalle-titulo', tabindex: '-1' }, vacaciones ? tituloLista(s) : L.tituloDe(s)),
        chip(s.estado)),
      h('p.valor', null, valorDe(s), h('span', null, vacaciones ? 'hábiles' : 'pesos chilenos'))),
    s.estado === 'borrador' && !L.rutaDe(s).length
      ? h('p.nota', null, 'La ruta aparecerá cuando indiques el monto.')
      : rutaGrande(s),
    panelDecision(s, acciones),
    h('section.bloque', null, h('h3', null, 'Datos de la solicitud'),
      h('dl.datos', null, datos.map((c) => h(`div${c === 'motivo' ? '.ancho' : ''}`, null, h('dt', null, NOMBRE_CAMPO[c]), h('dd', null, mostrarCampo(c, s.datos[c]),
        c === 'comprobante' && s.datos[c] && h('span.apunte', null, 'En la demostración se guarda solo el nombre, sin archivo.'))))),
      vacaciones && calendario(s.datos.desde, s.datos.hasta)),
    historial(s));
}

function panelDecision(s, acciones) {
  if (acciones.includes('aprobar')) return formularioDecision(s);

  const actual = L.pasoActual(s);
  const propia = s.autor === estado.persona;
  const quien = actual && L.persona(actual.persona);
  const lineas = {
    borrador: 'Está sin enviar. Solo tú puedes verla hasta que la envíes.',
    revision: quien && `La tiene ${quien.nombre}, ${actual.reemplazo ? L.calidadDe(actual) : `de ${actual.nombre}`}.`,
    devuelta: propia ? `${L.persona(L.ultima(s).persona).nombre} te la devolvió: “${L.ultima(s).comentario}”` : `La tiene ${L.persona(s.autor).nombre}, que debe corregirla.`,
    aprobada: 'Aprobada. Esta solicitud ya no cambia.',
    rechazada: `Rechazada: “${L.ultima(s).comentario}” Esta solicitud ya no cambia.`,
    anulada: 'Anulada por quien la pidió. Esta solicitud ya no cambia.',
  };
  const siguiente = quien || (s.estado === 'devuelta' && !propia && L.persona(s.autor));
  const botones = [
    acciones.includes('corregir') && h('a.boton.principal', { href: `#/corregir/${s.id}` }, 'Corregir y reenviar'),
    acciones.includes('editar') && h('a.boton.principal', { href: `#/corregir/${s.id}` }, 'Seguir completando'),
    acciones.includes('anular') && h('button.boton.peligro', { type: 'button', onclick: () => dialogoAnular(s) }, 'Anular solicitud'),
    siguiente && siguiente.id !== estado.persona && h('button.boton', { type: 'button', onclick: () => cambiarPersona(siguiente.id, `#/bandeja/${s.id}`) }, `Ver como ${siguiente.nombre}`),
  ].filter(Boolean);
  return h(`section.panel.${s.estado}`, { 'aria-label': 'Qué sigue' },
    h('p', null, lineas[s.estado]), botones.length > 0 && h('div.acciones', null, botones));
}

function formularioDecision(s) {
  const ruta = L.rutaDe(s);
  const sigue = ruta[s.paso + 1];
  const error = h('p.error', { id: 'error-comentario', hidden: true });
  const caja = h('textarea', {
    id: 'comentario', rows: '2', maxlength: String(L.LARGOS.comentario), 'aria-describedby': 'ayuda-comentario error-comentario', value: estado.comentario,
    oninput: () => { error.hidden = true; caja.removeAttribute('aria-invalid'); },
  });
  const verbo = { aprobar: 'Aprobaste', devolver: 'Devolviste', rechazar: 'Rechazaste' };
  const decidir = (accion) => {
    const r = L.decidir(estado.solicitudes, s.id, { quien: estado.persona, accion, comentario: caja.value }, new Date());
    if (!r.ok) {
      error.textContent = r.error;
      error.hidden = false;
      caja.setAttribute('aria-invalid', 'true');
      caja.focus();
      return;
    }
    estado.comentario = '';
    estado.reciente = s.id;
    aplicar(r, (n) => {
      const paso = L.pasoActual(n);
      if (paso) return `${verbo[accion]} ${n.id}. Ahora la tiene ${L.persona(paso.persona).nombre}.`;
      return accion === 'aprobar' ? `${verbo[accion]} ${n.id}. La solicitud quedó aprobada.` : `${verbo[accion]} ${n.id}. ${L.persona(n.autor).nombre} verá tu comentario.`;
    });
    const destino = hashDe(s.id);
    ir(destino);
  };
  return h('form.panel.decidir', { 'aria-labelledby': 'decidir-titulo', onsubmit: (e) => e.preventDefault() },
    h('h3', { id: 'decidir-titulo' }, `Te toca decidir ${L.calidadDe(ruta[s.paso])}`),
    h('p', null, sigue ? `Si apruebas, pasa a ${L.persona(sigue.persona).nombre}, de ${sigue.nombre}.${ruta.slice(s.paso + 1).some((p) => p.persona === estado.persona) ? ' Después vuelve a ti, como Gerencia.' : ''}` : 'Si apruebas, la solicitud queda aprobada y ya no cambia.'),
    h('label', { for: 'comentario' }, 'Comentario'),
    caja,
    h('p.apunte', { id: 'ayuda-comentario' }, `Opcional al aprobar. Para devolver o rechazar, explica el motivo en ${COMENTARIO_MINIMO} caracteres o más.`),
    error,
    h('div.acciones', null,
      h('button.boton.principal', { type: 'button', 'data-accion': 'aprobar', onclick: () => decidir('aprobar') }, icono('aprobada'), 'Aprobar'),
      h('button.boton', { type: 'button', 'data-accion': 'devolver', onclick: () => decidir('devolver') }, icono('devuelta'), 'Devolver'),
      h('button.boton.peligro', { type: 'button', 'data-accion': 'rechazar', onclick: () => decidir('rechazar') }, icono('rechazada'), 'Rechazar')));
}

const HECHO = {
  guardar: 'guardó un borrador', editar: 'cambió el borrador', enviar: 'envió la solicitud', corregir: 'corrigió y reenvió',
  aprobar: 'aprobó', devolver: 'devolvió', rechazar: 'rechazó', anular: 'anuló la solicitud',
};
const ICONO_HECHO = { guardar: 'borrador', editar: 'borrador', enviar: 'reglas', corregir: 'reglas', aprobar: 'aprobada', devolver: 'devuelta', rechazar: 'rechazada', anular: 'anulada' };

function historial(s) {
  return h('section.bloque', null,
    h('div.bloque-titulo', null, h('h3', null, 'Historial'), h('p.apunte', null, 'Se agrega una línea por acción. Desde la pantalla no se edita ni se borra.')),
    h('ol.historial', null, s.historial.map((x) => {
      const p = L.persona(x.persona);
      return h(`li.${x.accion}`, null,
        h('span.marca-hecho', { 'aria-hidden': 'true' }, icono(ICONO_HECHO[x.accion])),
        h('time', { datetime: x.cuando }, fechaHora(x.cuando)),
        h('div', null,
          h('p', null, h('b', null, p.nombre), ` ${HECHO[x.accion]}`, x.paso && h('span.apunte', null, ` ${L.calidadDe({ nombre: PASOS[x.paso].nombre, reemplazo: PASOS[x.paso].persona !== x.persona })}`)),
          x.comentario && h('blockquote', null, x.comentario),
          x.cambios && h('ul.cambios', null, x.cambios.map((c) => h('li', null,
            h('b', null, NOMBRE_CAMPO[c.campo]), h('del', null, mostrarCampo(c.campo, c.antes)), h('ins', null, mostrarCampo(c.campo, c.despues)))))));
    })));
}

/* Días del permiso: cuáles descuentan y cuáles no. */
function calendario(desde, hasta) {
  const c = L.contarHabiles(desde, hasta);
  if (!c.dias.length) return null;
  const partes = [`${L.dias(c.habiles)} ${c.habiles === 1 ? 'hábil' : 'hábiles'}`];
  if (c.finDeSemana) partes.push(`${L.dias(c.finDeSemana)} de fin de semana sin descontar`);
  if (c.feriados.length) partes.push(`${c.feriados.length === 1 ? 'feriado' : 'feriados'} sin descontar: ${c.feriados.map((f) => `${f.nombre} (${F_SEMANA.format(L.aFecha(f.fecha))})`).join(', ')}`);
  const letras = 'DLMMJVS';
  return h('div.calendario', null,
    c.dias.length <= 42 && h('ol', { 'aria-hidden': 'true' }, c.dias.map((d, i) => {
      const f = L.aFecha(d.fecha);
      const casilla = h(`li${d.habil ? '' : '.no'}${d.motivo && d.motivo !== 'Fin de semana' ? '.feriado' : ''}`, { title: d.motivo || 'Día hábil' }, h('span', null, letras[f.getDay()]), h('b', null, String(f.getDate())));
      if (!i) casilla.style.gridColumnStart = ((f.getDay() + 6) % 7) + 1; // semanas de lunes a domingo
      return casilla;
    })),
    h('p', null, `${partes.join('. ')}.`));
}

/* ---------- Diálogos ---------- */

function abrirDialogo(...contenido) {
  const d = $('dialogo');
  d.replaceChildren(h('div.dialogo', null, contenido));
  d.showModal();
}
const cerrarDialogo = () => $('dialogo').close();
$('dialogo').addEventListener('click', (e) => { if (e.target === e.currentTarget) cerrarDialogo(); });

function dialogoAnular(s) {
  const nota = h('textarea', { id: 'nota-anular', rows: '2', maxlength: String(L.LARGOS.comentario) });
  abrirDialogo(
    h('h2', { id: 'dialogo-titulo' }, `¿Anular ${s.id}?`),
    h('p', null, 'La solicitud sale de la ruta de aprobación y no se puede volver a activar. El historial se conserva.'),
    h('label', { for: 'nota-anular' }, 'Comentario (opcional)'), nota,
    h('div.acciones', null,
      h('button.boton.peligro.lleno', { type: 'button', onclick: () => {
        const r = L.anular(estado.solicitudes, s.id, { quien: estado.persona, comentario: nota.value }, new Date());
        cerrarDialogo();
        if (!aplicar(r, () => `Anulaste ${s.id}.`)) avisar(r.error);
        ir(hashDe(s.id));
      } }, 'Anular solicitud'),
      h('button.boton', { type: 'button', onclick: cerrarDialogo }, 'Conservarla')));
}

$('persona-movil').addEventListener('click', () => {
  abrirDialogo(
    h('h2', { id: 'dialogo-titulo' }, '¿Con quién quieres mirar?'),
    h('p', null, 'Es una demostración sin clave: elige una persona y verás lo que ella ve. El número indica cuántas decisiones la esperan.'),
    h('div.personas-dialogo', null, PERSONAS.map((p) => botonPersona(p, L.porDecidir(estado.solicitudes, p.id).length, () => { cerrarDialogo(); cambiarPersona(p.id); }))),
    h('div.acciones', null, h('button.boton', { type: 'button', onclick: cerrarDialogo }, 'Cerrar')));
});

$('reiniciar').addEventListener('click', () => {
  abrirDialogo(
    h('h2', { id: 'dialogo-titulo' }, '¿Reiniciar la demostración?'),
    h('p', null, 'Vuelven las 24 solicitudes iniciales. Se borra lo que hayas creado o decidido en este navegador.'),
    h('div.acciones', null,
      h('button.boton.principal', { type: 'button', 'data-accion': 'confirmar-reinicio', onclick: () => {
        cerrarDialogo();
        terminarRecorrido();
        try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
        Object.assign(estado, { persona: 'camila', solicitudes: L.datosIniciales(new Date()), modificada: false, presentada: false, filtros: {}, prellenado: null, comentario: '' });
        ir('#/bandeja');
        avisar('La demostración volvió a sus datos iniciales.');
      } }, 'Reiniciar'),
      h('button.boton', { type: 'button', onclick: cerrarDialogo }, 'Seguir como está')));
});

/* ---------- Formulario: nueva y corregir ---------- */

const ORDEN_CAMPOS = { compra: ['que', 'proveedor', 'monto', 'motivo'], reembolso: ['motivo', 'monto', 'fecha', 'comprobante'], vacaciones: ['desde', 'hasta'] };
const ETIQUETA = {
  que: '¿Qué necesitas comprar?', proveedor: 'Proveedor', monto: 'Monto en pesos', motivo: 'Motivo',
  fecha: 'Fecha del gasto', comprobante: 'Nombre del comprobante', desde: 'Primer día', hasta: 'Último día',
};

function pantallaFormulario(existente) {
  const corrige = existente?.estado === 'devuelta';
  const partida = { ...existente?.datos, ...estado.prellenado?.datos };
  let tipo = existente?.tipo || estado.prellenado?.tipo || 'compra';
  const respuesta = estado.prellenado?.comentario || '';
  estado.prellenado = null;
  const valores = { ...partida };

  const campos = h('div.campos');
  const previa = h('aside.previa', { 'aria-live': 'polite', 'aria-label': 'Ruta de aprobación' });
  const resumenError = h('p.error.general', { role: 'alert', hidden: true });

  const marcarError = (campo, texto) => {
    const entrada = campos.querySelector(`#campo-${campo}`);
    const e = campos.querySelector(`#error-${campo}`);
    if (!entrada) return;
    e.textContent = texto || '';
    e.hidden = !texto;
    if (texto) entrada.setAttribute('aria-invalid', 'true'); else entrada.removeAttribute('aria-invalid');
  };

  const pintarPrevia = () => {
    const borrador = { tipo, autor: estado.persona, datos: valores };
    const ruta = L.rutaDe(borrador);
    const partes = [h('h2', null, 'Quiénes la van a revisar')];
    if (ruta.length) partes.push(rutaGrande(borrador, { previa: true }));
    if (tipo === 'compra') partes.push(h('p.nota', null, textoTramo(L.leerMonto(valores.monto))));
    if (tipo === 'vacaciones') {
      const c = L.contarHabiles(valores.desde, valores.hasta);
      const saldo = L.saldoDisponible(estado.solicitudes, estado.persona, existente?.id);
      const cruce = L.vacacionesCruzadas(estado.solicitudes, { autor: estado.persona, desde: valores.desde, hasta: valores.hasta, id: existente?.id });
      partes.push(h('dl.saldo', null,
        h('div', null, h('dt', null, 'Tu saldo'), h('dd', null, L.dias(saldo))),
        h('div', null, h('dt', null, 'Pides'), h('dd', null, L.dias(c.habiles))),
        h(`div${saldo - c.habiles < 0 ? '.negativo' : ''}`, null, h('dt', null, saldo - c.habiles < 0 ? 'Te faltan' : 'Te quedan'), h('dd', null, L.dias(Math.abs(saldo - c.habiles))))),
      cruce && h('p.error', null, L.textoCruce(cruce)),
      calendario(valores.desde, valores.hasta) || h('p.nota', null, 'Elige las fechas y verás qué días se descuentan.'),
      h('p.apunte', null, 'El saldo es un dato de ejemplo. Ya descuenta lo aprobado y lo que está en revisión.'));
    }
    if (corrige) partes.push(h('p.nota', null, 'Al reenviarla, vuelve al primer paso para que todos revisen lo mismo.'));
    previa.replaceChildren(...partes.flat().filter(Boolean));
  };

  const campo = (c) => {
    const largo = c === 'motivo' && tipo === 'compra';
    const fecha = ['fecha', 'desde', 'hasta'].includes(c);
    const inicial = c === 'monto' && valores.monto ? L.pesos(valores.monto).slice(1) : valores[c] ?? '';
    const hoy = L.claveDia(new Date());
    const props = {
      id: `campo-${c}`, name: c, value: inicial, 'aria-describedby': `ayuda-${c} error-${c}`, autocomplete: 'off',
      maxlength: L.LARGOS[c] ? String(L.LARGOS[c]) : undefined,
      oninput: (e) => {
        valores[c] = e.target.value;
        marcarError(c, '');
        resumenError.hidden = true;
        if (c === 'monto' || c === 'desde' || c === 'hasta') pintarPrevia();
      },
    };
    let entrada;
    if (largo) entrada = h('textarea', { ...props, rows: '3' });
    else if (fecha) entrada = h('input', { ...props, type: 'date', min: c === 'fecha' ? undefined : hoy, max: c === 'fecha' ? hoy : `${L.ANIOS_CON_FERIADOS.at(-1)}-12-31` });
    else entrada = h('input', { ...props, type: 'text', inputmode: c === 'monto' ? 'numeric' : undefined });
    if (c === 'monto') entrada.addEventListener('blur', () => { const n = L.leerMonto(entrada.value); if (n) entrada.value = L.pesos(n).slice(1); });
    const ayuda = { monto: 'Sin decimales. Por ejemplo, 850.000', comprobante: 'Por ejemplo, boleta-taxi.pdf. La demostración no sube archivos.' }[c];
    return h(`div.campo.c-${c}`, null, h('label', { for: props.id }, ETIQUETA[c]),
      c === 'monto' ? h('span.con-signo', null, h('span', { 'aria-hidden': 'true' }, '$'), entrada) : entrada,
      h('p.apunte', { id: `ayuda-${c}`, hidden: !ayuda }, ayuda || ''), h('p.error', { id: `error-${c}`, hidden: true }));
  };
  const pintarCampos = () => campos.replaceChildren(...ORDEN_CAMPOS[tipo].map(campo));

  const nota = corrige && h('textarea', { id: 'campo-respuesta', rows: '2', maxlength: String(L.LARGOS.comentario), value: respuesta });

  const enviar = (definitivo) => {
    const datos = Object.fromEntries(L.camposDe(tipo).map((c) => [c, valores[c] ?? '']));
    const ahora = new Date();
    const r = existente
      ? L.modificar(estado.solicitudes, existente.id, { quien: estado.persona, datos, enviar: definitivo, comentario: nota ? nota.value : '' }, ahora)
      : L.crear(estado.solicitudes, { autor: estado.persona, tipo, datos, enviar: definitivo }, ahora);
    if (!r.ok) {
      for (const c of L.camposDe(tipo)) marcarError(c, r.errores?.[c]);
      resumenError.textContent = r.error;
      resumenError.hidden = false;
      campos.querySelector('[aria-invalid=true]')?.focus();
      return;
    }
    estado.reciente = r.solicitud.id;
    aplicar(r, (s) => {
      const paso = L.pasoActual(s);
      return paso ? `Enviaste ${s.id}. Ahora la tiene ${L.persona(paso.persona).nombre}.` : `Guardaste ${s.id} como borrador.`;
    });
    ir(`#/bandeja/${r.solicitud.id}`);
  };

  const eleccion = !existente && h('fieldset.tipos', null, h('legend', null, 'Tipo de solicitud'),
    Object.entries(TIPOS).map(([id, t]) => h('label.tipo', null,
      h('input', { type: 'radio', name: 'tipo', value: id, checked: id === tipo, onchange: () => { tipo = id; resumenError.hidden = true; pintarCampos(); pintarPrevia(); } }),
      icono(id), h('span', null, h('b', null, t.nombre), h('span', null, t.ayuda)))));

  pintarCampos();
  pintarPrevia();
  const volver = existente ? `#/bandeja/${existente.id}` : '#/bandeja';
  return h('div.nueva', null,
    h('div.titulo', null,
      existente && h('a.volver.siempre', { href: volver }, icono('volver'), existente.id),
      h('h1', { tabindex: '-1' }, corrige ? 'Corregir solicitud' : existente ? 'Completar borrador' : 'Nueva solicitud'),
      corrige && h('div.panel.devuelta', null, h('p', null, h('b', null, `${L.persona(L.ultima(existente).persona).nombre} pidió: `), L.ultima(existente).comentario))),
    h('form.formulario', { novalidate: true, onsubmit: (e) => { e.preventDefault(); enviar(true); } },
      eleccion, campos,
      nota && h('div.campo', null, h('label', { for: 'campo-respuesta' }, 'Respuesta para quienes revisan (opcional)'), nota),
      previa,
      h('div.envio', null, resumenError, h('div.acciones', null,
        h('button.boton.principal', { type: 'submit', 'data-accion': corrige ? 'reenviar' : 'enviar' }, corrige ? 'Corregir y reenviar' : 'Enviar solicitud'),
        !corrige && h('button.boton', { type: 'button', 'data-accion': 'guardar', onclick: () => enviar(false) }, 'Guardar borrador'),
        existente && h('a.boton', { href: volver }, 'Volver sin cambios')))));
}

function textoTramo(monto) {
  const cortes = TRAMOS_COMPRA.filter((t) => t.hasta);
  if (!monto) return `La ruta depende del monto. Hasta ${L.pesos(cortes[0].hasta)} decide solo Jefatura.`;
  const i = TRAMOS_COMPRA.findIndex((t) => t.hasta === null || monto <= t.hasta);
  const siguiente = TRAMOS_COMPRA[i + 1];
  if (!siguiente) return `Desde ${L.pesos(cortes.at(-1).hasta + 1)}, las compras llegan hasta Gerencia.`;
  const nueva = siguiente.ruta.at(-1);
  return `Desde ${L.pesos(TRAMOS_COMPRA[i].hasta + 1)} también la revisa ${PASOS[nueva].nombre}.`;
}

/* ---------- Todas ---------- */

function pantallaTodas(id) {
  const abierta = id && buscar(id);
  if (abierta && L.puedeVer(estado.persona, abierta)) return h('div.sola', null, detalle(abierta, '#/todas', 'Todas las solicitudes'));

  const resultado = h('div.resultado');
  const cuenta = h('p.conteo', { role: 'status' });
  const f = estado.filtros;
  const selector = (clave, texto, todas, opciones) => h('div.filtro', null, h('label', { for: `filtro-${clave}` }, texto),
    h('select', { id: `filtro-${clave}`, onchange: (e) => { f[clave] = e.target.value; pintarLista(); } },
      h('option', { value: '' }, todas), opciones.map(([v, t]) => h('option', { value: v, selected: f[clave] === v }, t))));
  const limpiar = h('button.boton.simple', { type: 'button', onclick: () => {
    estado.filtros = {}; pintar({ enfocar: false }); $('filtro-tipo').focus();
  } }, 'Quitar filtros');
  const descargar = h('button.boton', { type: 'button', 'data-accion': 'csv', onclick: () => {
    const url = URL.createObjectURL(new Blob([L.aCSV(L.filtrar(estado.solicitudes, estado.persona, f))], { type: 'text/csv;charset=utf-8' }));
    h('a', { href: url, download: `solicitudes-${L.claveDia(new Date())}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    avisar('Descargaste la lista. Se abre con Excel.');
  } }, icono('descarga'), 'Descargar para Excel (CSV)');

  function pintarLista() {
    const lista = L.filtrar(estado.solicitudes, estado.persona, f);
    const total = L.filtrar(estado.solicitudes, estado.persona).length;
    cuenta.textContent = lista.length === total ? `${total} solicitudes enviadas en esta demostración` : `${lista.length} de ${total} solicitudes enviadas`;
    limpiar.hidden = !Object.values(f).some(Boolean);
    descargar.disabled = !lista.length;
    if (!lista.length) {
      resultado.replaceChildren(h('div.vacio', null, h('h2', null, 'Ninguna solicitud coincide'), h('p', null, 'Prueba con otro estado o quita los filtros.')));
      return;
    }
    resultado.replaceChildren(
      h('ul.filas.solo-movil', null, lista.map((s) => fila(s, false, '#/todas'))),
      h('table.tabla', null,
        h('caption.oculto', null, 'Solicitudes, de la más reciente a la más antigua'),
        h('thead', null, h('tr', null, ['Solicitud', 'Pedida por', 'Monto o días', 'Estado', 'Ruta', 'Última actividad'].map((t, i) => h('th', { scope: 'col', class: i === 2 && 'derecha' }, t)))),
        h('tbody', null, lista.map((s) => h('tr', { onclick: (e) => { if (!e.target.closest('a')) ir(`#/todas/${s.id}`); } },
          h('th', { scope: 'row' }, h('a', { href: `#/todas/${s.id}` }, tituloLista(s)), h('span', null, `${TIPOS[s.tipo].nombre} · ${s.id}`)),
          h('td', null, L.persona(s.autor).nombre), h('td.derecha', null, valorDe(s)), h('td', null, chip(s.estado)), h('td', null, rutaChica(s)),
          h('td', null, hace(L.ultima(s).cuando)))))));
  }
  pintarLista();
  return h('div.todas', null,
    id && noDisponible(),
    h('div.titulo.en-linea', null, h('div', null, h('h1', { tabindex: '-1' }, 'Todas las solicitudes'), cuenta), descargar),
    h('div.filtros', null,
      selector('tipo', 'Tipo', 'Todos los tipos', Object.entries(TIPOS).map(([v, t]) => [v, t.nombre])),
      selector('estado', 'Estado', 'Todos los estados', Object.entries(ESTADOS).filter(([v]) => v !== 'borrador')),
      selector('autor', 'Pedida por', 'Todas las personas', PERSONAS.filter((p) => p.crea).map((p) => [p.id, p.nombre])),
      limpiar),
    resultado);
}

/* ---------- Resumen ---------- */

function pantallaResumen() {
  const ahora = new Date();
  const r = L.resumen(estado.solicitudes, ahora);
  const mayor = Math.max(...Object.values(r.porEstado), 1);
  const lento = Math.max(...r.porPaso.map((p) => p.media || 0), 1);
  const barra = (n, max) => { const b = h('i.barra-valor', { 'aria-hidden': 'true' }); b.style.setProperty('--parte', n / max); return b; };
  const mesPasado = new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1);
  return h('div.resumen', null,
    h('div.titulo', null, h('h1', { tabindex: '-1' }, 'Resumen'), h('p', null, `${r.total} solicitudes enviadas por ${PERSONAS.filter((p) => p.crea).map((p) => p.nombre).join(' y ')}, las dos personas que piden en esta demostración. Es una muestra, no una empresa completa.`)),
    h('div.cifras', null,
      h('section', null, h('h2', null, `Monto aprobado en ${F_MES.format(ahora)}`),
        h('p.cifra', null, L.pesos(r.monto)),
        h('p', null, r.cantidad ? `${r.cantidad} ${r.cantidad === 1 ? 'compra o reembolso aprobado' : 'compras y reembolsos aprobados'}.` : 'Todavía no hay compras ni reembolsos aprobados este mes.'),
        h('p.apunte', null, `En ${F_MES.format(mesPasado)}: ${L.pesos(r.montoAnterior)}.`)),
      h('section', null, h('h2', null, 'Tiempo medio de respuesta'),
        h('p.cifra', null, r.respuesta === null ? 'Sin datos' : duracion(r.respuesta)),
        h('p', null, `Promedio de ${r.decisiones} decisiones, desde que la solicitud llega a un paso hasta que se resuelve.`),
        h('p.apunte', null, 'Cuenta días corridos, con fines de semana.'))),
    h('div.dos', null,
      h('section.bloque', null, h('h2', null, 'Solicitudes por estado'),
        h('ul.barras', null, Object.entries(r.porEstado).map(([e, n]) => h(`li.${e}`, null,
          h('button', { type: 'button', onclick: () => { estado.filtros = { estado: e }; ir('#/todas'); } }, h('span.nombre', null, icono(e), ESTADOS[e]), h('b', null, String(n)), barra(n, mayor))))),
        h('p.apunte', null, 'Elige un estado para ver sus solicitudes.')),
      h('section.bloque', null, h('h2', null, 'Tiempo medio por paso'),
        h('ul.barras.tiempos', null, r.porPaso.map((p) => h('li', null, h('div', null, h('span.nombre', null, p.nombre), h('b', null, p.media === null ? 'Sin datos' : duracion(p.media)), barra(p.media || 0, lento))))))),
    h('section.bloque', null, h('h2', null, 'Las que llevan más tiempo esperando'),
      r.detenidas.length ? h('ul.filas.en-dos', null, r.detenidas.map((s) => {
        const quien = L.persona(L.pasoActual(s).persona);
        return h('li', null, h('a.fila', { href: `#/todas/${s.id}` },
          h('span.fila-arriba', null, h('span.fila-titulo', null, tituloLista(s)), h('span.fila-valor', null, valorDe(s))),
          h('span.fila-medio', null, `La tiene ${quien.nombre}. Espera ${duracion(ahora - new Date(L.ultima(s).cuando))}.`)));
      })) : h('p.grupo-vacio', null, 'No hay solicitudes en revisión. Todo está respondido.')));
}

/* ---------- Reglas ---------- */

function pantallaReglas() {
  const rutaTexto = (ids) => h('ol.ruta-regla', null, ids.map((id) => h('li', null, PASOS[id].nombre)));
  let desde = 1;
  const compras = TRAMOS_COMPRA.map((t) => {
    const texto = t.hasta === null ? `Compra desde ${L.pesos(desde)}` : desde === 1 ? `Compra hasta ${L.pesos(t.hasta)}` : `Compra de ${L.pesos(desde)} a ${L.pesos(t.hasta)}`;
    desde = t.hasta + 1;
    return [texto, t.ruta];
  });
  const rutas = [...compras, ['Reembolso', TIPOS.reembolso.ruta], ['Vacaciones', TIPOS.vacaciones.ruta]];
  const reglas = [
    ['Nadie resuelve lo propio', `Si Diego pide algo, Martín decide en reemplazo de Jefatura. Si es una compra desde ${L.pesos(TRAMOS_COMPRA.at(-2).hasta + 1)}, decide otra vez al final, como Gerencia.`],
    ['Decide quien tiene el turno', 'Los demás pueden mirar lo que les corresponde, pero no resolver. Un borrador solo lo ve quien lo creó.'],
    ['Devolver o rechazar exige un motivo', `El comentario debe tener ${COMENTARIO_MINIMO} caracteres o más.`],
    ['Lo corregido parte de nuevo', 'Una solicitud devuelta y corregida vuelve al primer paso.'],
    ['Lo cerrado queda cerrado', 'Aprobada, rechazada y anulada no cambian más.'],
    ['Todo queda anotado', 'Cada acción guarda quién, qué, cuándo y el comentario.'],
    ['Montos en pesos enteros', 'Mayores que cero y sin decimales.'],
    ['Vacaciones en días hábiles', 'De lunes a viernes, sin feriados. El sábado no cuenta.'],
    ['Con saldo suficiente y sin cruces', 'No se envían vacaciones que compartan días con otras propias en revisión o aprobadas. Tampoco se puede pedir más días que los disponibles. El saldo es inventado: la demostración no calcula el derecho legal de nadie.'],
  ];
  const anios = L.ANIOS_CON_FERIADOS;
  return h('div.reglas', null,
    h('div.titulo', null, h('h1', { tabindex: '-1' }, 'Reglas'), h('p', null, 'Solo lectura. Son reglas de ejemplo: en un sistema real se definen con cada empresa.')),
    h('section.bloque', null, h('h2', null, 'Quién revisa cada solicitud'),
      h('dl.rutas', null, rutas.map(([t, r]) => h('div', null, h('dt', null, t), h('dd', null, rutaTexto(r)))))),
    h('section.bloque', null, h('h2', null, 'Lo que el sistema siempre respeta'),
      h('ul.lista-reglas', null, reglas.map(([t, d]) => h('li', null, h('h3', null, t), h('p', null, d))))),
    h('section.bloque', null, h('h2', null, 'Personas de la demostración'),
      h('ul.gente', null, PERSONAS.map((p) => h('li', null, avatar(p), h('div', null, h('b', null, `${p.nombre}, ${p.cargo}`), h('span', null, p.correo), p.crea && h('span', null, `Saldo inicial: ${L.dias(p.saldo)}`)))))),
    h('section.bloque', null, h('h2', null, 'Feriados considerados'),
      anios.map((a) => h('details.anio', null, h('summary', null, String(a)),
        h('ul', null, Object.entries(FERIADOS).filter(([d]) => d.startsWith(a)).map(([d, n]) => h('li', null, h('span', null, F_SEMANA.format(L.aFecha(d))), n)))))));
}

/* ---------- Recorrido guiado ---------- */

// Cada paso prepara la pantalla y espera que la solicitud llegue al resultado previsto.
const PASOS_RECORRIDO = [
  { persona: 'camila', titulo: 'Camila pide un notebook', texto: 'La compra cuesta $850.000. Por ese monto la revisan Jefatura y Finanzas. Envía la solicitud.',
    preparar: () => { estado.prellenado = { tipo: 'compra', datos: { ...RECORRIDO.compra } }; return '#/nueva'; },
    objetivo: '[data-accion=enviar]', listo: (s) => s.tipo === 'compra' && s.autor === 'camila' && s.estado === 'revision' && s.paso === 0 && L.rutaDe(s).length === 2, hecho: 'Enviada. Diego ya la tiene en su bandeja.' },
  { persona: 'diego', titulo: 'Diego aprueba', texto: 'Es la jefatura de Camila. Ve el monto, el motivo y a quién le toca después. Aprueba.',
    objetivo: '[data-accion=aprobar]', listo: (s) => s.estado === 'revision' && s.paso === 1, hecho: 'Aprobada por Jefatura. Pasó sola a Finanzas.' },
  { persona: 'valentina', titulo: 'Valentina la devuelve', texto: 'Falta la cotización. Al devolver, el motivo es obligatorio y queda en el historial.', comentario: RECORRIDO.devolucion,
    objetivo: '[data-accion=devolver]', listo: (s) => s.estado === 'devuelta', hecho: 'Devuelta. Camila sabe qué falta y quién lo pidió.' },
  { persona: 'camila', titulo: 'Camila corrige', texto: 'Agrega el número de la cotización y la reenvía. Vuelve al primer paso.',
    preparar: (id) => { estado.prellenado = { datos: RECORRIDO.correccion, comentario: RECORRIDO.respuesta }; return `#/corregir/${id}`; },
    objetivo: '[data-accion=reenviar]', listo: (s) => s.estado === 'revision' && s.paso === 0 && L.rutaDe(s).length === 2, hecho: 'Reenviada. El historial muestra qué cambió.' },
  { persona: 'diego', titulo: 'Diego revisa de nuevo', texto: 'En el historial ve el texto anterior y el nuevo. Aprueba.',
    objetivo: '[data-accion=aprobar]', listo: (s) => s.estado === 'revision' && s.paso === 1, hecho: 'Aprobada otra vez por Jefatura.' },
  { persona: 'valentina', titulo: 'Valentina da el último visto bueno', texto: 'Ahora la cotización está. Al aprobar, la solicitud queda cerrada.',
    objetivo: '[data-accion=aprobar]', listo: (s) => s.estado === 'aprobada', hecho: 'Aprobada. Ya no cambia.' },
  { persona: 'martin', titulo: 'Martín ve todo el historial', texto: 'Desde Gerencia queda claro quién decidió, cuándo y por qué. Sin buscar en correos.',
    preparar: (id) => `#/todas/${id}`, objetivo: '.historial', final: true },
];

function iniciarRecorrido() {
  if (recorrido) terminarRecorrido();
  recorrido = { i: 0, fase: 'hacer', id: null, previa: { persona: estado.persona, solicitudes: estado.solicitudes, modificada: estado.modificada, hash: location.hash || '#/bandeja' }, base: estado.solicitudes };
  prepararPaso();
}
function prepararPaso() {
  const paso = PASOS_RECORRIDO[recorrido.i];
  recorrido.fase = 'hacer';
  recorrido.base = estado.solicitudes;
  estado.persona = paso.persona;
  const hash = paso.preparar ? paso.preparar(recorrido.id) : `#/bandeja/${recorrido.id}`;
  estado.comentario = paso.comentario || '';
  recorrido.hash = hash;
  recorrido.enfocar = true;
  scrollTo(0, 0);
  ir(hash, { enfocar: false });
}
function recorridoRevisar(s) {
  if (!recorrido) return;
  const paso = PASOS_RECORRIDO[recorrido.i];
  const misma = recorrido.id ? s.id === recorrido.id : true;
  if (recorrido.fase === 'hacer' && !paso.final && misma && paso.listo(s)) { recorrido.id = s.id; recorrido.fase = 'hecho'; }
  else recorrido.fase = 'desvio';
}
// Elegir a la persona que sigue también hace avanzar el recorrido.
function recorridoAvanza(id) {
  if (recorrido?.fase !== 'hecho' || PASOS_RECORRIDO[recorrido.i + 1].persona !== id) return false;
  recorrido.i += 1;
  prepararPaso();
  return true;
}
function terminarRecorrido({ conservar = false } = {}) {
  if (!recorrido) return;
  const { previa } = recorrido;
  recorrido = null;
  estado.comentario = '';
  estado.prellenado = null;
  estado.presentada = true;
  if (conservar) estado.modificada = true;
  else Object.assign(estado, { persona: previa.persona, solicitudes: previa.solicitudes, modificada: previa.modificada });
  guardar();
  return previa;
}
function salirRecorrido() {
  const previa = terminarRecorrido();
  ir(previa.hash);
  avisar('Saliste del recorrido. La demostración quedó como estaba.');
}

function pintarRecorrido() {
  const dock = $('guia');
  document.querySelectorAll('.senalado').forEach((e) => e.classList.remove('senalado'));
  document.body.classList.toggle('en-recorrido', Boolean(recorrido));
  dock.hidden = !recorrido;
  if (!recorrido) document.documentElement.style.removeProperty('--dock');
  if (!recorrido) { dock.replaceChildren(); return; }

  const paso = PASOS_RECORRIDO[recorrido.i];
  const siguiente = PASOS_RECORRIDO[recorrido.i + 1];
  const objetivo = document.querySelector(paso.objetivo);
  const enSitio = estado.persona === paso.persona && (location.hash === recorrido.hash) && objetivo;
  let texto = paso.texto;
  let botones;
  if (recorrido.fase === 'desvio') {
    texto = 'Tomaste otro camino, que también funciona. Para seguir el recorrido, repite este paso.';
    botones = [h('button.boton.principal', { type: 'button', onclick: () => { estado.solicitudes = recorrido.base; prepararPaso(); } }, 'Repetir este paso')];
  } else if (paso.final) {
    botones = [
      h('button.boton.principal', { type: 'button', onclick: () => { const { id } = recorrido; terminarRecorrido({ conservar: true }); ir(`#/todas/${id}`); avisar('Recorrido completo. La solicitud del notebook quedó guardada en la demostración.'); } }, 'Terminar y seguir explorando'),
      h('button.boton', { type: 'button', onclick: salirRecorrido }, 'Dejar todo como estaba'),
    ];
  } else if (recorrido.fase === 'hecho') {
    texto = paso.hecho;
    botones = [h('button.boton.principal', { type: 'button', onclick: () => { recorrido.i += 1; prepararPaso(); } }, `Seguir como ${L.persona(siguiente.persona).nombre.split(' ')[0]}`)];
  } else if (!enSitio) {
    texto = 'Te moviste a otra pantalla. Vuelve cuando quieras.';
    botones = [h('button.boton.principal', { type: 'button', onclick: prepararPaso }, 'Volver al paso')];
  } else {
    objetivo.classList.add('senalado');
    botones = [h('button.boton.principal', { type: 'button', onclick: () => { recorrido.enfocar = true; document.querySelector(paso.objetivo)?.click(); } }, `Hacerlo: ${objetivo.textContent.toLowerCase()}`)];
  }
  if (!paso.final) botones.push(h('button.boton', { type: 'button', 'data-accion': 'salir-recorrido', onclick: salirRecorrido }, 'Salir'));

  dock.replaceChildren(
    h('div.dock-texto', { role: 'status' },
      h('p.dock-paso', null, `Paso ${recorrido.i + 1} de ${PASOS_RECORRIDO.length}`, h('span.avance', { 'aria-hidden': 'true' }, PASOS_RECORRIDO.map((_, i) => h(`i${i < recorrido.i || (i === recorrido.i && recorrido.fase === 'hecho') ? '.si' : i === recorrido.i ? '.ahora' : ''}`)))),
      h('h2', null, paso.titulo), h('p', null, texto)),
    h(`div.acciones${paso.final ? '.final' : ''}`, null, botones));
  document.documentElement.style.setProperty('--dock', `${dock.offsetHeight}px`);
  // Quien avanza desde esta barra conserva el foco en ella.
  if (recorrido.enfocar) dock.querySelector('.principal').focus({ preventScroll: true });
  recorrido.enfocar = false;
  if (paso.final && enSitio) document.querySelector('.historial').closest('section').scrollIntoView({ block: 'center' });
  else if (recorrido.fase === 'hacer' && enSitio) objetivo.scrollIntoView({ block: 'nearest' });
}

$('iniciar-recorrido').addEventListener('click', iniciarRecorrido);

/* ---------- Pintado ---------- */

function pantalla() {
  const { seccion, id } = leerRuta();
  if (seccion === 'corregir') {
    const s = buscar(id);
    if (s && L.accionesDe(estado.persona, s).some((a) => a === 'corregir' || a === 'editar')) return [pantallaFormulario(s), 'Corregir solicitud'];
    return [pantallaBandeja(id), 'Mi bandeja'];
  }
  if (seccion === 'nueva') return [pantallaFormulario(null), 'Nueva solicitud'];
  if (seccion === 'todas') return [pantallaTodas(id), 'Todas las solicitudes'];
  if (seccion === 'resumen') return [pantallaResumen(), 'Resumen'];
  if (seccion === 'reglas') return [pantallaReglas(), 'Reglas'];
  return [pantallaBandeja(id), 'Mi bandeja'];
}

function pintar({ enfocar = false } = {}) {
  const lista = document.querySelector('.lista');
  const desplazado = lista?.scrollTop;
  const [vista, titulo] = pantalla();
  $('contenido').replaceChildren(vista);
  pintarCabecera();
  document.title = `${titulo} · Demostración de BrainCore`;
  const nueva = document.querySelector('.lista');
  if (nueva && desplazado) nueva.scrollTop = desplazado;
  if (enfocar) {
    const abierto = leerRuta().id && document.querySelector('#detalle-titulo');
    const dividida = matchMedia('(min-width: 1000px)').matches && vista.classList.contains('bandeja');
    if (!abierto || !dividida) scrollTo(0, 0);
    else if (scrollY > vista.offsetTop) scrollTo(0, vista.offsetTop - 50);
    (abierto || vista.querySelector('h1'))?.focus({ preventScroll: true });
  }
  pintarRecorrido();
  estado.reciente = null;
}

addEventListener('hashchange', () => { const e = enfoqueSiguiente; enfoqueSiguiente = true; pintar({ enfocar: e }); });
addEventListener('resize', () => { if (recorrido) document.documentElement.style.setProperty('--dock', `${$('guia').offsetHeight}px`); });
pintar();
