import type { LocaleMessages } from '../messages'

import { outOf, plural } from '../messages'

// The library's words in Estonian (Estonia), et-EE: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const ESTONIAN_OUT_OF = outOf(
  [
    'ühest',
    'kahest',
    'kolmest',
    'neljast',
    'viiest',
    'kuuest',
    'seitsmest',
    'kaheksast',
  ],
  (part, of) => `${part} ${of}`,
)

const messages: LocaleMessages = {
  back: 'Tagasi',
  cancel: 'Tühista',
  carousel: 'karussell',
  characterLimit: plural({
    one: (n) => `Kuni ${n} märk`,
    other: (n) => `Kuni ${n} märki`,
  }),
  characterLimitReached: 'Märkide piirang on täis',
  codeDigits: plural({ other: (n) => `Sisesta ${n}-kohaline kood` }),
  codeSample: 'Koodinäide',
  confirm: 'OK',
  copied: 'Kopeeritud',
  copy: 'Kopeeri',
  copySelected: 'Kopeerimiseks valitud',
  countOf: ESTONIAN_OUT_OF,
  doneCount: plural({ other: (n) => `${n} tehtud` }),
  dragHandle: 'Lohistamispide',
  earlier: 'Varem',
  enterTime: 'Sisesta kellaaeg',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n} hilinenud` }),
  loading: 'Laadimine',
  loadingMore: 'Laaditakse veel',
  moveDown: (args) => `Liiguta ${args?.name} alla`,
  moveUp: (args) => `Liiguta ${args?.name} üles`,
  nextSlide: 'Järgmine slaid',
  noResults: 'Tulemusi pole',
  now: (args) => `Praegu, ${args?.time}`,
  previousSlide: 'Eelmine slaid',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Lohista, et muuta järjestust: ${args?.name}`,
  reorderInstructions:
    'Lohista rida selle pidemest või liiguta seda nooltega. Pidemel tõstab tühikuklahv rea üles ja nooleklahvid liigutavad seda.',
  reorderMoved: (args) => `${args?.name}: nüüd ${args?.position}.`,
  reorderMoving: 'liigub',
  reorderPosition: ESTONIAN_OUT_OF,
  reorderStatusKeyboard: (args) =>
    `Liigub ${args?.name}: nüüd ${args?.position}. Vajuta tühikut, et see siia panna, või Esc, et loobuda.`,
  reorderStatusPointer: (args) =>
    `Liigub ${args?.name}: nüüd ${args?.position}. Lase lahti, et see siia panna.`,
  reorderUseArrows: (args) =>
    `${args?.name} liigutamiseks kasuta selle kõrval olevaid üles- ja allanoolt.`,
  selectDate: 'Vali kuupäev',
  selectTime: 'Vali kellaaeg',
  showPassword: 'Kuva parool',
  slide: 'slaid',
  slideLabel: (args) => `${args?.index}/${args?.count}`,
}

export { messages }
