// Corre una vez al arrancar el servidor, antes de atender pedidos.
//
// Todo el código trabaja en hora local argentina (getHours, setHours, T00:00:00).
// Vercel y la mayoría de los hostings corren en UTC, y Vercel no deja definir la
// variable TZ, así que se fija acá. Sin esto, en producción los turnos quedan
// corridos tres horas y el "hoy" de la caja cambia a las 21.
export function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    process.env.TZ = 'America/Argentina/Buenos_Aires';
  }
}
