# Auditoría UX: 1 (Barra completa) contra 7 (Mesa de trabajo)

## Cómo se hizo (y qué vale)

- **Los 25 perfiles son simulados.** Es una evaluación de experto, no una prueba con personas. Los puntajes son juicio razonado; sirven para ordenar problemas, no como dato de usuarios.
- **Medido en el navegador:** controles visibles, botones sin nombre, tamaño de letra y desbordes. Contado en el código: pasos por tarea.
- Antes de publicar, probar con 5 personas reales (un mostrador, un celular, alguien mayor).

## Veredicto

Tal como estaba, **la 1 era más cómoda para casi todos**: una pantalla, un botón "Nuevo" y nada que acomodar. El 7 sólo convenía a quien quiere ver varias cosas a la vez, y le cobraba esa complejidad a todos los demás.

Decisión: **el 7 arranca simple como la 1 y la división en paneles pasa a ser opcional.** No se rediseñó nada más.

## Mediciones

| Primera pantalla | 1 | 7 antes | 7 ahora |
|--|--|--|--|
| Controles a la vista, PC 1366 | 32 | 40 | **22** |
| Controles a la vista, celular 390 | 11 | 14 | 16 |
| Botones sin nombre, PC | 0 | 8 | **0** |
| Letra más chica, PC (px) | 13 | 10,8 | **13,3** |
| Secciones en la barra | 14 | 8 + "Más" | **5** |

En celular suben los controles porque ahora hay pestañas y botones con texto ("Después", "¿Por qué?").

## Escenarios (clics hasta abrir o confirmar, sin contar lo que se escribe)

| Tarea | 1 | 7 antes | 7 ahora |
|--|--|--|--|
| Sumar cliente | 3 | 3 | 3, desde cualquier pantalla |
| Dar turno | Nuevo, Dar un turno, elegir, Guardar | Agenda, Dar turno, elegir, Guardar | igual que la 1 |
| Cobrar un turno terminado | 2 | 2 | 2 |
| Ver estadísticas | 1 | 1 | **2** (Negocio, Números) |
| Editar un servicio | 2 | 3 ("Más") | 2 |
| Pedirle algo a Milo | 1 y escribir | 0 (dos cajas distintas) | 0 (una caja; la charla es pestaña de Hoy) |

## Problemas encontrados y qué se hizo

| Prioridad | Problema en el 7 | Cambio |
|--|--|--|
| Alta | Abría con dos paneles; abrir otro partía la pantalla solo | Una pantalla por vez; botón "Dividir" |
| Alta | No había "Nuevo": para anotar un gasto había que saber dónde | Botón "Nuevo" fijo, con las 5 acciones de la app |
| Alta | Servicios, ajustes y 4 pantallas más escondidas en "Más" | Las 5 secciones de la app real, con pestañas |
| Alta | El mismo cobro aparecía 3 veces en Hoy | Quedan "Para resolver" (3, con "Ver las 8") y "Sigue" |
| Alta | 8 botones que eran sólo un ícono sin nombre | Texto: "Después", "¿Por qué?", "Quitar", "Bloquear" |
| Media | "Caja" y "Cobrar" competían en la barra | "Caja del día" y "Mostrador" dentro de Caja |
| Media | Barra de arriba con 4 espacios, caja, tema, ayuda y acomodar | Buscador, Dividir, Ayuda y Nuevo; los espacios sólo al dividir |
| Media | "Meta del día" inventada | Eliminada |
| Media | "Clientes nuevos" de diciembre mostraba el total de clientes | Cuenta sólo los de primera visita |
| Media | Letra de 11 px y botones de panel de 32 px | Mínimo 13 px y botones de 40 px |

## Se conservó

Milo y sus aprobaciones, Deshacer, arrastrar turnos, mostrador, ficha al lado de la lista, gráficos, Ctrl K, atajos, paneles con bordes y esquinas, modo oscuro (ahora en Ajustes o pidiéndoselo a Milo).

## Pendiente (no se hizo para no inventar funciones)

- Vista según el rol (el empleado no debería ver la plata).
- Comparar sucursales y rubros sin turnos (almacén, restaurante): la prueba usa sólo una barbería.
- "Números" quedó a 2 clics, como en la app real. Si la gente lo usa a diario, subirlo a Hoy.
- Uso táctil de arrastrar turnos y mover paneles: en celular se usan los menús.

