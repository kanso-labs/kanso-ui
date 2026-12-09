import type { LocaleMessages } from '../messages'

import { outOf, plural } from '../messages'

// The library's words in Finnish (Finland), fi-FI: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const FINNISH_OUT_OF = outOf(
  [
    'yhdestä',
    'kahdesta',
    'kolmesta',
    'neljästä',
    'viidestä',
    'kuudesta',
    'seitsemästä',
    'kahdeksasta',
  ],
  (part, of) => `${part} ${of}`,
)

const messages: LocaleMessages = {
  back: 'Takaisin',
  cancel: 'Peruuta',
  carousel: 'karuselli',
  characterLimit: plural({
    one: (n) => `Enintään ${n} merkki`,
    other: (n) => `Enintään ${n} merkkiä`,
  }),
  characterLimitReached: 'Merkkiraja saavutettu',
  codeDigits: plural({ other: (n) => `Anna ${n}-numeroinen koodi` }),
  codeSample: 'Koodiesimerkki',
  confirm: 'OK',
  copied: 'Kopioitu',
  copy: 'Kopioi',
  copySelected: 'Valittu kopioitavaksi',
  countOf: FINNISH_OUT_OF,
  doneCount: plural({
    one: (n) => `${n} valmis`,
    other: (n) => `${n} valmiina`,
  }),
  dragHandle: 'Vetokahva',
  earlier: 'Aiemmin',
  enterTime: 'Anna aika',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n} myöhässä` }),
  loading: 'Ladataan',
  loadingMore: 'Ladataan lisää',
  moveDown: (args) => `Siirrä ${args?.name} alas`,
  moveUp: (args) => `Siirrä ${args?.name} ylös`,
  nextSlide: 'Seuraava dia',
  noResults: 'Ei tuloksia',
  now: (args) => `Nyt, ${args?.time}`,
  previousSlide: 'Edellinen dia',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Muuta järjestystä vetämällä: ${args?.name}`,
  reorderInstructions:
    'Vedä riviä sen kahvasta tai siirrä sitä nuolilla. Kahvassa välilyönti nostaa rivin ja nuolinäppäimet siirtävät sitä.',
  reorderMoved: (args) => `${args?.name}: nyt ${args?.position}.`,
  reorderMoving: 'siirretään',
  reorderPosition: FINNISH_OUT_OF,
  reorderStatusKeyboard: (args) =>
    `Siirretään ${args?.name}: nyt ${args?.position}. Pudota se tähän välilyönnillä tai peru Esc-näppäimellä.`,
  reorderStatusPointer: (args) =>
    `Siirretään ${args?.name}: nyt ${args?.position}. Päästä irti pudottaaksesi sen tähän.`,
  reorderUseArrows: (args) =>
    `Siirrä kohdetta ${args?.name} sen vieressä olevilla ylä- ja alanuolilla.`,
  selectDate: 'Valitse päivämäärä',
  selectTime: 'Valitse aika',
  showPassword: 'Näytä salasana',
  slide: 'dia',
  slideLabel: (args) => `${args?.index}/${args?.count}`,
}

export { messages }
