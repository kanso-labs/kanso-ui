import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Chinese (Taiwan), zh-TW: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: '返回',
  cancel: '取消',
  carousel: '輪播',
  characterLimit: plural({ other: (n) => `最多 ${n} 個字元` }),
  characterLimitReached: '已達到字元數上限',
  codeDigits: plural({ other: (n) => `請輸入 ${n} 位驗證碼` }),
  codeSample: '程式碼範例',
  confirm: '確定',
  copied: '已複製',
  copy: '複製',
  copySelected: '已選取，可複製',
  countOf: (args) => `${args?.count} 項中的 ${args?.part} 項`,
  doneCount: plural({ other: (n) => `${n} 項已完成` }),
  dragHandle: '拖曳控點',
  earlier: '更早',
  enterTime: '輸入時間',
  labelSeparator: '：',
  late: plural({ other: (n) => `${n} 項逾期` }),
  loading: '正在載入',
  loadingMore: '正在載入更多',
  moveDown: (args) => `將${args?.name}下移`,
  moveUp: (args) => `將${args?.name}上移`,
  nextSlide: '下一張',
  noResults: '沒有結果',
  now: (args) => `現在 ${args?.time}`,
  previousSlide: '上一張',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `拖曳以重新排列${args?.name}`,
  reorderInstructions:
    '按住把手拖曳列，或用箭頭移動。在把手上，按空白鍵拿起列，用方向鍵移動。',
  reorderMoved: (args) => `${args?.name}：現在是${args?.position}。`,
  reorderMoving: '正在移動',
  reorderPosition: (args) => `第 ${args?.part} 項，共 ${args?.count} 項`,
  reorderStatusKeyboard: (args) =>
    `正在移動${args?.name}：現在是${args?.position}。按空白鍵放在這裡，或按 Esc 取消。`,
  reorderStatusPointer: (args) =>
    `正在移動${args?.name}：現在是${args?.position}。放開即可放在這裡。`,
  reorderUseArrows: (args) =>
    `要移動${args?.name}，請使用旁邊的上移和下移箭頭。`,
  selectDate: '選取日期',
  selectTime: '選取時間',
  showPassword: '顯示密碼',
  slide: '投影片',
  slideLabel: (args) => `第 ${args?.index} 項，共 ${args?.count} 項`,
}

export { messages }
