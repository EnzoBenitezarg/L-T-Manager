// Ruta vieja de la reserva con varios servicios. Ahora /reservar acepta
// `servicios: [ids]` y hace lo mismo (con profesional, seña y cuestionario),
// así que esta solo la reenvía para no romper links o clientes viejos.
export { POST } from '../reservar/route';
