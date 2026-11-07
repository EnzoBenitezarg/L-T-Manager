// Textos legales de B&T Manager.
// Fuente única de verdad para versionar y no duplicar contenido entre páginas.
// IMPORTANTE (pre-lanzamiento): completar razón social, CUIT y domicilio real
// en RESPONSABLE antes de publicar. Los campos en null se muestran como
// "a completar" en las páginas legales para evitar publicar datos falsos.

export const VERSION_LEGAL = 'legal-2026-08-v1';
export const LEGAL_ACTUALIZADO = '2026-08-01';

// Versión que se guarda al aceptar Términos + Privacidad en el registro.
export const VERSION_TERMINOS = VERSION_LEGAL;

// Los datos del responsable salen del entorno: así el build de producción no
// publica placeholders y no hace falta tocar código para completarlos.
export const RESPONSABLE = {
  nombre: 'B&T Manager',
  email: 'soporte@ltmanager.com',
  emailDatos: 'privacidad@ltmanager.com',
  razonSocial: process.env.LEGAL_RAZON_SOCIAL || 'B&T Software',
  cuit: process.env.LEGAL_CUIT || null,
  domicilio: process.env.LEGAL_DOMICILIO || null,
};

export const EMAIL_SOPORTE = RESPONSABLE.email;
export const EMAIL_DATOS = RESPONSABLE.emailDatos;

// ─────────────────────────────────────────────────────────────
// POLÍTICA DE PRIVACIDAD
// ─────────────────────────────────────────────────────────────

const PRIVACIDAD_AR = [
  {
    id: 'responsable',
    titulo: '1. Responsable del tratamiento',
    parrafos: [
      'El responsable del tratamiento de los datos personales es B&T Manager. Podés contactarnos por cualquier consulta sobre tus datos en {emailDatos}.',
      'Domicilio legal: {domicilio}.',
    ],
  },
  {
    id: 'datos',
    titulo: '2. Qué datos recopilamos',
    parrafos: ['Recopilamos únicamente los datos necesarios para operar el servicio:'],
    lista: [
      'Datos de la cuenta del usuario: nombre, email y, si usás Google, tu identificador y foto de perfil. La contraseña se guarda cifrada (hash bcrypt), nunca en texto plano.',
      'Datos del negocio: nombre, rubro, horarios, servicios, profesionales y configuración.',
      'Datos de los clientes del negocio: nombre, teléfono, email, notas y el historial de turnos y cobros que el negocio carga.',
      'Datos de uso técnicos: dirección IP, tipo de navegador, cookies necesarias para la sesión y registros de actividad (auditoría).',
    ],
  },
  {
    id: 'finalidad',
    titulo: '3. Para qué usamos los datos y base legal',
    lista: [
      'Prestar el servicio y ejecutar el contrato: gestión de turnos, cobros, clientes, agenda y reportes (base: ejecución del contrato).',
      'Autenticar tu cuenta y mantener la sesión (base: ejecución del contrato).',
      'Enviar comunicaciones operativas: confirmaciones, recordatorios y avisos del servicio (base: ejecución del contrato o consentimiento).',
      'Mejorar el producto y prevenir fraudes o abusos (base: interés legítimo).',
      'Cumplir obligaciones legales y atender requerimientos de autoridad (base: obligación legal).',
    ],
  },
  {
    id: 'roles',
    titulo: '4. Nuestro rol y el rol del negocio',
    parrafos: [
      'B&T Manager actúa como encargado (procesador) de los datos de los clientes que el negocio carga en la plataforma. El negocio usuario es el responsable de esos datos: debe tratarlos con licitud, informar a sus clientes y contar con la legitimación necesaria para incluirlos.',
      'B&T Manager es responsable de los datos de la cuenta del negocio (usuarios) y de los datos técnicos de uso del servicio.',
    ],
  },
  {
    id: 'terceros',
    titulo: '5. Terceros que procesan datos',
    parrafos: ['Para funcionar, el servicio se apoya en proveedores que pueden acceder a datos por nuestra cuenta:'],
    lista: [
      'Hosting e infraestructura: Vercel.',
      'Inicio de sesión con Google (solo si elegís esa opción): Google LLC.',
      'Envío de emails transaccionales: Resend.',
      'Asistente de IA: Cloudflare (modelo Llama). El contenido que enviás al asistente puede ser procesado por ese proveedor.',
      'Pagos (cuando esté disponible): MercadoPago.',
    ],
  },
  {
    id: 'seguridad',
    titulo: '6. Cómo protegemos los datos',
    parrafos: [
      'Aplicamos medidas técnicas y organizativas razonables: contraseñas cifradas con bcrypt, cookies de sesión firmadas y httpOnly, control de acceso por rol y por negocio (cada negocio sólo ve sus datos), validación en el servidor y registros de auditoría interna.',
      'Ningún sistema es 100% seguro. Podés ver más en el Aviso de seguridad.',
    ],
  },
  {
    id: 'conservacion',
    titulo: '7. Cuánto conservamos los datos',
    parrafos: [
      'Conservamos los datos mientras la cuenta esté activa. Si eliminás tu cuenta, borramos tus datos personales y los del negocio asociados, salvo aquello que debamos conservar por obligación legal.',
      'Podés solicitar la baja y supresión de tus datos desde Configuración o escribiendo a {emailDatos}.',
    ],
  },
  {
    id: 'derechos',
    titulo: '8. Tus derechos (ARCO)',
    parrafos: [
      'Como titular de tus datos podés ejercer los derechos de acceso, rectificación, cancelación/supresión y oposición, de forma gratuita, escribiendo a {emailDatos}.',
      'También podés presentar una reclamación ante la Agencia de Acceso a la Información Pública (AAIP).',
    ],
  },
  {
    id: 'cookies-priv',
    titulo: '9. Cookies',
    parrafos: [
      'Usamos cookies necesarias para la sesión y, con tu consentimiento, cookies no esenciales. Podés leer la política completa en la Política de Cookies.',
    ],
  },
  {
    id: 'cambios-priv',
    titulo: '10. Cambios de esta política',
    parrafos: [
      'Podemos actualizar esta política. Cuando cambie de forma relevante, publicaremos la nueva versión y avisaremos a los usuarios activos. La fecha de última actualización figura arriba.',
    ],
  },
];

