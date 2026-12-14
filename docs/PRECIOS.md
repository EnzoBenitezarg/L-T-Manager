# Plata: cuánto gastamos, cuánto ganamos y cómo llegar al primer cliente

> Precios mirados el **11/12/2026** en las páginas oficiales. Dólar: **$2.150** (tarjeta). Cambian seguido: revisar antes de pagar.
> Lo que no pudimos confirmar está marcado como **(falta)**. Este es el único documento de plata: si algo cambia, se corrige acá.

## 1. Qué usamos de verdad

En el repo **no hay nada de Hostinger**. La app está armada para **Vercel** (`vercel.json` con 4 crons) + **Neon** (Postgres) + **DeepSeek** (Milo) + **MercadoPago** (cobros) + **Resend** (mails).
Si Hostinger se paga por otro lado (dominio, mail, hosting), anotarlo en la tabla de gastos.

## 2. Cuánto gastamos por mes

| Pieza | Hoy (sin clientes) | Lanzamiento (con clientes pagos) | Por qué |
|---|---|---|---|
| App (Vercel) | $0 (Hobby) | **USD 20** ($43.000) | Hobby **prohíbe uso comercial**: hay que pasar a Pro con el primer cobro |
| Base (Neon) | $0 (Free) | **~USD 15** ($32.000) (Launch, paga por uso) | Free solo restaura datos hasta 6 horas atrás; Launch, 7 días |
| IA (DeepSeek) | USD 5 una sola vez | Por uso: ver sección 3 | Se carga saldo antes, no se puede pasar del saldo |
| Mails (Resend) | $0 | $0 (hasta 3.000 por mes) | |
| Dominio `.com.ar` | $0 (opcional) | **$710** ($8.500 por año) | |
| **Total** | **$0 a $710** | **~USD 35 ≈ $76.000 por mes** + IA + comisión de MercadoPago | |

**(falta)** Impuestos propios (monotributo, Ingresos Brutos) y facturación: hablarlo con un contador antes del primer cobro. Los márgenes de la sección 5 son antes de impuestos.

## 3. Milo (DeepSeek): cuánto cuesta

Modelo `deepseek-flash`. Precio por millón de tokens: **entrada USD 0,15 / salida 0,60** en horario barato, el doble en horario caro.
Horario caro = lunes a viernes, 22:00 a 01:00 y 03:00 a 07:00 de Argentina. **El horario de trabajo de un local es barato.** Lo repetido (cache) cuesta casi cero.
Una consulta típica gasta ~2.000 tokens de entrada y 300 de salida: **USD 0,0005**.

| Plan | Consultas por mes | Costo máximo (si gasta todo el cupo) |
|---|---|---|
| Básico | 500 | USD 0,25 ($540) |
| Pyme | 2.000 | USD 1,00 ($2.150) |
| Empresa | 8.000 | USD 4,00 ($8.600) |

- Aunque todo caiga en horario caro, Empresa llegaría a ~$17.000: el 21% de su precio. Sigue habiendo margen.
- **DeepSeek guarda datos en China.** Milo no le manda teléfonos ni mails, pero sí nombres: decirlo en la política de privacidad.
- Si DeepSeek falla o sube de precio, el código ya acepta Gemini, Groq y OpenRouter como respaldo. Esto cambió varias veces en 2026: no depender de un solo proveedor.

## 4. Dónde alojar y qué base usar

| Opción | Precio por mes | A favor | En contra |
|---|---|---|---|
| **Vercel Pro + Neon** (lo actual) | USD 35 | Ya funciona, crons incluidos, cero servidores que cuidar | Las fotos no se guardan (ver abajo) |
| Hostinger Node.js administrado | USD 2,79 a 7,99 *prometido*; **renueva a USD 16,99 a 25,99** | Disco que no se borra, soporte | El precio bajo exige pagar **4 años por adelantado** (USD 134 a 384). Su base es **MySQL** y el proyecto usa **Postgres**: seguiríamos con Neon. No verificamos que corra Next 16 ni los crons |
| Hostinger VPS KVM 2 | USD 8,79 *prometido* (2 años por adelantado, USD 211); **renueva a USD 14,99** | La base y la app en una sola máquina, ahorra ~USD 20 | Nosotros somos los administradores: backups, seguridad, actualizaciones, caídas |
| Supabase Pro | USD 25 (la base + 100 GB de archivos) | Guarda las fotos | Más caro que Neon; el plan gratis **se pausa** a la semana sin uso |

**Recomendación:** quedarse con **Vercel + Neon** hasta tener ~10 clientes. La diferencia con Hostinger es de USD 3 a 20 por mes, que **se paga con un solo cliente**, y a cambio perderíamos tiempo en administrar un servidor. Revisar la VPS cuando el hosting pese más del 10% de lo que facturamos.
Probar Hostinger solo si queremos: tiene 30 días de devolución. No migrar sin una prueba con las 4 tareas automáticas y la base.

**Las fotos de la página pública** hoy se guardan en una carpeta (`storage/`) que Vercel **borra en cada actualización**. Antes de vender la página hay que moverlas a: Cloudflare R2 (10 GB gratis, no cobra por bajar archivos; dato de Cloudflare, falta revisar), o el almacenamiento de objetos de Neon (5 GB gratis).

**Cómo crece el costo (estimado con 1.000 visitas por mes por negocio):** una página pública cuesta ~USD 0,10 por mes recién cuando ya hay más de 500 negocios. Hasta ahí entra en el plan Pro que ya pagamos.

## 5. Cuánto ganamos

