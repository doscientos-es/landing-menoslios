export const captures = {
  agenda: {
    src: '/producto/agenda.webp',
    width: 1080,
    height: 760,
    alt: 'Pantalla de Planificación con visitas ficticias y una visita sin persona ni equipo en Por resolver.',
  },
  presupuesto: {
    src: '/producto/presupuesto.webp',
    width: 1080,
    height: 760,
    alt: 'Lista de presupuestos de ejemplo con estados y filtros Sin respuesta y Vigencia pasada.',
  },
  semana: {
    src: '/producto/semana-tecnico.webp',
    width: 390,
    height: 850,
    alt: 'Mi jornada en el móvil: calendario semanal con el total de visitas hechas y previstas y el detalle por día.',
  },
  jornada: {
    src: '/producto/mi-jornada.webp',
    width: 390,
    height: 850,
    alt: 'Pantalla Mi jornada con la agenda y la próxima visita de ejemplo.',
  },
  parte: {
    src: '/producto/parte-movil.webp',
    width: 390,
    height: 850,
    alt: 'Parte de visita de ejemplo en el móvil: lista de comprobaciones, notas del técnico y botón Guardar parte.',
  },
  trimestre: {
    src: '/producto/facturas-trimestre.webp',
    width: 832,
    height: 615,
    alt: 'Facturas emitidas filtradas por fecha: dos facturas, un total de 631 euros y la acción para descargar el CSV.',
  },
  cobros: {
    src: '/producto/cobros.webp',
    width: 1080,
    height: 760,
    alt: 'Vista de facturas de ejemplo con el saldo por cobrar y el filtro de vencidas.',
  },
} as const;

type TourAction = {
  label: string
  outcome: string
  hotspot?: readonly [x: number, y: number, width: number, height: number]
  pan?: number
  facts?: readonly (readonly [label: string, value: string])[]
  link?: { href: string; label: string }
  photo?: { src: string; alt: string; width: number; height: number }
}

type TourStep = {
  label: string
  title: string
  description: string
  capture: (typeof captures)[keyof typeof captures]
  actions: readonly TourAction[]
}

type Walkthrough = {
  id: 'oficina' | 'tecnico'
  label: string
  title: string
  steps: readonly TourStep[]
}

