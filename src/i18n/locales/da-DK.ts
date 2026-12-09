import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Danish (Denmark), da-DK: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Tilbage',
  cancel: 'Annuller',
  carousel: 'karrusel',
  characterLimit: plural({ other: (n) => `Op til ${n} tegn` }),
  characterLimitReached: 'Grænsen for tegn er nået',
  codeDigits: plural({ other: (n) => `Indtast den ${n}-cifrede kode` }),
  codeSample: 'Kodeeksempel',
  confirm: 'OK',
  copied: 'Kopieret',
  copy: 'Kopiér',
  copySelected: 'Markeret til kopiering',
  countOf: (args) => `${args?.part} af ${args?.count}`,
  doneCount: plural({ other: (n) => `${n} udført` }),
  dragHandle: 'Trækhåndtag',
  earlier: 'Tidligere',
  enterTime: 'Angiv tidspunkt',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n} forsinket` }),
  loading: 'Indlæser',
  loadingMore: 'Indlæser flere',
  moveDown: (args) => `Flyt ${args?.name} ned`,
  moveUp: (args) => `Flyt ${args?.name} op`,
  nextSlide: 'Næste dias',
  noResults: 'Ingen resultater',
  now: (args) => `Nu, ${args?.time}`,
  previousSlide: 'Forrige dias',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Træk for at flytte ${args?.name}`,
  reorderInstructions:
    'Træk en række i dens håndtag, eller flyt den med pilene. På håndtaget løfter mellemrum rækken, og piletasterne flytter den.',
  reorderMoved: (args) => `${args?.name}: nu ${args?.position}.`,
  reorderMoving: 'flyttes',
  reorderPosition: (args) => `${args?.part} af ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Flytter ${args?.name}: nu ${args?.position}. Tryk på mellemrum for at lægge den her, eller Esc for at annullere.`,
  reorderStatusPointer: (args) =>
    `Flytter ${args?.name}: nu ${args?.position}. Slip for at lægge den her.`,
  reorderUseArrows: (args) =>
    `Brug pilene op og ned ved siden af ${args?.name} for at flytte den.`,
  selectDate: 'Vælg dato',
  selectTime: 'Vælg tidspunkt',
  showPassword: 'Vis adgangskode',
  slide: 'dias',
  slideLabel: (args) => `${args?.index} af ${args?.count}`,
}

export { messages }
