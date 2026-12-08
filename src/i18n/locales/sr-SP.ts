import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Serbian (SP), sr-SP: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Nazad',
  cancel: 'Otkaži',
  carousel: 'vrteška',
  characterLimit: plural({
    few: (n) => `Najviše ${n} znaka`,
    one: (n) => `Najviše ${n} znak`,
    other: (n) => `Najviše ${n} znakova`,
  }),
  characterLimitReached: 'Dostignuto je ograničenje znakova',
  codeDigits: plural({ other: (n) => `Unesite ${n}-cifreni kod` }),
  codeSample: 'Primer koda',
  confirm: 'U redu',
  copied: 'Kopirano',
  copy: 'Kopiraj',
  copySelected: 'Izabrano za kopiranje',
  countOf: (args) => `${args?.part} od ${args?.count}`,
  doneCount: plural({
    few: (n) => `${n} gotova`,
    one: (n) => `${n} gotov`,
    other: (n) => `${n} gotovih`,
  }),
  dragHandle: 'Ručica za prevlačenje',
  earlier: 'Ranije',
  enterTime: 'Unesite vreme',
  labelSeparator: ':',
  late: plural({
    few: (n) => `${n} kasne`,
    one: (n) => `${n} kasni`,
    other: (n) => `${n} kasni`,
  }),
  loading: 'Učitavanje',
  loadingMore: 'Učitavanje još',
  moveDown: (args) => `Pomeri ${args?.name} dole`,
  moveUp: (args) => `Pomeri ${args?.name} gore`,
  nextSlide: 'Sledeći slajd',
  noResults: 'Nema rezultata',
  now: (args) => `Sada, ${args?.time}`,
  previousSlide: 'Prethodni slajd',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Prevucite da promenite redosled: ${args?.name}`,
  reorderInstructions:
    'Prevucite red za ručicu ili ga pomerite strelicama. Na ručici razmaknica podiže red, a tasteri sa strelicama ga pomeraju.',
  reorderMoved: (args) => `${args?.name}: sada ${args?.position}.`,
  reorderMoving: 'premešta se',
  reorderPosition: (args) => `${args?.part} od ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Premešta se ${args?.name}: sada ${args?.position}. Pritisnite razmaknicu da ga ostavite ovde ili Esc da otkažete.`,
  reorderStatusPointer: (args) =>
    `Premešta se ${args?.name}: sada ${args?.position}. Otpustite da ga ostavite ovde.`,
  reorderUseArrows: (args) =>
    `Da biste pomerili ${args?.name}, koristite strelice gore i dole pored.`,
  selectDate: 'Izaberite datum',
  selectTime: 'Izaberite vreme',
  showPassword: 'Prikaži lozinku',
  slide: 'slajd',
  slideLabel: (args) => `${args?.index} od ${args?.count}`,
}

export { messages }
