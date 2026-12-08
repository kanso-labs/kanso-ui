import { describe, expect, it } from 'vitest'

import { listSeparatorOf } from './list-separator'

describe('the list separator', () => {
  it("takes the locale's own joiner", () => {
    expect(listSeparatorOf('en-US')).toBe(', ')
    expect(listSeparatorOf('ja-JP')).toBe('、')
  })

  // Thai's narrow list joins with a bare space, which is no pause: a name
  // joined with it runs its parts together.
  it('falls back to ", " where the joiner is white space alone', () => {
    const literal = new Intl.ListFormat('th-TH', {
      style: 'narrow',
      type: 'conjunction',
    })
      .formatToParts(['0', '1', '2'])
      .find((part) => part.type === 'literal')?.value
    expect(literal?.trim()).toBe('')
    expect(listSeparatorOf('th-TH')).toBe(', ')
  })
})
