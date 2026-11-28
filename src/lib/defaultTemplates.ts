import type { Template, TemplatePart } from './types.ts'

const songs = (
  heading: string,
  categoryKey: string,
  songCount: number,
  options: { leader?: boolean; after?: string[] } = {},
): TemplatePart => ({
  heading,
  categoryKey,
  songCount,
  showLeader: options.leader ?? false,
  fixedLines: options.after ?? [],
})

const text = (heading: string, lines: string[] = [], leader = false): TemplatePart => ({
  heading,
  categoryKey: null,
  songCount: 0,
  showLeader: leader,
  fixedLines: lines,
})

/** Plantillas iniciales; cada iglesia puede modificarlas. */
export const DEFAULT_TEMPLATES: Template[] = [
  {
    name: 'Matutino',
    title: 'SERVICIO MATUTINO',
    parts: [
      songs('Oración de Ofrecimiento', 'ofrecimiento', 1),
      songs('MOMENTOS DE GRATITUD', 'gratitud', 1, { leader: true }),
      text('TESTIMONIOS DE GRATITUD'),
      songs('Gratitud Al Padre Celestial', 'gratitud_padre', 3),
      songs('GRATITUD AL HIJO DE DIOS', 'gratitud_hijo', 3, {
        leader: true,
        after: ['Oración de Gratitud'],
      }),
      text('LECCION BIBLICA', ['Estudio de la lección semanal'], true),
      songs('INVITACION A LA ALABANZA', 'invitacion', 1, { leader: true }),
      songs('Al Soberano Dios', 'alabanza_padre', 3),
      songs('AL SEÑOR JESUCRISTO', 'alabanza_hijo', 3, {
        leader: true,
        after: ['Oración de Exaltación', 'Entrega de Diezmos y Ofrendas'],
      }),
      text('Exposición de la Palabra de Dios', ['Predicación'], false),
      text('Canto alusivo', [], true),
      text('CLAUSURA', ['Resumen de los Niños', 'Avisos y bienvenidas', 'Oración final']),
    ],
  },
  {
    name: 'Vespertino',
    title: 'SERVICIO VESPERTINO',
    parts: [
      songs('Oración de reinicio', 'oracion', 1),
      songs('MOMENTOS DE TESTIMONIO', 'testimonio', 2, { leader: true }),
      songs('TESTIMONIOS DE LA CONGREGACION', 'testimonio', 1),
      text('REUNION POR SECTORES'),
      songs('INVITACION A LA ALABANZA', 'invitacion', 1, { leader: true }),
      songs('ALABANZA AL PADRE CELESTIAL', 'alabanza_padre', 3),
      songs('ALABANZA AL HIJO DE DIOS', 'alabanza_hijo', 3, {
        leader: true,
        after: ['Oración de Exaltación', 'Entrega de Diezmos y Ofrendas'],
      }),
      text('CLAUSURA', [
        'Bienvenidas visitantes',
        'Noticias de la Obra',
        'Oración final',
        'Bendición Pastoral',
      ]),
    ],
  },
]