## Matriz por criterio (promedio simple, escritorio)

| Criterio | 1 | 7 antes | 7 ahora |
|--|--|--|--|
| Facilidad de aprendizaje | 8 | 5 | 8 |
| Claridad visual | 8 | 6 | 8 |
| Navegación | 7 | 5 | 8 |
| Cantidad de elementos | 6 | 4 | 7 |
| Carga cognitiva | 7 | 4 | 7 |
| Accesibilidad | 8 | 5 | 7 |
| Velocidad | 7 | 8 | 8 |
| Posibles confusiones (10 = ninguna) | 8 | 5 | 7 |

## Los 25 perfiles

Cada celda: `aprender claridad navegación cantidad carga acceso velocidad sin-confusión = nota`. La nota pesa triple lo que más le importa a ese perfil. Promedios: **1: 7,5 · 7 antes: 5,6 · 7 ahora: 7,6** (lo de "ahora" es una estimación mía sobre mis propios cambios; tomarlo con más cuidado). Empate práctico con la 1: el 7 la iguala o supera en 16 de 25 perfiles; para quien recién empieza en celular, la 1 sigue siendo igual de buena o mejor.

| # | Perfil | Equipo | Tarea | 1 Barra completa | 7 antes | 7 ahora (estimado) | Fricción principal en el 7 (antes) |
|--|--|--|--|--|--|--|--|
| 1 | Sin conocimientos de tecnología | PC | Cobrar | 8 8 7 6 7 8 7 8 = **7.4** | 3 6 5 4 4 5 8 4 = **4.4** | 8 8 8 7 7 7 8 7 = **7.4** | Dos cajas para escribirle a Milo y paneles que se mueven |
| 2 | Principiante digital | Cel | Dar turno | 8 8 8 8 8 8 7 8 = **7.9** | 6 7 5 6 6 5 6 6 = **5.8** | 8 8 8 8 7 7 7 8 = **7.8** | "Más" esconde Servicios y Ajustes |
| 3 | Usuario digital habitual | PC | Todo el día | 8 8 7 6 7 8 7 8 = **7.2** | 6 6 5 5 4 5 8 5 = **5.8** | 8 8 8 7 7 7 8 7 = **7.7** | Botones de panel solo con ícono |
| 4 | Emprendedora que recién abre | Cel | Cargar servicios | 8 8 8 8 8 8 7 8 = **7.9** | 6 7 5 6 6 5 6 6 = **5.8** | 8 8 8 8 7 7 7 8 = **7.8** | Servicios está dentro de "Más" |
| 5 | Peluquero que atiende solo | Cel | Cobrar entre cortes | 8 8 8 8 8 8 7 8 = **7.8** | 6 7 5 6 5 5 6 6 = **5.7** | 8 8 8 8 7 7 7 8 = **7.4** | Hoy repite el mismo cobro en 3 lugares |
| 6 | Dueña de barbería con equipo | PC | Ver el día y comisiones | 8 8 7 6 7 8 7 8 = **7.4** | 5 7 5 4 4 5 9 5 = **6.3** | 8 8 8 7 7 7 9 7 = **7.9** | Hoy demasiado largo |
| 7 | Comerciante de almacén | PC | Vender y stock | 8 8 7 6 7 8 7 8 = **7.2** | 5 6 5 4 4 5 8 5 = **5.7** | 8 8 8 7 7 7 8 7 = **7.7** | "Cobrar" y "Caja" parecen lo mismo |
| 8 | Kiosquero en hora pico | PC | Vender | 8 8 7 6 7 8 7 8 = **7.2** | 5 6 5 4 4 5 9 5 = **5.8** | 8 8 8 7 7 7 8 7 = **7.5** | Venta rápida buena, pero hay que encontrar "Cobrar" |
| 9 | Encargado de gimnasio | PC | Socios y pases | 8 8 7 6 7 8 7 8 = **7.4** | 5 6 5 4 4 5 8 5 = **5.2** | 8 8 8 7 7 7 8 7 = **7.5** | Clases y pases escondido en "Más" |
| 10 | Recepcionista de clínica | PC | Turnos con el teléfono en la mano | 8 8 7 6 7 8 7 8 = **7.5** | 5 6 5 4 3 5 8 5 = **5.6** | 8 8 8 7 7 7 8 7 = **7.6** | La pantalla se parte sola al abrir otra |
| 11 | Kinesióloga independiente | Cel | Agenda propia | 8 8 8 8 8 8 7 8 = **7.9** | 6 7 5 6 6 5 6 6 = **5.9** | 8 8 8 8 7 7 7 8 = **7.8** | 8 secciones abajo, se cortan |
| 12 | Dueño de restaurante | PC | Caja y proveedores | 8 8 6 6 7 8 7 8 = **7.0** | 5 6 4 4 4 5 8 5 = **5.4** | 8 8 7 7 7 7 8 7 = **7.4** | Rubro sin mesas: ninguna de las dos lo cubre |
| 13 | Encargada de cafetería | Cel | Gastos | 8 8 8 8 8 8 7 8 = **7.8** | 6 7 5 6 6 5 6 6 = **6.1** | 8 8 8 8 7 7 7 8 = **7.6** | Anotar gasto pide ir a Caja y luego a Gastos |
| 14 | Profesora particular | Cel | Recordatorios | 8 8 8 8 8 8 7 8 = **7.9** | 6 7 5 6 6 5 6 6 = **5.8** | 8 8 8 8 7 7 7 8 = **7.8** | Mensajes fuera de la barra visible en celular |
| 15 | Veterinaria chica (3 empleados) | PC | Clientes e historial | 8 8 7 6 7 8 7 8 = **7.4** | 5 6 5 4 4 5 8 5 = **5.2** | 8 8 8 7 7 7 8 7 = **7.5** | Ficha bien; volver requiere entender el panel |
| 16 | Pyme de servicios (12 empleados) | PC | Presupuestos | 8 8 7 6 7 8 7 8 = **7.2** | 5 6 5 4 4 5 8 5 = **5.0** | 8 8 8 7 7 7 8 7 = **7.5** | Presupuestos escondido en "Más" |
| 17 | Empresa mediana multisucursal | PC | Comparar y decidir | 8 8 7 6 7 8 7 8 = **7.4** | 5 6 5 5 4 5 9 5 = **6.2** | 8 8 8 7 7 7 8 7 = **7.7** | No hay vista de sucursales en ninguna |
| 18 | Gerente que solo mira números | PC | Estadísticas | 8 8 7 6 7 8 7 8 = **7.6** | 5 7 5 4 4 5 8 5 = **5.6** | 8 8 8 7 7 7 8 7 = **7.7** | Números largo pero claro |
| 19 | Administrativo con mucho volumen | PC | Cargar y cobrar en serie | 8 8 7 6 7 8 6 8 = **7.0** | 5 6 5 5 6 5 9 5 = **6.2** | 8 8 8 8 7 7 9 7 = **8.0** | Gana con dos paneles |
| 20 | Empleado nuevo bajo presión | PC | Cobrar ya | 8 8 7 6 7 8 7 8 = **7.5** | 4 6 5 4 3 5 8 5 = **4.6** | 8 8 8 7 7 7 8 7 = **7.4** | Demasiados controles en la primera vista |
| 21 | Usuaria que prioriza rapidez | PC | Atajos | 8 8 7 6 7 8 7 8 = **7.3** | 7 6 5 4 6 5 9 5 = **6.5** | 9 8 8 7 7 7 9 7 = **8.0** | Ctrl K y arrastre son una ventaja |
| 22 | Persona mayor (68) | PC | Leer y tocar | 8 8 7 6 7 8 7 8 = **7.6** | 5 5 5 4 4 4 8 5 = **4.9** | 8 8 8 7 7 7 8 7 = **7.4** | Letra de 11 px y botones sin nombre |
| 23 | Usuario solo de celular | Cel | Todo | 8 8 8 8 8 8 7 8 = **7.9** | 6 7 5 6 6 5 6 6 = **5.6** | 8 8 8 8 7 7 7 8 = **7.6** | Barra inferior con scroll |
| 24 | Usuario de monitor grande | PC | Tener todo a la vista | 8 7 7 6 7 8 7 8 = **7.2** | 5 8 5 6 6 5 9 5 = **6.9** | 8 9 8 8 7 7 9 7 = **8.2** | Gana: el 1 deja la pantalla vacía |
| 25 | Persona que usa teclado y lector | PC | Navegar sin mouse | 8 8 7 6 7 7 7 8 = **7.2** | 5 6 5 4 4 4 8 5 = **4.9** | 8 8 8 7 7 6 8 7 = **7.2** | 8 botones sin nombre; mover paneles es de mouse |
