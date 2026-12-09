import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Russian (Russia), ru-RU: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: 'Назад',
  cancel: 'Отмена',
  carousel: 'карусель',
  characterLimit: plural({
    few: (n) => `Не более ${n} символов`,
    many: (n) => `Не более ${n} символов`,
    one: (n) => `Не более ${n} символа`,
    other: (n) => `Не более ${n} символа`,
  }),
  characterLimitReached: 'Достигнут лимит символов',
  codeDigits: plural({ other: (n) => `Введите ${n}-значный код` }),
  codeSample: 'Пример кода',
  confirm: 'ОК',
  copied: 'Скопировано',
  copy: 'Копировать',
  copySelected: 'Выделено для копирования',
  countOf: (args) => `${args?.part} из ${args?.count}`,
  doneCount: plural({
    few: (n) => `${n} выполнено`,
    many: (n) => `${n} выполнено`,
    one: (n) => `${n} выполнен`,
    other: (n) => `${n} выполнено`,
  }),
  dragHandle: 'Маркер перемещения',
  earlier: 'Ранее',
  enterTime: 'Введите время',
  labelSeparator: ':',
  late: plural({
    few: (n) => `${n} просрочено`,
    many: (n) => `${n} просрочено`,
    one: (n) => `${n} просрочен`,
    other: (n) => `${n} просрочено`,
  }),
  loading: 'Загрузка',
  loadingMore: 'Загрузка ещё',
  moveDown: (args) => `Переместить ${args?.name} вниз`,
  moveUp: (args) => `Переместить ${args?.name} вверх`,
  nextSlide: 'Следующий слайд',
  noResults: 'Нет результатов',
  now: (args) => `Сейчас, ${args?.time}`,
  previousSlide: 'Предыдущий слайд',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `Перетащите, чтобы изменить порядок: ${args?.name}`,
  reorderInstructions:
    'Перетащите строку за маркер или переместите её стрелками. На маркере пробел поднимает строку, а клавиши со стрелками перемещают её.',
  reorderMoved: (args) => `${args?.name}: сейчас ${args?.position}.`,
  reorderMoving: 'перемещается',
  reorderPosition: (args) => `${args?.part} из ${args?.count}`,
  reorderStatusKeyboard: (args) =>
    `Перемещается ${args?.name}: сейчас ${args?.position}. Нажмите пробел, чтобы оставить здесь, или Esc для отмены.`,
  reorderStatusPointer: (args) =>
    `Перемещается ${args?.name}: сейчас ${args?.position}. Отпустите, чтобы оставить здесь.`,
  reorderUseArrows: (args) =>
    `Чтобы переместить ${args?.name}, используйте стрелки вверх и вниз рядом.`,
  selectDate: 'Выберите дату',
  selectTime: 'Выберите время',
  showPassword: 'Показать пароль',
  slide: 'слайд',
  slideLabel: (args) => `${args?.index} из ${args?.count}`,
}

export { messages }
