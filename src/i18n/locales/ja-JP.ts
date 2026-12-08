import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Japanese (Japan), ja-JP: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: '戻る',
  cancel: 'キャンセル',
  carousel: 'カルーセル',
  characterLimit: plural({ other: (n) => `最大 ${n} 文字` }),
  characterLimitReached: '文字数の上限に達しました',
  codeDigits: plural({ other: (n) => `${n} 桁のコードを入力してください` }),
  codeSample: 'コードサンプル',
  confirm: 'OK',
  copied: 'コピーしました',
  copy: 'コピー',
  copySelected: 'コピー用に選択しました',
  countOf: (args) => `${args?.count}件中${args?.part}件`,
  doneCount: plural({ other: (n) => `${n}件完了` }),
  dragHandle: 'ドラッグハンドル',
  earlier: 'これより前',
  enterTime: '時刻を入力',
  labelSeparator: '：',
  late: plural({ other: (n) => `${n}件遅れ` }),
  loading: '読み込み中',
  loadingMore: 'さらに読み込み中',
  moveDown: (args) => `${args?.name}を下に移動`,
  moveUp: (args) => `${args?.name}を上に移動`,
  nextSlide: '次のスライド',
  noResults: '結果がありません',
  now: (args) => `現在 ${args?.time}`,
  previousSlide: '前のスライド',
  reasonSeparator: '・',
  reorderHandle: (args) => `ドラッグして${args?.name}を並べ替え`,
  reorderInstructions:
    '行はハンドルでドラッグするか、矢印で移動します。ハンドル上では、スペースキーで行を持ち上げ、矢印キーで移動します。',
  reorderMoved: (args) => `${args?.name}：現在 ${args?.position}。`,
  reorderMoving: '移動中',
  reorderPosition: (args) => `${args?.count}件中${args?.part}番目`,
  reorderStatusKeyboard: (args) =>
    `${args?.name}を移動中：現在 ${args?.position}。スペースキーでここに置くか、Escでキャンセルします。`,
  reorderStatusPointer: (args) =>
    `${args?.name}を移動中：現在 ${args?.position}。指を離すとここに置きます。`,
  reorderUseArrows: (args) =>
    `${args?.name}を移動するには、横にある上下の矢印を使います。`,
  selectDate: '日付を選択',
  selectTime: '時刻を選択',
  showPassword: 'パスワードを表示',
  slide: 'スライド',
  slideLabel: (args) => `${args?.index}/${args?.count}`,
}

export { messages }
