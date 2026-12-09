import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Romanian (Romania), ro-RO: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Înapoi',
  cancel: 'Anulați',
  carousel: 'carusel',
  characterLimit: plural({
    few: (n) => `Maximum ${n} caractere`,
    one: (n) => `Maximum ${n} caracter`,
    other: (n) => `Maximum ${n} de caractere`,
  }),
  characterLimitReached: 'Limita de caractere a fost atinsă',
  codeDigits: plural({
    few: (n) => `Introduceți codul de ${n} cifre`,
    one: (n) => `Introduceți codul de ${n} cifră`,
    other: (n) => `Introduceți codul de ${n} de cifre`,
  }),
  codeSample: 'Exemplu de cod',
  confirm: 'OK',
  copied: 'Copiat',
  copy: 'Copiați',
  copySelected: 'Selectat pentru copiere',
  countOf: (args) => `${args?.part} din ${args?.count}`,
  doneCount: plural({
    few: (n) => `${n} finalizate`,
    one: (n) => `${n} finalizat`,
    other: (n) => `${n} finalizate`,
  }),
  dragHandle: 'Mâner de glisare',
  earlier: 'Mai devreme',
  enterTime: 'Introduceți ora',
  labelSeparator: ':',
  late: plural({
    few: (n) => `${n} întârziate`,
    one: (n) => `${n} întârziat`,
    other: (n) => `${n} întârziate`,
  }),
  loading: 'Se încarcă',
  loadingMore: 'Se încarcă mai multe',
  moveDown: (args) => `Mutați ${args?.name} în jos`,
  moveUp: (args) => `Mutați ${args?.name} în sus`,
  nextSlide: 'Diapozitivul următor',
  noResults: 'Niciun rezultat',
  now: (args) => `Acum, ${args?.time}`,
  previousSlide: 'Diapozitivul anterior',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Trageți pentru a reordona ${args?.name}`,
  reorderInstructions:
    'Trageți un rând de mâner sau mutați-l cu săgețile. Pe mâner, tasta Spațiu ridică rândul, iar tastele săgeți îl mută.',
  reorderMoved: (args) => `${args?.name}: acum ${args?.position}.`,
  reorderMoving: 'se mută',
  reorderPosition: (args) => `${args?.part} din ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Se mută ${args?.name}: acum ${args?.position}. Apăsați Spațiu pentru a-l plasa aici sau Esc pentru a anula.`,
  reorderStatusPointer: (args) =>
    `Se mută ${args?.name}: acum ${args?.position}. Eliberați pentru a-l plasa aici.`,
  reorderUseArrows: (args) =>
    `Pentru a muta ${args?.name}, folosiți săgețile sus și jos de lângă el.`,
  selectDate: 'Selectați data',
  selectTime: 'Selectați ora',
  showPassword: 'Afișează parola',
  slide: 'diapozitiv',
  slideLabel: (args) => `${args?.index} din ${args?.count}`,
}

export { messages }
