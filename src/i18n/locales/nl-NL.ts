import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Dutch (Netherlands), nl-NL: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Terug',
  cancel: 'Annuleren',
  carousel: 'carrousel',
  characterLimit: plural({
    one: (n) => `Maximaal ${n} teken`,
    other: (n) => `Maximaal ${n} tekens`,
  }),
  characterLimitReached: 'Tekenlimiet bereikt',
  codeDigits: plural({ other: (n) => `Voer de ${n}-cijferige code in` }),
  codeSample: 'Codevoorbeeld',
  confirm: 'OK',
  copied: 'Gekopieerd',
  copy: 'Kopiëren',
  copySelected: 'Geselecteerd om te kopiëren',
  countOf: (args) => `${args?.part} van ${args?.count}`,
  doneCount: plural({ other: (n) => `${n} klaar` }),
  dragHandle: 'Sleepgreep',
  earlier: 'Eerder',
  enterTime: 'Tijd invoeren',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n} te laat` }),
  loading: 'Laden',
  loadingMore: 'Meer laden',
  moveDown: (args) => `${args?.name} omlaag verplaatsen`,
  moveUp: (args) => `${args?.name} omhoog verplaatsen`,
  nextSlide: 'Volgende dia',
  noResults: 'Geen resultaten',
  now: (args) => `Nu, ${args?.time}`,
  previousSlide: 'Vorige dia',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Sleep om ${args?.name} te verplaatsen`,
  reorderInstructions:
    'Sleep een rij aan de greep, of verplaats hem met de pijlen. Op de greep pakt de spatiebalk een rij op en verplaatsen de pijltoetsen hem.',
  reorderMoved: (args) => `${args?.name}: nu ${args?.position}.`,
  reorderMoving: 'wordt verplaatst',
  reorderPosition: (args) => `${args?.part} van ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `${args?.name} wordt verplaatst: nu ${args?.position}. Druk op de spatiebalk om hem hier neer te zetten, of op Esc om te annuleren.`,
  reorderStatusPointer: (args) =>
    `${args?.name} wordt verplaatst: nu ${args?.position}. Laat los om hem hier neer te zetten.`,
  reorderUseArrows: (args) =>
    `Gebruik de pijlen omhoog en omlaag ernaast om ${args?.name} te verplaatsen.`,
  selectDate: 'Datum selecteren',
  selectTime: 'Tijd selecteren',
  showPassword: 'Wachtwoord tonen',
  slide: 'dia',
  slideLabel: (args) => `${args?.index} van ${args?.count}`,
}

export { messages }
