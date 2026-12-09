import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Chinese (China), zh-CN: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: '返回',
  cancel: '取消',
  carousel: '轮播',
  characterLimit: plural({ other: (n) => `最多 ${n} 个字符` }),
  characterLimitReached: '已达到字符数上限',
  codeDigits: plural({ other: (n) => `请输入 ${n} 位验证码` }),
  codeSample: '代码示例',
  confirm: '确定',
  copied: '已复制',
  copy: '复制',
  copySelected: '已选中，可复制',
  countOf: (args) => `${args?.count} 项中的 ${args?.part} 项`,
  doneCount: plural({ other: (n) => `${n} 项已完成` }),
  dragHandle: '拖动手柄',
  earlier: '更早',
  enterTime: '输入时间',
  labelSeparator: '：',
  late: plural({ other: (n) => `${n} 项逾期` }),
  loading: '正在加载',
  loadingMore: '正在加载更多',
  moveDown: (args) => `将${args?.name}下移`,
  moveUp: (args) => `将${args?.name}上移`,
  nextSlide: '下一张',
  noResults: '没有结果',
  now: (args) => `现在 ${args?.time}`,
  previousSlide: '上一张',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `拖动以重新排列${args?.name}`,
  reorderInstructions:
    '按住手柄拖动行，或用箭头移动。在手柄上，按空格键拿起行，用方向键移动。',
  reorderMoved: (args) => `${args?.name}：现在是${args?.position}。`,
  reorderMoving: '正在移动',
  reorderPosition: (args) => `第 ${args?.part} 项，共 ${args?.count} 项`,
  reorderStatusKeyboard: (args) =>
    `正在移动${args?.name}：现在是${args?.position}。按空格键放在这里，或按 Esc 取消。`,
  reorderStatusPointer: (args) =>
    `正在移动${args?.name}：现在是${args?.position}。松开即可放在这里。`,
  reorderUseArrows: (args) =>
    `要移动${args?.name}，请使用旁边的上移和下移箭头。`,
  selectDate: '选择日期',
  selectTime: '选择时间',
  showPassword: '显示密码',
  slide: '幻灯片',
  slideLabel: (args) => `第 ${args?.index} 项，共 ${args?.count} 项`,
}

export { messages }
