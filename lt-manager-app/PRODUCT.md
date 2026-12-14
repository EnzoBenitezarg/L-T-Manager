# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Dueños de negocios chicos de Argentina, primero barberías y estéticas de 1 a 5 personas. Muchos son grandes y no se llevan bien con la computadora: usan el celular entre cliente y cliente. También entran sus empleados y los clientes que reservan turnos.

## Product Purpose
B&T Manager deja al día turnos, caja, fiado y stock. Milo es el encargado del local: el dueño le cuenta qué pasó ("Juan se cortó, pagó la mitad y el resto lo debe"), Milo arma una tarjeta y el dueño la aprueba con un toque. Éxito: abrir la app y en 5 segundos saber qué hacer.

## Positioning
La IA no es un chat suelto: es el empleado que carga los datos, con aprobación. Las cuentas de plata las hace el servidor, no la IA. Sin comisión por turno: la plata de los clientes no pasa por B&T.

## Operating Context
Mostrador del local, celular en la mano, poco tiempo. El cliente reserva desde el link en Instagram o WhatsApp. Los mensajes los manda el dueño desde su WhatsApp; la app solo los prepara.

## Capabilities and Constraints
- 40 rubros, con cuatro modos: turnos, catálogo, mayorista y presupuesto. Se elige al crear la cuenta.
- Tres tipos de cuenta: negocio (dueño), empleado (lo suma el dueño desde Equipo) y cliente.
- Planes en `src/lib/planes.js`: Básico $24.000, Pyme $49.000, Empresa $79.000 por mes. Prueba de 3 días sin tarjeta (`DIAS_TRIAL`).
- Ingreso con email y contraseña o con Google.
- Hay una cuenta demo con datos de ejemplo.

## Brand Commitments
- Nombre: B&T Manager. Mascota: Milo, cara amarilla `#ffd45e`.
- Verde B&T `#0f5b47` (`#7fd6b3` en oscuro). Fondo claro. Letra Red Hat Display y Red Hat Text.
- Profesional y elegante, al nivel de AgendaPro pero con identidad propia. El usuario rechazó el violeta ("color genérico de IA"), la paleta crema y violeta, y lo temático ("frente de negocio de barrio").
- Sin fotos de personas ni de locales. El producto se muestra con capturas reales de la app (`scripts/capturas-landing.mjs`).
- Textos en español neutro y simple, con voseo.

## Evidence on Hand
- Capturas reales de la cuenta demo en `src/components/landing/capturas/`.
- No hay clientes, testimonios, reseñas ni cifras de uso todavía: no inventarlos.

## Product Principles
1. Si se puede hacer con un botón, se le puede pedir a Milo.
2. Nada se guarda sin la aprobación del dueño.
3. Claro antes que lindo: letra grande, pocas opciones, una acción principal por pantalla.
4. Mostrar el producto real, nunca prometer lo que no hace.

## Accessibility & Inclusion
Usuarios grandes: texto de 17-18 px como mínimo, botones de 48 px, buen contraste, todo usable con teclado y en celulares chicos.
