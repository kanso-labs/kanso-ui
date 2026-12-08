import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in European Portuguese, pt-PT: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Voltar',
  cancel: 'Cancelar',
  carousel: 'carrossel',
  characterLimit: plural({
    one: (n) => `Até ${n} carácter`,
    other: (n) => `Até ${n} caracteres`,
  }),
  characterLimitReached: 'Limite de caracteres atingido',
  codeDigits: plural({
    one: (n) => `Introduza o código de ${n} dígito`,
    other: (n) => `Introduza o código de ${n} dígitos`,
  }),
  codeSample: 'Exemplo de código',
  confirm: 'OK',
  copied: 'Copiado',
  copy: 'Copiar',
  copySelected: 'Selecionado para copiar',
  countOf: (args) => `${args?.part} de ${args?.count}`,
  doneCount: plural({
    one: (n) => `${n} concluído`,
    other: (n) => `${n} concluídos`,
  }),
  dragHandle: 'Pega para arrastar',
  earlier: 'Antes',
  enterTime: 'Introduzir a hora',
  labelSeparator: ':',
  late: plural({
    one: (n) => `${n} atrasado`,
    other: (n) => `${n} atrasados`,
  }),
  loading: 'A carregar',
  loadingMore: 'A carregar mais',
  moveDown: (args) => `Mover ${args?.name} para baixo`,
  moveUp: (args) => `Mover ${args?.name} para cima`,
  nextSlide: 'Diapositivo seguinte',
  noResults: 'Nenhum resultado',
  now: (args) => `Agora, ${args?.time}`,
  previousSlide: 'Diapositivo anterior',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Arraste para reordenar ${args?.name}`,
  reorderInstructions:
    'Arraste uma linha pela pega ou mova-a com as setas. Na pega, a barra de espaços levanta a linha e as teclas de seta movem-na.',
  reorderMoved: (args) => `${args?.name}: agora ${args?.position}.`,
  reorderMoving: 'a mover',
  reorderPosition: (args) => `${args?.part} de ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `A mover ${args?.name}: agora ${args?.position}. Prima a barra de espaços para o deixar aqui, ou Esc para cancelar.`,
  reorderStatusPointer: (args) =>
    `A mover ${args?.name}: agora ${args?.position}. Largue para o deixar aqui.`,
  reorderUseArrows: (args) =>
    `Para mover ${args?.name}, utilize as setas para cima e para baixo ao lado.`,
  selectDate: 'Selecionar a data',
  selectTime: 'Selecionar a hora',
  showPassword: 'Mostrar palavra-passe',
  slide: 'diapositivo',
  slideLabel: (args) => `${args?.index} de ${args?.count}`,
}

export { messages }
