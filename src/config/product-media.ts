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

export const walkthroughs = [
  {
    id: 'oficina',
    label: 'Oficina',
    title: 'Desde la oficina',
    steps: [
      {
        label: 'Presupuesto',
        title: 'Comprueba que lo han aceptado',
        description: 'La lista distingue las propuestas aceptadas de las que siguen sin respuesta.',
        action: 'Destacar el presupuesto aceptado',
        outcome: 'Aceptado. Ya puedes preparar la visita.',
        capture: captures.presupuesto,
        hotspot: [84.5, 48.2, 14, 8],
      },
      {
        label: 'Agenda',
        title: 'Encuentra la visita sin asignar',
        description: 'Planificación separa las visitas previstas de las que aún necesitan persona o equipo.',
        action: 'Destacar la visita por resolver',
        outcome: 'Aquí ves qué visita te queda por asignar.',
        capture: captures.agenda,
        hotspot: [60, 25.9, 72, 20],
      },
      {
        label: 'Cobro',
        title: 'Anota el cobro cuando llegue',
        description: 'En Facturas puedes revisar el saldo por cobrar y localizar las vencidas.',
        action: 'Destacar Registrar cobro',
        outcome: 'Registra el dinero recibido. Este paso no cobra al cliente.',
        capture: captures.cobros,
        hotspot: [86.7, 37.6, 13, 7],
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
        description: 'Desde Mi jornada ves a qué centro ir y puedes abrir el detalle de la visita.',
        action: 'Destacar Ver visita',
        outcome: 'En la visita tienes su dirección y el parte.',
        capture: captures.jornada,
        hotspot: [50, 84, 83, 7],
      },
      {
        label: 'Parte',
        title: 'Deja anotado lo que has hecho',
        description: 'Marca las comprobaciones y añade tus notas. Guarda el parte cuando acabes.',
        action: 'Destacar Guardar parte',
        outcome: 'Guardado en la empresa. La oficina puede revisarlo.',
        capture: captures.parte,
        hotspot: [50, 86, 69, 7],
      },
    ],
  },
] as const;
