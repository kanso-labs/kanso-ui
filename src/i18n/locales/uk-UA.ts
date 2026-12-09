import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Ukrainian (Ukraine), uk-UA: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Назад',
  cancel: 'Скасувати',
  carousel: 'карусель',
  characterLimit: plural({
    few: (n) => `Не більше ${n} символів`,
    many: (n) => `Не більше ${n} символів`,
    one: (n) => `Не більше ${n} символу`,
    other: (n) => `Не більше ${n} символу`,
  }),
  characterLimitReached: 'Досягнуто ліміту символів',
  codeDigits: plural({ other: (n) => `Введіть ${n}-значний код` }),
  codeSample: 'Приклад коду',
  confirm: 'Гаразд',
  copied: 'Скопійовано',
  copy: 'Копіювати',
  copySelected: 'Виділено для копіювання',
  countOf: (args) => `${args?.part} з ${args?.count}`,
  doneCount: plural({
    few: (n) => `${n} виконані`,
    many: (n) => `${n} виконаних`,
    one: (n) => `${n} виконаний`,
    other: (n) => `${n} виконаних`,
  }),
  dragHandle: 'Маркер перетягування',
  earlier: 'Раніше',
  enterTime: 'Введіть час',
  labelSeparator: ':',
  late: plural({
    few: (n) => `${n} прострочені`,
    many: (n) => `${n} прострочених`,
    one: (n) => `${n} прострочений`,
    other: (n) => `${n} прострочених`,
  }),
  loading: 'Завантаження',
  loadingMore: 'Завантаження ще',
  moveDown: (args) => `Перемістити ${args?.name} вниз`,
  moveUp: (args) => `Перемістити ${args?.name} вгору`,
  nextSlide: 'Наступний слайд',
  noResults: 'Немає результатів',
  now: (args) => `Зараз, ${args?.time}`,
  previousSlide: 'Попередній слайд',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Перетягніть, щоб змінити порядок: ${args?.name}`,
  reorderInstructions:
    'Перетягніть рядок за маркер або перемістіть його стрілками. На маркері пробіл піднімає рядок, а клавіші зі стрілками переміщують його.',
  reorderMoved: (args) => `${args?.name}: зараз ${args?.position}.`,
  reorderMoving: 'переміщується',
  reorderPosition: (args) => `${args?.part} з ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Переміщується ${args?.name}: зараз ${args?.position}. Натисніть пробіл, щоб залишити тут, або Esc, щоб скасувати.`,
  reorderStatusPointer: (args) =>
    `Переміщується ${args?.name}: зараз ${args?.position}. Відпустіть, щоб залишити тут.`,
  reorderUseArrows: (args) =>
    `Щоб перемістити ${args?.name}, використовуйте стрілки вгору й униз поруч.`,
  selectDate: 'Виберіть дату',
  selectTime: 'Виберіть час',
  showPassword: 'Показати пароль',
  slide: 'слайд',
  slideLabel: (args) => `${args?.index} з ${args?.count}`,
}

export { messages }
