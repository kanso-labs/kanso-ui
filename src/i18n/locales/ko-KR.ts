import type { LocaleMessages } from '../messages'

import { plural } from '../messages'

// The library's words in Korean (South Korea), ko-KR: a chunk of its own, which
// `loadMessages` in ../catalog.ts imports when a page first renders in it.

const messages: LocaleMessages = {
  back: '뒤로',
  cancel: '취소',
  carousel: '캐러셀',
  characterLimit: plural({ other: (n) => `최대 ${n}자` }),
  characterLimitReached: '글자 수 제한에 도달했습니다',
  codeDigits: plural({ other: (n) => `${n}자리 코드를 입력하세요` }),
  codeSample: '코드 샘플',
  confirm: '확인',
  copied: '복사됨',
  copy: '복사',
  copySelected: '복사할 수 있게 선택됨',
  countOf: (args) => `${args?.count}개 중 ${args?.part}개`,
  doneCount: plural({ other: (n) => `${n}개 완료` }),
  dragHandle: '드래그 핸들',
  earlier: '이전',
  enterTime: '시간 입력',
  labelSeparator: ':',
  late: plural({ other: (n) => `${n}개 지연` }),
  loading: '로드 중',
  loadingMore: '더 로드하는 중',
  moveDown: (args) => `${args?.name} 아래로 이동`,
  moveUp: (args) => `${args?.name} 위로 이동`,
  nextSlide: '다음 슬라이드',
  noResults: '결과 없음',
  now: (args) => `지금, ${args?.time}`,
  previousSlide: '이전 슬라이드',
  reasonSeparator: ' · ',
  reorderHandle: (args) => `${args?.name} 순서를 바꾸려면 드래그`,
  reorderInstructions:
    '행의 핸들을 드래그하거나 화살표로 이동하세요. 핸들에서 스페이스 키로 행을 들고 화살표 키로 이동합니다.',
  reorderMoved: (args) => `${args?.name}: 현재 ${args?.position}.`,
  reorderMoving: '이동 중',
  reorderPosition: (args) => `${args?.count}개 중 ${args?.part}번째`,
  reorderStatusKeyboard: (args) =>
    `${args?.name} 이동 중: 현재 ${args?.position}. 스페이스 키를 눌러 여기에 두거나 Esc 키로 취소하세요.`,
  reorderStatusPointer: (args) =>
    `${args?.name} 이동 중: 현재 ${args?.position}. 놓으면 여기에 둡니다.`,
  reorderUseArrows: (args) =>
    `옆에 있는 위아래 화살표로 ${args?.name} 항목을 이동하세요.`,
  selectDate: '날짜 선택',
  selectTime: '시간 선택',
  showPassword: '비밀번호 표시',
  slide: '슬라이드',
  slideLabel: (args) => `${args?.index}/${args?.count}`,
}

export { messages }
