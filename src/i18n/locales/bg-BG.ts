import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Bulgarian (Bulgaria), bg-BG: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Назад',
  cancel: 'Отказ',
  carousel: 'въртележка',
  characterLimit: plural({
    one: (n) => `До ${n} знак`,
    other: (n) => `До ${n} знака`,
  }),
  characterLimitReached: 'Достигнат е лимитът на знаците',
  codeDigits: plural({
    one: (n) => `Въведете кода от ${n} цифра`,
    other: (n) => `Въведете кода от ${n} цифри`,
  }),
  codeSample: 'Примерен код',
  confirm: 'OK',
  copied: 'Копирано',
  copy: 'Копиране',
  copySelected: 'Избрано за копиране',
  countOf: (args) => `${args?.part} от ${args?.count}`,
  doneCount: plural({
    one: (n) => `${n} завършен`,
    other: (n) => `${n} завършени`,
  }),
  dragHandle: 'Манипулатор за плъзгане',
  earlier: 'По-рано',
  enterTime: 'Въведете час',
  labelSeparator: ':',
  late: plural({
    one: (n) => `${n} закъснял`,
    other: (n) => `${n} закъснели`,
  }),
  loading: 'Зареждане',
  loadingMore: 'Зареждане на още',
  moveDown: (args) => `Преместване на ${args?.name} надолу`,
  moveUp: (args) => `Преместване на ${args?.name} нагоре`,
  nextSlide: 'Следващ слайд',
  noResults: 'Няма резултати',
  now: (args) => `Сега, ${args?.time}`,
  previousSlide: 'Предишен слайд',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Плъзнете, за да преместите ${args?.name}`,
  reorderInstructions:
    'Плъзнете ред за манипулатора му или го преместете със стрелките. На манипулатора интервалът вдига реда, а клавишите със стрелки го местят.',
  reorderMoved: (args) => `${args?.name}: сега ${args?.position}.`,
  reorderMoving: 'премества се',
  reorderPosition: (args) => `${args?.part} от ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Преместване на ${args?.name}: сега ${args?.position}. Натиснете интервал, за да го оставите тук, или Esc за отказ.`,
  reorderStatusPointer: (args) =>
    `Преместване на ${args?.name}: сега ${args?.position}. Пуснете, за да го оставите тук.`,
  reorderUseArrows: (args) =>
    `За да преместите ${args?.name}, използвайте стрелките нагоре и надолу до него.`,
  selectDate: 'Изберете дата',
  selectTime: 'Изберете час',
  showPassword: 'Показване на паролата',
  slide: 'слайд',
  slideLabel: (args) => `${args?.index} от ${args?.count}`,
}

export { messages }