export const walkthroughs: readonly Walkthrough[] = [
  {
    id: 'oficina',
    label: 'Oficina',
    title: 'Desde la oficina',
    steps: [
      {
        label: 'Presupuesto',
        title: 'De enviado a aceptado',
        description: 'Revisa quién ha respondido antes de pasar el trabajo a agenda.',
        capture: captures.presupuesto,
        actions: [
          {
            label: 'Sin respuesta',
            outcome: 'Filtra las propuestas que todavía esperan respuesta del cliente.',
            hotspot: [55.9, 15.6, 20.5, 9],
            facts: [['Sin respuesta', '2 presupuestos']],
          },
          {
            label: 'Ver el aceptado',
            outcome: 'Aceptado. Ya puedes preparar la visita.',
            hotspot: [84.5, 48.2, 14, 8],
            facts: [['Trabajo', 'Limpieza de zonas comunes'], ['Estado', 'Aceptado']],
          },
        ],
      },
      {
        label: 'Agenda',
        title: 'Del aviso a una fecha',
        description: 'Resuelve las visitas sin persona asignada y ajusta sus horarios.',
        capture: captures.agenda,
        actions: [
          {
            label: 'Por resolver',
            outcome: 'La agenda separa las visitas sin persona o equipo de las que ya están planificadas.',
            hotspot: [60, 25.9, 72, 20],
            facts: [['Visita', 'Comprobación de cuadro eléctrico'], ['Estado', 'Sin asignar']],
          },
          {
            label: 'Asignar una visita',
            outcome: 'Elige la persona responsable y la franja antes de guardar.',
            hotspot: [92.1, 28.8, 12, 7],
            facts: [['Persona', 'Ana'], ['Horario', 'Hoy, 16:00']],
          },
          {
            label: 'Reprogramar',
            outcome: 'Cambia la fecha y la hora sin perder la ficha de la visita.',
            hotspot: [84.7, 79.4, 13, 7],
            pan: 38,
            facts: [['Antes', 'Hoy, 14:00'], ['Nueva franja', 'Mañana, 10:00']],
          },
        ],
      },
      {
        label: 'Facturas',
        title: 'Qué queda por cobrar',
        description: 'Revisa los borradores, filtra las facturas emitidas o anota un ingreso.',
        capture: captures.cobros,
        actions: [
          {
            label: 'Revisar borradores',
            outcome: 'Revisa el borrador antes de emitir la factura.',
            hotspot: [37.6, 10.8, 11, 7],
            facts: [['Antes de emitir', 'Revisa los datos y los importes']],
          },
          {
            label: 'Ver pendientes',
            outcome: 'Compara el saldo pendiente con las facturas que ya han vencido.',
            hotspot: [55.8, 21, 21, 9],
            facts: [['Por cobrar', '1.640,00 €'], ['Vencidas', '1.160,00 €']],
          },
          {
            label: 'Exportar CSV',
            outcome: 'El CSV exporta las facturas que coinciden con tus filtros.',
            hotspot: [91.4, 29.2, 10, 7],
            link: { href: '#ejemplo-trimestre', label: 'Probar el filtro y descargar un CSV' },
          },
          {
            label: 'Registrar cobro',
            outcome: 'Anota el dinero ya recibido. Este paso no cobra al cliente.',
            hotspot: [86.7, 37.6, 13, 7],
            facts: [['Pendiente', '400,00 €'], ['Recibido', '180,00 €'], ['Saldo restante', '220,00 €']],
          },
        ],
      },
    ],
  },
  {
    id: 'tecnico',
    label: 'Técnico',
    title: 'Desde el móvil del técnico',
    steps: [
      {
        label: 'Visita',
        title: 'Abre tu próxima visita',
        description: 'Desde Mi jornada, consulta qué tienes hoy y cómo llegar.',
        capture: captures.jornada,
        actions: [
          {
            label: 'Ver visita',
            outcome: 'En la visita tienes su dirección y el parte.',
            hotspot: [50, 84, 83, 7],
            pan: 58,
            facts: [['Siguiente visita', 'Limpieza de portal y escaleras'], ['Centro', 'Comunidad Roble']],
          },
          {
            label: 'Cómo llegar',
            outcome: 'Si la visita tiene dirección, puedes abrirla en Google Maps.',
            hotspot: [38.8, 77.6, 62, 7],
            pan: 52,
            facts: [['Dirección', 'Calle de la Muestra, 13']],
          },
        ],
      },
      {
        label: 'Parte',
        title: 'Deja el trabajo listo para revisar',
        description: 'Marca lo hecho, deja notas y guarda el parte cuando acabes.',
        capture: captures.parte,
        actions: [
          {
            label: 'Comprobaciones',
            outcome: 'Marca las tareas hechas. Puedes añadir una comprobación si la necesitas.',
            hotspot: [51, 32.7, 74, 19],
            pan: 10,
            facts: [['Hechas', 'Revisar filtros y comprobar temperatura'], ['Pendiente', 'Anotar observaciones']],
          },
          {
            label: 'Notas del técnico',
            outcome: 'Deja constancia de lo que encontraste y de lo que queda por hacer.',
            hotspot: [50, 57.3, 73, 12],
            pan: 32,
            facts: [['Nota', 'Se revisaron filtros y ajustes del equipo.']],
          },
          {
            label: 'Fotos de la visita',
            outcome: 'Desde la visita puedes hacer una foto o elegir una imagen, indicar el momento y añadir una descripción.',
            pan: 44,
            facts: [['Momento', 'Durante'], ['Descripción', 'Intervención en curso']],
            photo: {
              src: '/sectores/instalacion.avif',
              alt: 'Un técnico trabaja sobre una escalera durante una instalación.',
              width: 1200,
              height: 630,
            },
          },
          {
            label: 'Guardar parte',
            outcome: 'Guardado en la empresa. La oficina puede revisarlo.',
            hotspot: [50, 86, 69, 7],
            pan: 58,
            facts: [['Estado', 'Guardado'], ['Revisión', '1']],
          },
        ],
      },
    ],
  },
]