const PRIVACIDAD_GLOBAL = [
  {
    id: 'responsable',
    titulo: '1. Responsable del tratamiento',
    parrafos: [
      'Responsable: B&T Manager. Contacto de protección de datos: {emailDatos}. Domicilio legal: {domicilio}.',
      'La operación del servicio se realiza desde Argentina.',
    ],
  },
  {
    id: 'datos',
    titulo: '2. Qué datos tratamos',
    parrafos: [
      'Datos de la cuenta (nombre, email, identificador de Google), datos del negocio, datos de los clientes que el negocio carga, y datos técnicos de uso (IP, cookies, registros).',
    ],
  },
  {
    id: 'finalidad',
    titulo: '3. Finalidades y bases legales (RGPD Arts. 13-14)',
    lista: [
      'Prestación del servicio: ejecución del contrato.',
      'Seguridad, prevención de fraude y mejora del producto: interés legítimo.',
      'Comunicaciones operativas: ejecución del contrato.',
      'Comunicaciones de marketing (si las hubiera): consentimiento, revocable en cualquier momento.',
      'Cumplimiento legal: obligación legal.',
    ],
  },
  {
    id: 'roles',
    titulo: '4. Roles',
    parrafos: [
      'B&T Manager es encargado (procesador) de los datos de los clientes del negocio; el negocio usuario es el responsable y determina la finalidad de ese tratamiento.',
    ],
  },
  {
    id: 'terceros',
    titulo: '5. Encargados y transferencias internacionales',
    parrafos: [
      'Usamos proveedores como Vercel, Google, Resend, Cloudflare y, a futuro, MercadoPago. Algunos pueden tratar datos fuera del Espacio Económico Europeo.',
      'Argentina cuenta con decisión de adecuación de la Unión Europea (renovada en enero de 2024). Para el resto de los casos aplicamos garantías adecuadas, como cláusulas contractuales tipo.',
    ],
  },
  {
    id: 'derechos',
    titulo: '6. Tus derechos (RGPD)',
    parrafos: [
      'Podés ejercer los derechos de acceso, rectificación, supresión, portabilidad, limitación del tratamiento, oposición y revocación del consentimiento escribiendo a {emailDatos}.',
      'Tenés derecho a reclamar ante tu autoridad de control (en España, la AEPD; en Argentina, la AAIP).',
    ],
  },
  {
    id: 'ia',
    titulo: '7. Uso de IA y decisiones automatizadas',
    parrafos: [
      'El asistente de la sección IA utiliza modelos de lenguaje para responder consultas y preparar borradores. No toma decisiones con efectos jurídicos sobre las personas: sus resultados son sugerencias que el usuario revisa y decide.',
      'Cuando interactúas con el asistente se te informa que estás hablando con un sistema de IA y el contenido generado se etiqueta como tal.',
    ],
  },
  {
    id: 'ley',
    titulo: '8. Legislación aplicable',
    parrafos: [
      'Para usuarios fuera de Argentina rige esta variante Global, alineada al RGPD. La operación se realiza desde Argentina y, para el resto, se respetan las normas irrenunciables de protección al consumidor y de datos del país del usuario.',
    ],
  },
];

