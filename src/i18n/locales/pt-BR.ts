import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Brazilian Portuguese, pt-BR: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Voltar',
  cancel: 'Cancelar',
  carousel: 'carrossel',
  characterLimit: plural({
    one: (n) => `Até ${n} caractere`,
    other: (n) => `Até ${n} caracteres`,
  }),
  characterLimitReached: 'Limite de caracteres atingido',
  codeDigits: plural({
    one: (n) => `Digite o código de ${n} dígito`,
    other: (n) => `Digite o código de ${n} dígitos`,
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
  dragHandle: 'Alça de arrastar',
  earlier: 'Antes',
  enterTime: 'Digite o horário',
  labelSeparator: ':',
  late: plural({
    one: (n) => `${n} atrasado`,
    other: (n) => `${n} atrasados`,
  }),
  loading: 'Carregando',
  loadingMore: 'Carregando mais',
  moveDown: (args) => `Mover ${args?.name} para baixo`,
  moveUp: (args) => `Mover ${args?.name} para cima`,
  nextSlide: 'Próximo slide',
  noResults: 'Nenhum resultado',
  now: (args) => `Agora, ${args?.time}`,
  previousSlide: 'Slide anterior',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Arraste para reordenar ${args?.name}`,
  reorderInstructions:
    'Arraste uma linha pela alça ou mova-a com as setas. Na alça, a barra de espaço levanta a linha e as teclas de seta a movem.',
  reorderMoved: (args) => `${args?.name}: agora ${args?.position}.`,
  reorderMoving: 'movendo',
  reorderPosition: (args) => `${args?.part} de ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Movendo ${args?.name}: agora ${args?.position}. Pressione a barra de espaço para deixá-lo aqui, ou Esc para cancelar.`,
  reorderStatusPointer: (args) =>
    `Movendo ${args?.name}: agora ${args?.position}. Solte para deixá-lo aqui.`,
  reorderUseArrows: (args) =>
    `Para mover ${args?.name}, use as setas para cima e para baixo ao lado.`,
  selectDate: 'Selecione a data',
  selectTime: 'Selecione o horário',
  showPassword: 'Mostrar senha',
  slide: 'slide',
  slideLabel: (args) => `${args?.index} de ${args?.count}`,
}

export { messages }
