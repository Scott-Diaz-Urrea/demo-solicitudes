# Solicitudes y aprobaciones

Demostración de BrainCore. Muestra cómo una empresa puede pedir y autorizar compras, reembolsos y vacaciones sin perder la pista entre correos: quién aprobó, quién tiene que responder y desde cuándo.

## Cómo abrirla

Necesita un servidor local, porque usa módulos de JavaScript:

```
python -m http.server 8781
```

Luego abre http://localhost:8781. Las pruebas de las reglas se ejecutan con `node pruebas.js`.

## Qué es real y qué es simulado

| Funciona de verdad | Es simulado o no existe |
|---|---|
| Las 9 reglas del plan, aplicadas en `logica.js` y no solo en los botones | Las personas, los proveedores, los montos y los saldos de vacaciones son inventados |
| La ruta según tipo y monto, el historial y el resumen | No hay clave: se cambia de persona con un selector |
| El cálculo de días hábiles con feriados nacionales | No envía correos ni avisos |
| La descarga en CSV | No sube archivos: del comprobante se guarda solo el nombre |
| El guardado en el navegador del visitante (`localStorage`, clave `demo-solicitudes`) | No hay servidor, base de datos, firma electrónica ni conexión con otros sistemas |

El historial no se puede editar ni borrar **desde la pantalla**. Como los datos están en el navegador, alguien con conocimientos técnicos podría cambiarlos ahí. Un sistema real necesita servidor, acceso con clave y auditoría protegida.

La demostración no calcula el derecho legal a vacaciones de nadie.

## Archivos

- `datos.js`: personas, montos de corte, feriados, solicitudes iniciales y textos del recorrido.
- `logica.js`: reglas y cálculos, sin tocar la pantalla.
- `app.js`: pantalla y eventos. `index.html` y `estilo.css`: estructura y diseño.
- `pruebas.js`: pruebas de `logica.js`. `package.json` solo existe para que Node lea los módulos.
- `img/`: icono, portada y capturas para el portafolio.

Sin librerías externas. La tipografía Hanken Grotesk se carga desde Google Fonts; sin conexión se usa la del sistema.

## Feriados

Están en `datos.js`. Son los nacionales; no incluye los regionales (Arica y Parinacota, 7 de junio; Chillán y Chillán Viejo, 20 de agosto). Consultados el 30 de diciembre de 2026:

- **2027:** https://www.feriados.cl, que indica la ley de cada feriado. Coincide con https://api.boostr.cl/holidays/2027.json, https://date.nager.at/api/v3/PublicHolidays/2027/CL y la nota de La Tercera del 23-12-2026.
- **2026:** https://api.boostr.cl/holidays/2026.json. Coincide con https://date.nager.at/api/v3/PublicHolidays/2026/CL y con CNN Chile (https://www.cnnchile.com/servicios/que-feriados-hay-en-2026-y-cuales-son-irrenunciables/).
- **2028:** https://www.feriados.cl/2028.php, **una sola fuente**. Se agregó para que la demo siga aceptando vacaciones a fines de 2027. No incluye los feriados por elecciones, que caen en domingo y no cambian la cuenta.

No se pudo abrir una lista oficial del Estado: ChileAtiende rechazó la consulta automática y no se encontró una en la Dirección del Trabajo. Feriados.cl declara usar información de la Biblioteca del Congreso Nacional.

**Mantención:** antes de fines de 2028 hay que agregar los años siguientes. Sin ellos la demo abre igual, pero no acepta vacaciones posteriores al último año cargado y lo explica.

## Decisiones tomadas donde el plan no definía

- **Saldo:** se descuentan los días aprobados y también los que están en revisión, para no pedir dos veces los mismos.
- **Borradores:** solo los ve quien los creó, también si los anula sin enviarlos. No aparecen en Todas, Resumen, filtros ni CSV. Por eso hay 24 solicitudes iniciales y Gerencia ve 22.
- **Vacaciones cruzadas:** no se envían si comparten algún día del calendario con otras propias en revisión o aprobadas. Las devueltas, rechazadas, anuladas y los borradores no cuentan; una devuelta se revisa otra vez al reenviarla.
- **Compras de Diego desde $1.000.001:** Martín decide dos veces, primero en reemplazo de Jefatura y al final como Gerencia. La pantalla explica por qué.
- **Fechas:** las vacaciones no pueden partir antes de hoy y un gasto no puede tener fecha futura.
- **Quién ve qué:** cada persona ve lo que pidió, lo que espera su decisión y lo que ya resolvió. Gerencia ve todo lo enviado.
- **"Ya las decidí":** la bandeja agrega este grupo plegado, para que quien resuelve pueda volver a consultar.
- **Tiempo de respuesta:** promedio desde que la solicitud llega a un paso hasta que se resuelve, en días corridos.
- **Monto aprobado del mes:** compras y reembolsos, según la fecha de la última aprobación.
- **Resumen:** aclara que es una muestra pedida por dos personas, no una empresa completa. Agrega el tiempo por paso y las solicitudes que llevan más tiempo esperando.
- **Correcciones:** el historial muestra el valor anterior y el nuevo.
- **Recorrido guiado:** trabaja sobre una copia. Al salir, todo queda como estaba; al terminar, se puede conservar la solicitud creada.
- **Fechas al día:** mientras el visitante no cambie nada, las fechas se recalculan en cada visita. Desde el primer cambio quedan fijas hasta reiniciar.

