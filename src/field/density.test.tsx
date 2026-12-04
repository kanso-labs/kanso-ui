import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import TextField from '../components/text-field'
import Toolbar from '../components/toolbar'

// A compact field draws its description for assistive technology alone, so
// a sighted reader never sees it, and a development build says so once. The
// warning is once per page, so this file keeps to itself: a field rendered
// with a description anywhere before it in the same module graph would have
// used the one warning up.

afterEach(() => {
  vi.restoreAllMocks()
})

function warnings(warn: { mock: { calls: unknown[][] } }) {
  return warn.mock.calls.filter(([message]) =>
    String(message).includes('fieldDensity="comfortable"'),
  )
}

describe('a description on a compact field', () => {
  it('says nothing of a field drawn comfortable, or of one with none', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    render(
      <>
        <TextField description="Supporting line" label="Label" />
        <Toolbar aria-label="Toolbar" fieldDensity="comfortable">
          <TextField description="Supporting line" label="Label" />
        </Toolbar>
        <Toolbar aria-label="Toolbar">
          <TextField label="Label" />
        </Toolbar>
      </>,
    )

    expect(warnings(warn)).toHaveLength(0)
  })

  it('warns once, in development, that only a screen reader is told it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    render(
      <Toolbar aria-label="Toolbar">
        <TextField description="Supporting line" label="Label" />
        <TextField description="Supporting line" label="Label" />
      </Toolbar>,
    )

    expect(warnings(warn)).toHaveLength(1)
  })
})
