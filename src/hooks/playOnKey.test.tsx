import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { playOnKey } from './playOnKey'

describe('playOnKey', () => {
  it('plays on Enter and Space on a button', () => {
    const play = vi.fn<() => void>()
    const view = render(
      <button onKeyDown={playOnKey(play, undefined)} type="button">
        Label
      </button>,
    )
    const button = view.getByRole('button')
    fireEvent.keyDown(button, { key: 'Enter' })
    fireEvent.keyDown(button, { key: ' ' })
    expect(play).toHaveBeenCalledTimes(2)
  })

  it('plays on Enter alone on a link, which Space does not follow', () => {
    const play = vi.fn<() => void>()
    const view = render(
      <a href="#first" onKeyDown={playOnKey(play, undefined)}>
        Label
      </a>,
    )
    const link = view.getByRole('link')
    fireEvent.keyDown(link, { key: ' ' })
    expect(play).not.toHaveBeenCalled()
    fireEvent.keyDown(link, { key: 'Enter' })
    expect(play).toHaveBeenCalledTimes(1)
  })
})