Comisión de MercadoPago en suscripciones: **entre 1,49% y 6,99% + IVA**, según cuándo se acredita. Usamos 4,49% + IVA (10 días) = **5,4%**.

| Plan | Precio | − MercadoPago | − IA (máx.) | **Queda** |
|---|---|---|---|---|
| Básico | $24.000 | $1.300 | $540 | **$22.200** |
| Pyme | $49.000 | $2.660 | $2.150 | **$44.200** |
| Empresa | $79.000 | $4.290 | $8.600 | **$66.100** |

Costos fijos de lanzamiento: **$76.000**. **Para no perder** hace falta alguno de estos grupos:

| Clientes | Entra por mes | Resultado |
|---|---|---|
| 0 | $0 | Pérdida de ~$700 (solo el dominio) |
| 3 Básico | $66.500 | Pérdida de ~$9.500 |
| **4 Básico**, o **2 Pyme**, o **1 Empresa + 1 Básico** | ~$88.000 | **Equilibrio**: apenas ganamos |
| 10 (6 Básico, 3 Pyme, 1 Empresa) | $370.000 de ventas | **~$255.000 de ganancia** antes de impuestos |

Los costos casi no suben con más clientes: **el problema no es el hosting, es conseguir clientes.**

### Contra la competencia

| | Entrada | Equipo chico | Con IA |
|---|---|---|---|
| AgendaPro (Argentina) | $9.900 (1 persona) | $19.900 (2 profesionales) | $129.900, o $30.000 más de recepcionista |
| Fresha | no relevamos | no relevamos | USD 99,95 por local (~$215.000) |
| **B&T Manager** | **$24.000** (2 usuarios) | **$49.000** (5 usuarios) | **IA incluida**; Empresa $79.000 con 8.000 consultas |

Sin IA somos más caros; con IA, la mitad. **Vender la IA como el empleado que carga los datos, no como "agenda con IA".**

## 6. Cómo llegar al primer cliente y a la ganancia

**Meta 1 — primer cliente (primeras 4 semanas)**
1. **Un rubro y un barrio**: barberías de 1 a 5 personas cerca tuyo. No intentar con los 11 rubros.
2. **Salir a hablar**: 10 locales por día, en persona. Demo de 2 minutos en el celular: "Juan se cortó, pagó la mitad y el resto lo debe" y Milo lo carga.
3. **Primer cliente = conocido** (tu barbero, un familiar). Ofrecer precio fundador (por ejemplo $15.000 por 6 meses) a cambio de **foto, opinión y permiso para mostrarlo**.
4. **Nosotros le cargamos los datos** (servicios, horarios, clientes). Cargar a mano es lo que más hace abandonar a un negocio chico.
5. La prueba de **3 días es corta** para quien recién carga datos: recomendamos 7 a 14 días sin tarjeta (decisión pendiente).

**Meta 2 — 4 clientes (cubrir costos)**
6. **Cada cliente es un cartel**: su link de reservas en la bio de Instagram y en el estado de WhatsApp. Pie de página "Hecho con B&T".
7. **Referidos**: un mes gratis por cada negocio que traiga uno que pague.
8. **Videos cortos** (Reels/TikTok) de antes y después: "cómo dejé el cuaderno de fiado".
9. **Cobrar desde el día 1** con suscripción de MercadoPago. Plan anual con descuento para tener plata adelantada.

**Meta 3 — 10 a 20 clientes**
10. Medir cada semana: clientes nuevos, cuántos **siguen pagando al mes 2** y cuántos usan Milo. Si más de 1 de cada 5 se va, **arreglar el producto antes de buscar más gente**.
11. Subir de plan cuando el cliente use todo su cupo de IA, no antes.

**No hacer antes de tener 10 clientes:** publicidad paga, descuentos permanentes, rubros nuevos, funciones que ningún cliente pidió.

## 7. Errores a evitar en cada pieza

| Pieza | Riesgo | Qué hacer |
|---|---|---|
| Vercel | Hobby no permite cobrar | Pasar a Pro con el primer cliente; activar alerta de gasto |
| Neon | Free restaura solo 6 horas atrás | Launch (7 días) antes de cobrar; usar `DATABASE_URL_UNPOOLED` solo para migraciones |
| DeepSeek | Gasto sin control | Saldo prepago (USD 5 a 10), cupo por plan ya implementado, alerta al llegar al 80% |
| MercadoPago | Pago "fantasma" o duplicado | Validar siempre el aviso del pago (webhook) antes de activar un plan |
| Crons | `/api/cron/*` abierto | En producción exigen `CRON_SECRET`; en desarrollo ejecutan de verdad |
| Fotos | Se borran en cada deploy | Almacenamiento externo antes de vender la página |
| Dólar | Costos en USD, precios en pesos | Revisar los precios cada 3 meses |

## Fuentes

[DeepSeek](https://api-docs.deepseek.com/quick_start/pricing) · [Neon](https://neon.com/pricing) · [Vercel](https://vercel.com/pricing) · [Supabase](https://supabase.com/pricing) · [Hostinger Node.js](https://www.hostinger.com/nodejs-hosting) · [Hostinger VPS](https://www.hostinger.com/vps-hosting) · [MercadoPago suscripciones](https://www.mercadopago.com.ar/herramientas-para-vender/suscripciones) · [AgendaPro](https://agendapro.com/ar/planes) · [Fresha](https://www.fresha.com/en-GB/for-business/features/ai-concierge) · [Resend](https://resend.com/pricing) · [NIC Argentina](https://nic.ar/es/dominios/aranceles)
