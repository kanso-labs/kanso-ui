import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Croatian (Croatia), hr-HR: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Natrag',
  cancel: 'Odustani',
  carousel: 'vrtuljak',
  characterLimit: plural({
    few: (n) => `Najviše ${n} znaka`,
    one: (n) => `Najviše ${n} znak`,
    other: (n) => `Najviše ${n} znakova`,
  }),
  characterLimitReached: 'Dosegnuto je ograničenje znakova',
  codeDigits: plural({
    few: (n) => `Unesite kôd od ${n} znamenke`,
    one: (n) => `Unesite kôd od ${n} znamenke`,
    other: (n) => `Unesite kôd od ${n} znamenki`,
  }),
  codeSample: 'Primjer koda',
  confirm: 'U redu',
  copied: 'Kopirano',
  copy: 'Kopiraj',
  copySelected: 'Odabrano za kopiranje',
  countOf: (args) => `${args?.part} od ${args?.count}`,
  doneCount: plural({
    few: (n) => `${n} gotova`,
    one: (n) => `${n} gotov`,
    other: (n) => `${n} gotovih`,
  }),
  dragHandle: 'Ručica za povlačenje',
  earlier: 'Ranije',
  enterTime: 'Unesite vrijeme',
  labelSeparator: ':',
  late: plural({
    few: (n) => `${n} kasne`,
    one: (n) => `${n} kasni`,
    other: (n) => `${n} kasni`,
  }),
  loading: 'Učitavanje',
  loadingMore: 'Učitava se još',
  moveDown: (args) => `Pomakni ${args?.name} dolje`,
  moveUp: (args) => `Pomakni ${args?.name} gore`,
  nextSlide: 'Sljedeći slajd',
  noResults: 'Nema rezultata',
  now: (args) => `Sada, ${args?.time}`,
  previousSlide: 'Prethodni slajd',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Povucite za promjenu redoslijeda: ${args?.name}`,
  reorderInstructions:
    'Povucite redak za ručicu ili ga pomaknite strelicama. Na ručici razmaknica podiže redak, a tipke sa strelicama ga pomiču.',
  reorderMoved: (args) => `${args?.name}: sada ${args?.position}.`,
  reorderMoving: 'premješta se',
  reorderPosition: (args) => `${args?.part} od ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Premješta se ${args?.name}: sada ${args?.position}. Pritisnite razmaknicu da ga ostavite ovdje ili Esc za odustajanje.`,
  reorderStatusPointer: (args) =>
    `Premješta se ${args?.name}: sada ${args?.position}. Otpustite da ga ostavite ovdje.`,
  reorderUseArrows: (args) =>
    `Za premještanje stavke ${args?.name} upotrijebite strelice gore i dolje pokraj nje.`,
  selectDate: 'Odaberite datum',
  selectTime: 'Odaberite vrijeme',
  showPassword: 'Prikaži lozinku',
  slide: 'slajd',
  slideLabel: (args) => `${args?.index} od ${args?.count}`,
}

export { messages }