// ─────────────────────────────────────────────────────────────
// TÉRMINOS Y CONDICIONES
// ─────────────────────────────────────────────────────────────

const TERMINOS_AR = [
  {
    id: 'aceptacion',
    titulo: '1. Aceptación',
    parrafos: [
      'Al crear una cuenta y usar B&T Manager aceptás estos Términos y Condiciones y la Política de Privacidad. Si no estás de acuerdo, no uses el servicio.',
    ],
  },
  {
    id: 'servicio',
    titulo: '2. Qué es el servicio',
    parrafos: [
      'B&T Manager es un software de gestión para negocios (turnos, clientes, cobros, reportes y mensajería). Es un complemento de herramientas como WhatsApp: no envía mensajes por su cuenta, prepara el contenido para que el negocio lo envíe.',
    ],
  },
  {
    id: 'cuenta',
    titulo: '3. Tu cuenta',
    lista: [
      'Sos responsable de la veracidad de los datos que cargás y de mantener la confidencialidad de tu contraseña.',
      'No podés compartir tu cuenta fuera del negocio ni usarla para fines ilícitos.',
      'Debés ser mayor de edad y tener capacidad para contratar.',
    ],
  },
  {
    id: 'datos-clientes',
    titulo: '4. Datos de tus clientes',
    parrafos: [
      'El negocio es el responsable de los datos de sus clientes que carga en la plataforma. Te comprometés a tratarlos con licitud y a contar con la legitimación necesaria (por ejemplo, el consentimiento de tus clientes).',
      'B&T Manager actúa como encargado de esos datos y los trata siguiendo tus instrucciones y la Política de Privacidad.',
    ],
  },
  {
    id: 'suscripcion',
    titulo: '5. Compras y suscripciones',
    parrafos: ['Reglas comerciales de los planes (Básico, Pyme y Empresa):'],
    lista: [
      'Precios en pesos argentinos (ARS), impuestos incluidos salvo indicación en contrario. El medio de pago previsto es MercadoPago.',
      'La suscripción se renueva automáticamente por período. Podés cancelar antes del vencimiento para que no se renueve.',
      'Si das de baja el plan, la cuenta sigue funcionando hasta el vencimiento del período pago y después el panel queda bloqueado. Tus datos se conservan.',
      'Los períodos parciales no se reembolsan, salvo error atribuible a B&T Manager. En ese caso se detallan los supuestos y se devuelve el monto correspondiente.',
      'Si cambiamos el precio, avisamos con 30 días de anticipación. Si no aceptás el nuevo precio, podés cancelar sin cargo.',
      'Derecho de arrepentimiento (Ley 24.240 y Res. 424/2020): tenés 10 días desde la contratación para arrepentirte sin costo. Escribí a {emailSoporte}.',
      'Falta de pago: el plan puede suspenderse y, tras un período de gracia, degradarse. No borramos tus datos durante el período de gracia.',
    ],
  },
  {
    id: 'licencia',
    titulo: '6. Licencia de uso',
    parrafos: [
      'Te otorgamos una licencia personal, limitada, no exclusiva, no transferible y no sublicenciable para usar el software dentro de tu negocio. No incluye licencia sobre la marca ni el logo de B&T Manager.',
    ],
  },
  {
    id: 'pi',
    titulo: '7. Propiedad intelectual',
    parrafos: [
      'El software, el código, el diseño, el logo y la marca B&T Manager son de nuestra propiedad. Vos conservás la titularidad de tus datos y de los de tus clientes.',
    ],
  },
  {
    id: 'uso',
    titulo: '8. Uso aceptable',
    parrafos: ['Queda prohibido:'],
    lista: [
      'Revender, alquilar, sublicenciar o poner el servicio a disposición de terceros sin autorización.',
      'Extraer datos de forma masiva (scraping) o intentar vulnerar la seguridad del servicio.',
      'Cargar datos de terceros sin la legitimación necesaria o realizar actividades ilícitas.',
    ],
  },
  {
    id: 'disclaimer',
    titulo: '9. Garantías y disclaimer',
    parrafos: [
      'El software se provee "tal cual" y "según disponibilidad". No garantizamos resultados comerciales ni disponibilidad ininterrumpida o libre de errores.',
    ],
  },
  {
    id: 'responsabilidad',
    titulo: '10. Limitación de responsabilidad',
    parrafos: [
      'En la máxima medida permitida por la ley, nuestra responsabilidad total se limita al monto abonado por el servicio en los últimos 12 meses. No respondemos por daños indirectos, lucro cesante ni pérdida de datos derivada de un uso indebido.',
    ],
  },
  {
    id: 'indemnidad',
    titulo: '11. Indemnidad',
    parrafos: [
      'El negocio usuario responde y mantiene indemne a B&T Manager frente a reclamos de terceros derivados del mal uso de los datos de sus clientes o de conductas que infrinjan estos Términos o la ley.',
    ],
  },
  {
    id: 'jurisdiccion',
    titulo: '12. Ley aplicable y jurisdicción',
    parrafos: [
      'Estos Términos se rigen por las leyes de la República Argentina. Las controversias se someten a los tribunales competentes de la República Argentina, sin perjuicio de las normas irrenunciables de protección al consumidor del país del usuario.',
    ],
  },
  {
    id: 'cambios',
    titulo: '13. Cambios de los Términos',
    parrafos: [
      'Podemos actualizar estos Términos. Avisaremos los cambios relevantes y registraremos la versión aceptada por cada usuario.',
    ],
  },
];

const TERMINOS_GLOBAL = [
  ...TERMINOS_AR,
  {
    id: 'global',
    titulo: '14. Usuarios fuera de Argentina',
    parrafos: [
      'Si usás el servicio fuera de Argentina, se aplica además la Política de Privacidad en su variante Global (alineada al RGPD), incluidos tus derechos de acceso, rectificación, supresión, portabilidad, limitación, oposición y revocación del consentimiento.',
      'Nada en estos Términos limita los derechos que te otorguen las normas imperativas de tu país de residencia.',
    ],
  },
];

export const PRIVACIDAD = { ar: PRIVACIDAD_AR, global: PRIVACIDAD_GLOBAL };
export const TERMINOS = { ar: TERMINOS_AR, global: TERMINOS_GLOBAL };
