import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in European Spanish, es-ES: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Atrás',
  cancel: 'Cancelar',
  carousel: 'carrusel',
  characterLimit: plural({
    one: (n) => `Hasta ${n} carácter`,
    other: (n) => `Hasta ${n} caracteres`,
  }),
  characterLimitReached: 'Límite de caracteres alcanzado',
  codeDigits: plural({
    one: (n) => `Introduce el código de ${n} dígito`,
    other: (n) => `Introduce el código de ${n} dígitos`,
  }),
  codeSample: 'Ejemplo de código',
  confirm: 'Aceptar',
  copied: 'Copiado',
  copy: 'Copiar',
  copySelected: 'Seleccionado para copiar',
  countOf: (args) => `${args?.part} de ${args?.count}`,
  doneCount: plural({
    one: (n) => `${n} hecho`,
    other: (n) => `${n} hechos`,
  }),
  dragHandle: 'Controlador de arrastre',
  earlier: 'Antes',
  enterTime: 'Introducir hora',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n} con retraso` }),
  loading: 'Cargando',
  loadingMore: 'Cargando más',
  moveDown: (args) => `Bajar ${args?.name}`,
  moveUp: (args) => `Subir ${args?.name}`,
  nextSlide: 'Diapositiva siguiente',
  noResults: 'No hay resultados',
  now: (args) => `Ahora, ${args?.time}`,
  previousSlide: 'Diapositiva anterior',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Arrastra para reordenar ${args?.name}`,
  reorderInstructions:
    'Arrastra una fila por su asa o muévela con las flechas. En el asa, la barra espaciadora levanta la fila y las teclas de flecha la mueven.',
  reorderMoved: (args) => `${args?.name}: ahora ${args?.position}.`,
  reorderMoving: 'moviéndose',
  reorderPosition: (args) => `${args?.part} de ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Moviendo ${args?.name}: ahora ${args?.position}. Pulsa la barra espaciadora para dejarlo aquí, o Esc para cancelar.`,
  reorderStatusPointer: (args) =>
    `Moviendo ${args?.name}: ahora ${args?.position}. Suelta para dejarlo aquí.`,
  reorderUseArrows: (args) =>
    `Para mover ${args?.name}, usa las flechas de subir y bajar que tiene al lado.`,
  selectDate: 'Seleccionar fecha',
  selectTime: 'Seleccionar hora',
  showPassword: 'Mostrar contraseña',
  slide: 'diapositiva',
  slideLabel: (args) => `${args?.index} de ${args?.count}`,
}

export { messages }
