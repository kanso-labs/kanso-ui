import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Hungarian (Hungary), hu-HU: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Vissza',
  cancel: 'Mégse',
  carousel: 'körhinta',
  characterLimit: plural({ other: (n) => `Legfeljebb ${n} karakter` }),
  characterLimitReached: 'Elérte a karakterkorlátot',
  codeDigits: plural({ other: (n) => `Adja meg a ${n} jegyű kódot` }),
  codeSample: 'Kódminta',
  confirm: 'OK',
  copied: 'Másolva',
  copy: 'Másolás',
  copySelected: 'Kijelölve másoláshoz',
  countOf: (args) => `${args?.count} közül ${args?.part}`,
  doneCount: plural({ other: (n) => `${n} kész` }),
  dragHandle: 'Húzófogantyú',
  earlier: 'Korábban',
  enterTime: 'Időpont megadása',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n} késésben` }),
  loading: 'Betöltés',
  loadingMore: 'Továbbiak betöltése',
  moveDown: (args) => `${args?.name} mozgatása lefelé`,
  moveUp: (args) => `${args?.name} mozgatása felfelé`,
  nextSlide: 'Következő dia',
  noResults: 'Nincs találat',
  now: (args) => `Most, ${args?.time}`,
  previousSlide: 'Előző dia',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Húzza az átrendezéshez: ${args?.name}`,
  reorderInstructions:
    'Húzzon egy sort a fogantyújánál, vagy mozgassa a nyilakkal. A fogantyún a szóköz felemeli a sort, a nyílbillentyűk pedig mozgatják.',
  reorderMoved: (args) => `${args?.name}: most ${args?.position}.`,
  reorderMoving: 'mozgatás alatt',
  reorderPosition: (args) => `${args?.count} közül ${args?.part}`,
  reorderStatusKeyboard: (args) =>
    `${args?.name} mozgatása: most ${args?.position}. Nyomja meg a szóközt, hogy ide kerüljön, vagy az Esc billentyűt a megszakításhoz.`,
  reorderStatusPointer: (args) =>
    `${args?.name} mozgatása: most ${args?.position}. Engedje el, hogy ide kerüljön.`,
  reorderUseArrows: (args) =>
    `${args?.name} áthelyezéséhez használja a mellette lévő fel és le nyilat.`,
  selectDate: 'Dátum kiválasztása',
  selectTime: 'Időpont kiválasztása',
  showPassword: 'Jelszó megjelenítése',
  slide: 'dia',
  slideLabel: (args) => `${args?.index}/${args?.count}`,
}

export { messages }
