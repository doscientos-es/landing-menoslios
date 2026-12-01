# Menos Líos

Landing de Menos Líos, software de gestión de Doscientos para profesionales y empresas de servicios. El sitio está construido con Astro y Tailwind CSS y genera páginas estáticas.

- Dominio previsto: [menoslios.com](https://menoslios.com).
- Repositorio: [doscientos-es/landing-menoslios](https://github.com/doscientos-es/landing-menoslios).

## Desarrollo

Requiere Node.js 22.23.4 o superior y npm. Desde la raíz del proyecto:

- `npm ci`: instala las dependencias del lockfile.
- `npm run dev`: inicia el servidor de desarrollo.
- `npm run build`: genera el sitio en `dist/`.
- `npm run preview`: previsualiza la compilación.
- `node --test tests/*.test.mjs`: comprueba la marca y los metadatos del sitio compilado; ejecuta antes `npm run build`.

## Estructura

- `src/components/layout/`: cabecera y pie compartidos.
- `src/components/sections/`: secciones de la landing. `Ayudas` y `Beneficios` se conservan, pero no se muestran actualmente.
- `src/components/ui/`: piezas reutilizables de interfaz.
- `src/pages/`: página principal y páginas de sectores.
- `src/content/`: contenidos de sectores y funcionalidades.
- `src/layouts/Base.astro`: metadatos y estructura HTML compartida.
- `src/config/demo.ts`: enlace y texto de inscripción a la demo grupal.
- `astro.config.mjs`: configuración de Astro y dominio canónico.
- `public/`: recursos estáticos.

## Publicación

Publica el contenido de `dist/` y configura `menoslios.com` y su DNS en el proveedor de hosting. La llamada principal abre el alta de empresa en `https://app.menoslios.com/registro`. Quien aún esté comparando puede probar el recorrido en la web sin cuenta o apuntarse a la demo semanal en Cal.com. Revisa las fechas disponibles y añade nuevas sesiones antes de que se agoten.

## Precios

La sección pública consulta `https://app.menoslios.com/api/public-pricing` y guarda el catálogo validado
en el navegador durante una hora. En la landing solo muestra el precio del plan base; la vista anual expresa su equivalente mensual, indica el pago anual y deja el importe exacto en «Detalles de pago». Los precios de
usuarios adicionales y módulos se consultan en `https://app.menoslios.com/precios`. El importe base,
los asientos extra y las tarifas de módulos se publican desde **Superadmin → Planes y precios** en la
aplicación. No hay precios de reserva en la landing: si falla el catálogo, se puede reintentar o abrir
el catálogo en la app. `node --test tests/pricing.test.mjs` comprueba ese contrato.

## Mensaje de marca

- **Nombre:** Menos Líos, con espacio y tilde. El dominio se escribe `menoslios.com`.
- **Promesa principal:** «Del presupuesto al cobro». Acompáñala con la categoría «Software de gestión para empresas de servicios».
- **Asistente integrado:** «Lía de Menos Líos» en la web y «Lía» en el chat. Presenta acciones que ya existen y deja claro que la propuesta se revisa antes de guardarla.
- **Oficina y calle:** «La oficina y el equipo, en la misma página».
- **Por sector:** «Cada oficio tiene su ritmo».
- **Tarifas:** «Empieza con lo que necesitas». La cuota y los módulos vienen del catálogo, no de textos de campaña.

En `src/config/brand.ts` se comparte el nombre, la promesa de portada y la descripción social. Conservamos el verde, la lima y los fondos aprobados, asignados a tokens de texto y superficie en `src/styles/global.css`, junto con los activos existentes. La portada no reproduce vídeos de fondo. Onest se sirve localmente en WOFF2; su licencia SIL OFL está junto al archivo en `public/fonts/`.

## Recorrido interactivo y alcance

La portada muestra una simulación con datos ficticios de cuatro pasos: respuesta al presupuesto,
agenda, borrador del parte y registro de un cobro recibido. No conecta con la app, no pide datos
y no envía documentos ni pagos. Sin JavaScript se ven los cuatro ejemplos como contenido de
lectura. Con JavaScript pueden abrirse con flechas, Inicio y Fin, y la animación respeta la
preferencia de movimiento reducido. Los ejemplos de jornada y cierre trimestral funcionan sin JavaScript ni llamadas de red; el CSV contiene solo los datos ficticios del periodo elegido.

El texto se contrasta con los flujos `public-estimate-page`, `visit-report-editor`, `worker-paper-report`
e `invoice-detail-page` de la app. En sectores, se distingue la emisión programada de facturas
de los cobros registrados y la aceptación online de un presupuesto de la conformidad
documentada mediante una copia firmada a mano.

### Importación de materiales

Las referencias a OBRAMAT y Leroy Merlin identifican el origen de los PDF en pruebas, no
conexiones de cuenta ni acuerdos comerciales. No anuncies compatibilidad general hasta
validar los formatos con documentos reales anonimizados. No reutilices sus logotipos en este
sitio sin permiso: [OBRAMAT requiere consentimiento previo](https://conoce.obramat.es/politica-privacidad/)
y [ADEO requiere autorización previa por escrito](https://corporativo.leroymerlin.es/aviso-legal).
La [sala de prensa de Leroy Merlin](https://corporativo.leroymerlin.es/recursos-graficos)
ofrece un logotipo oficial, pero no concede autorización de uso en una landing comercial.

### Medios de producto

En `public/producto/` hay capturas de la aplicación y dos vídeos cortos sin audio obtenidos con datos ficticios. No uses cuentas, nombres, direcciones ni documentos reales al reemplazarlos. Los textos alternativos, dimensiones y descripciones están en `src/config/product-media.ts`. Los vídeos deben seguir siendo locales, de inicio manual y con alternativa textual que describa sus escenas en orden. «Ir a mi panel» utiliza el acceso normal de la aplicación (`/entrar`), no el área de plataforma.

Para repetir el smoke en Chromium, sirve `dist/` y ejecuta `tests/recorrido.browser.cjs` y `tests/premium.browser.cjs` con Playwright y Chromium ya instalados. El segundo verifica que la portada no descarga ningún MP4 hasta que se reproduce un vídeo.
