import * as stylex from '@stylexjs/stylex'
import {
  act,
  configure,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { page } from 'vitest/browser'

import type { SnackbarOptions } from '.'

import Snackbar from '.'
import { I18nProvider } from '../../i18n/provider'
import { reducedMotionOf } from '../../styles/stylesheet.testing'
import { colors } from '../../tokens/design.tokens.stylex'
import Button from '../button'
import Dialog from '../dialog'
import Sheet from '../sheet'

// StyleX hashes an atomic class from the property and value, so the same
// declaration written here produces the same class the component produces.
// Asserting on class membership pins which role each part reaches for without
// depending on the browser having applied a rule these tests are the first
// thing to use — see chip/index.test.tsx for the flake behind this.
const probeStyles = stylex.create({
  action: { color: colors.accentOnInk },
  container: { backgroundColor: colors.ink },
  glyph: { color: colors.onInk },
  message: { color: colors.onInk },
})

function classesOf(props: { className?: string | undefined }) {
  const classes = (props.className ?? '').split(' ').filter(Boolean)
  // An empty list would make every `every` below vacuously true, so it is a
  // broken assertion rather than a passing one.
  if (classes.length === 0) {
    throw new Error('expected the probe style to generate at least one class')
  }
  return classes
}

const CLASSES = {
  action: classesOf(stylex.props(probeStyles.action)),
  container: classesOf(stylex.props(probeStyles.container)),
  glyph: classesOf(stylex.props(probeStyles.glyph)),
  message: classesOf(stylex.props(probeStyles.message)),
}

function hasClasses(element: Element, classes: string[]) {
  return classes.every((name) => element.classList.contains(name))
}

/**
 * Whether the strip holding `content` is fading out: it lets presses through
 * only then, which reads the state without timing the animation.
 */
function isFading(content: Element) {
  const strip = content.closest('[role="alertdialog"]')
  if (strip === null) {
    throw new Error('expected the content to sit in a strip')
  }
  return getComputedStyle(strip).pointerEvents === 'none'
}

// The status region repeats a message's words a frame after its strip
// appears, so a query for the words would find both. Every query here that
// names a message means the strip's copy; the region is read by its role.
// Each test file runs in a frame of its own, so this reaches no other file.
configure({ defaultIgnore: 'script, style, [role="status"]' })

/** Puts React Aria's modality on the keyboard, as a Tab press would. */
function keyboardModality() {
  fireEvent.keyDown(document.body, { key: 'Tab' })
  fireEvent.keyUp(document.body, { key: 'Tab' })
}

/** The polite region that announces each message. */
function statusIn(view: ReturnType<typeof render>) {
  return view.getByRole('status')
}

const UNDO = { label: 'Undo', onPress: () => {} }

/**
 * Plays out every animation on the page, a closing strip's fade among them,
 * and lets the strip that was waiting on it leave. A strip leaves when its
 * fade has finished, which is the animation's doing rather than a timer's, so
 * fake timers alone never get it there.
 */
async function fadeOut() {
  await act(async () => {
    for (const animation of document.getAnimations()) {
      animation.finish()
    }
    await Promise.resolve()
  })
}

// A word longer than a phone-width strip holds, which a file name or a German
// compound easily is.
const LONG_WORD = 'Supporting'.repeat(6)

const LONG_MESSAGE =
  'Supporting text long enough to run onto a second line of the strip'

/** A fresh queue and a mounted region, since the queue outlives React. */
function setup(props: Partial<Parameters<typeof Snackbar>[0]> = {}) {
  const queue = new Snackbar.Queue()
  const view = render(<Snackbar queue={queue} {...props} />)
  return { queue, view }
}

/** A strip on screen, with the key that closes it. */
function shownWith(options: SnackbarOptions = {}) {
  const onClose = vi.fn<() => void>()
  const { queue, view } = setup()
  let key = ''
  act(() => {
    key = queue.add('First item', { ...options, onClose })
  })
  const strip = view.getByRole('alertdialog')
  return { key, onClose, queue, strip, view }
}

/** The element carrying the alertdialog role: the snackbar's container. */
function snackbarIn(view: ReturnType<typeof render>) {
  return view.getByRole('alertdialog')
}

/** A button holding focus, and a region beside it. */
function withBefore() {
  const queue = new Snackbar.Queue()
  const view = render(
    <>
      <Button>Before</Button>
      <Snackbar queue={queue} />
    </>,
  )
  const before = view.getByRole('button', { name: 'Before' })
  act(() => {
    before.focus()
  })
  return { before, queue, view }
}

// The runner's own viewport, restored after any test that changes it.
const DEFAULT_VIEWPORT = {
  height: window.innerHeight,
  width: window.innerWidth,
}

/** The footer an overlay's action sits in. */
function footerOf(action: Element) {
  const footer = action.parentElement
  if (footer === null) {
    throw new Error('expected the action to sit in a footer')
  }
  return footer
}

/** A snackbar with an action and a close button, its rise played out. */
async function shown(locale = 'en-US') {
  const queue = new Snackbar.Queue()
  const view = render(
    <I18nProvider locale={locale}>
      <Snackbar queue={queue} />
    </I18nProvider>,
  )
  act(() => {
    queue.add('First item', { action: UNDO, showCloseButton: true })
  })
  // Both controls, by count rather than by Close's name, which is the
  // locale's.
  await waitFor(() => {
    expect(view.getAllByRole('button')).toHaveLength(2)
  })
  const strip = snackbarIn(view)
  for (const animation of strip.getAnimations()) {
    animation.finish()
  }
  return { strip, view }
}

/** A failure shown and settled, with the glyph it leads with. */
async function shownAsFailure(options: SnackbarOptions = {}) {
  const { queue, view } = setup()
  act(() => {
    queue.add('First item', { tone: 'failure', ...options })
  })
  await waitFor(() => {
    expect(view.getByText('First item')).not.toBeNull()
  })
  const strip = snackbarIn(view)
  for (const animation of strip.getAnimations()) {
    animation.finish()
  }
  const glyph = strip.querySelector('svg')
  if (glyph === null) {
    throw new Error('expected a failure to lead with a glyph')
  }
  return { glyph, strip, view }
}

/** A snackbar at a phone's width, its rise played out, and its parts. */
async function shownAt360(message: string, options: SnackbarOptions) {
  await page.viewport(360, 640)
  const { queue, view } = setup()
  act(() => {
    queue.add(message, options)
  })
  await waitFor(() => {
    expect(view.getByRole('alertdialog')).not.toBeNull()
  })
  const strip = snackbarIn(view)
  for (const animation of strip.getAnimations()) {
    animation.finish()
  }
  const content = view.getByText(message).parentElement
  if (content === null) {
    throw new Error('expected the message to sit inside a content element')
  }
  return { content, strip, view }
}

/**
 * What a tap at the centre of `element` lands on: `'itself'` where it lands
 * on the element or inside it, and otherwise the text of whatever it lands
 * on, or `'nothing'` off the page — so a failure says what took the tap.
 */
function tapAtTheCentreOf(element: Element) {
  const { height, left, top, width } = element.getBoundingClientRect()
  const hit = document.elementFromPoint(left + width / 2, top + height / 2)
  if (hit === null) {
    return 'nothing'
  }
  return element.contains(hit) ? 'itself' : hit.textContent || hit.tagName
}

/**
 * A toast with an action raised over an open overlay with a Confirm action
 * in its footer, read once both have arrived. The overlay is `Dialog` or
 * `Sheet`, of the role given.
 */
async function toastOver(
  overlay: 'alertdialog' | 'dialog' | 'sheet',
  { finishEntries = true }: { finishEntries?: boolean } = {},
) {
  const queue = new Snackbar.Queue()
  const footer = (
    <>
      <Button>Confirm</Button>
    </>
  )
  const view = render(
    <>
      {overlay === 'sheet' ? (
        <Sheet.Content aria-label="Label" isOpen>
          <Sheet.Body>Supporting line</Sheet.Body>
          <Sheet.Footer>{footer}</Sheet.Footer>
        </Sheet.Content>
      ) : (
        <Dialog.Content aria-label="Label" isOpen role={overlay}>
          <Dialog.Body>Supporting line</Dialog.Body>
          <Dialog.Footer>{footer}</Dialog.Footer>
        </Dialog.Content>
      )}
      <Snackbar queue={queue} />
    </>,
  )
  act(() => {
    queue.add('First item', { action: UNDO })
  })
  await waitFor(() => {
    expect(view.getByText('First item')).not.toBeNull()
  })
  // The overlay arrives from below and the toast rises into place, so both
  // are drawn short of where they rest until their entries have run.
  if (finishEntries) {
    for (const animation of document.getAnimations()) {
      animation.finish()
    }
  }
  const toast = view.getByText('First item').closest('[role="alertdialog"]')
  const region = view.getByText('First item').closest('[role="region"]')
  if (toast === null || region === null) {
    throw new Error('expected the message to sit in a toast in its region')
  }
  return {
    confirm: view.getByText('Confirm').closest('button') ?? toast,
    queue,
    region,
    toast,
    view,
  }
}

describe('snackbar', () => {
  describe('the queue', () => {
    it('renders nothing until something is added', () => {
      const { view } = setup()
      expect(view.queryByRole('region')).toBeNull()
      expect(document.querySelectorAll('[role="alertdialog"]')).toHaveLength(0)
    })

    it('shows a message that was added', async () => {
      const { queue, view } = setup()
      act(() => {
        queue.add('First item')
      })
      await waitFor(() => {
        expect(view.getByText('First item')).not.toBeNull()
      })
    })

    // The page shows one at a time, and a newer message takes the screen.
    it('shows one message at a time, newest first', async () => {
      const { queue, view } = setup()
      act(() => {
        queue.add('First item')
        queue.add('Second item')
      })
      await waitFor(() => {
        expect(view.getByText('Second item')).not.toBeNull()
      })
      expect(view.queryByText('First item')).toBeNull()
    })

    // Replaced rather than queued: the message a newer one took the place of
    // used to come back once that closed, an Undo long after its moment.
    it('does not bring back the message it replaced once the newer one closes', async () => {
      const { queue, view } = setup()
      let second = ''
      act(() => {
        queue.add('First item')
        second = queue.add('Second item')
      })
      await waitFor(() => {
        expect(view.getByText('Second item')).not.toBeNull()
      })

      // Closed by the key add returned rather than through the React Aria
      // queue underneath, which the component documents as not its API.
      act(() => {
        queue.close(second)
      })

      await waitFor(() => {
        expect(view.queryByText('Second item')).toBeNull()
      })
      expect(view.queryByText('First item')).toBeNull()
    })

    it('closes the message it replaces, running its onClose once', async () => {
      const onClose = vi.fn<() => void>()
      const { queue, view } = setup()
      act(() => {
        queue.add('First item', { onClose })
      })
      await waitFor(() => {
        expect(view.getByText('First item')).not.toBeNull()
      })

      act(() => {
        queue.add('Second item')
      })

      expect(onClose).toHaveBeenCalledTimes(1)
      await waitFor(() => {
        expect(view.getByText('Second item')).not.toBeNull()
      })
    })

    it('closes a message by the key add returned', async () => {
      const { queue, view } = setup()
      let key = ''
      act(() => {
        key = queue.add('First item')
      })
      await waitFor(() => {
        expect(view.getByText('First item')).not.toBeNull()
      })
      act(() => {
        queue.close(key)
      })
      await waitFor(() => {
        expect(view.queryByText('First item')).toBeNull()
      })
    })

    // React Aria's own clear empties its list without running a single
    // onClose, so a call site committing a change unless Undo was pressed
    // never heard of a message cleared this way.
    it('clears the message on screen, running its onClose', async () => {
      const onClose = vi.fn<() => void>()
      const { queue, view } = setup()
      act(() => {
        queue.add('First item', { onClose })
      })
      await waitFor(() => {
        expect(view.getByText('First item')).not.toBeNull()
      })
      act(() => {
        queue.clear()
      })
      await waitFor(() => {
        expect(view.queryByText('First item')).toBeNull()
      })
      expect(onClose).toHaveBeenCalledTimes(1)
    })

    // Three messages added in quick succession are one message on screen for
    // one lifetime, not three drained one after another.
    it('leaves nothing behind three messages added at once', async () => {
      vi.useFakeTimers()
      try {
        const { queue, view } = setup()
        act(() => {
          queue.add('First item')
          queue.add('Second item')
          queue.add('Third item')
        })
        expect(view.getByText('Third item')).not.toBeNull()

        act(() => {
          vi.advanceTimersByTime(6000)
        })
        await fadeOut()

        expect(document.querySelectorAll('[role="alertdialog"]')).toHaveLength(
          0,
        )
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('timing', () => {
    // A message alone is shown for six seconds, Kanso's least; one carrying
    // an action stays until it is taken or closed — see the durations in the
    // component. It then fades, and is gone once the fade has run.
    it('leaves on its own after six seconds', async () => {
      vi.useFakeTimers()
      try {
        const { queue, view } = setup()
        act(() => {
          queue.add('First item')
        })
        expect(view.getByText('First item')).not.toBeNull()

        act(() => {
          vi.advanceTimersByTime(5900)
        })
        expect(isFading(view.getByText('First item'))).toBe(false)

        act(() => {
          vi.advanceTimersByTime(200)
        })
        expect(isFading(view.getByText('First item'))).toBe(true)

        await fadeOut()
        expect(view.queryByText('First item')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    it('stays until closed when there is an action to take', async () => {
      vi.useFakeTimers()
      try {
        const { queue, view } = setup()
        let key = ''
        act(() => {
          key = queue.add('First item', { action: UNDO })
        })

        // A minute is far past any duration a timer would have been given.
        act(() => {
          vi.advanceTimersByTime(60_000)
        })
        expect(isFading(view.getByText('First item'))).toBe(false)

        act(() => {
          queue.close(key)
        })
        await fadeOut()
        expect(view.queryByText('First item')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    it.each<[string, SnackbarOptions]>([
      ['alone', {}],
      ['with an action', { action: UNDO }],
    ])('takes a timeout of its own, %s', async (_, options) => {
      vi.useFakeTimers()
      try {
        const { queue, view } = setup()
        act(() => {
          queue.add('First item', { ...options, timeout: 10_000 })
        })

        act(() => {
          vi.advanceTimersByTime(5000)
        })
        expect(isFading(view.getByText('First item'))).toBe(false)

        act(() => {
          vi.advanceTimersByTime(5100)
        })
        await fadeOut()
        expect(view.queryByText('First item')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    // Kanso's least is six seconds alone and ten with an action, and a call
    // site asking for less is given that rather than a message nobody can
    // read or act on, with a warning in development.
    it.each<[string, SnackbarOptions, number]>([
      ['alone', {}, 6000],
      ['with an action', { action: UNDO }, 10_000],
    ])(
      'holds a shorter timeout to its least, %s',
      async (_, options, least) => {
        vi.useFakeTimers()
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        try {
          const { queue, view } = setup()
          act(() => {
            queue.add('First item', { ...options, timeout: 1000 })
          })
          expect(warn).toHaveBeenCalledWith(
            expect.stringContaining(`lengthened to ${least}ms`),
          )

          act(() => {
            vi.advanceTimersByTime(least - 100)
          })
          expect(isFading(view.getByText('First item'))).toBe(false)

          act(() => {
            vi.advanceTimersByTime(200)
          })
          await fadeOut()
          expect(view.queryByText('First item')).toBeNull()
        } finally {
          warn.mockRestore()
          vi.useRealTimers()
        }
      },
    )

    // React Aria runs no timer for a value below zero, as for zero itself, so
    // there is no timer to hold and the message stays.
    it('leaves a timeout below zero untimed', () => {
      vi.useFakeTimers()
      try {
        const { queue, view } = setup()
        act(() => {
          queue.add('First item', { showCloseButton: true, timeout: -1 })
        })

        act(() => {
          vi.advanceTimersByTime(60_000)
        })
        expect(isFading(view.getByText('First item'))).toBe(false)
      } finally {
        vi.useRealTimers()
      }
    })

    it('keeps a timeout of seven seconds as it is', async () => {
      vi.useFakeTimers()
      try {
        const { queue, view } = setup()
        act(() => {
          queue.add('First item', { timeout: 7000 })
        })

        act(() => {
          vi.advanceTimersByTime(6900)
        })
        expect(isFading(view.getByText('First item'))).toBe(false)

        act(() => {
          vi.advanceTimersByTime(200)
        })
        await fadeOut()
        expect(view.queryByText('First item')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    it('keeps a message with a timeout of 0 until it is closed', async () => {
      vi.useFakeTimers()
      try {
        const { queue, view } = setup()
        let key = ''
        act(() => {
          key = queue.add('First item', { timeout: 0 })
        })

        act(() => {
          vi.advanceTimersByTime(60_000)
        })
        expect(isFading(view.getByText('First item'))).toBe(false)

        act(() => {
          queue.close(key)
        })
        await fadeOut()
        expect(view.queryByText('First item')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    // A message that stays until it is closed holds nothing up: the next one
    // takes its place at once, closing it, and then leaves on its own timer.
    it('lets the next message replace one that stays until closed', async () => {
      vi.useFakeTimers()
      try {
        const onClose = vi.fn<() => void>()
        const { queue, view } = setup()
        act(() => {
          queue.add('First item', { action: UNDO, onClose })
        })
        act(() => {
          vi.advanceTimersByTime(60_000)
          queue.add('Second item')
        })
        expect(onClose).toHaveBeenCalledOnce()
        expect(view.getByText('Second item')).not.toBeNull()

        act(() => {
          vi.advanceTimersByTime(6000)
        })
        await fadeOut()
        expect(view.queryByRole('alertdialog')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    // Kanso's page: Escape closes the strip while focus is inside it.
    it('closes on Escape while focus is inside it', async () => {
      const onClose = vi.fn<() => void>()
      const { queue, view } = setup()
      act(() => {
        queue.add('First item', { action: UNDO, onClose })
      })
      const undo = await view.findByRole('button', { name: 'Undo' })
      act(() => {
        undo.focus()
      })
      fireEvent.keyDown(undo, { key: 'Escape' })

      expect(onClose).toHaveBeenCalledOnce()
      await waitFor(() => {
        expect(view.queryByRole('alertdialog')).toBeNull()
      })
    })

    it('calls onClose however the message went away', async () => {
      const onClose = vi.fn<() => void>()
      const { queue, view } = setup()
      let key = ''
      act(() => {
        key = queue.add('First item', { onClose })
      })
      await waitFor(() => {
        expect(view.getByText('First item')).not.toBeNull()
      })
      act(() => {
        queue.close(key)
      })
      await waitFor(() => {
        expect(onClose).toHaveBeenCalledTimes(1)
      })
    })
  })

  // React Aria drops a toast the moment it closes, so the queue keeps a
  // closed strip on screen for as long as its fade runs — see
  // `FadingToastQueue` in the component.
  describe('leaving', () => {
    it('fades out before it leaves', async () => {
      vi.useFakeTimers()
      try {
        const { key, queue, strip, view } = shownWith()
        const arriving = getComputedStyle(strip).animationName

        act(() => {
          queue.close(key)
        })
        expect(view.getByRole('alertdialog')).toBe(strip)
        const style = getComputedStyle(strip)
        expect(style.animationName).not.toBe(arriving)
        expect(style.animationName).not.toBe('none')
        // `duration-short2`, as the strip's other short motion is.
        expect(style.animationDuration).toBe('0.15s')
        expect(style.animationFillMode).toBe('forwards')
        expect(style.pointerEvents).toBe('none')

        await fadeOut()
        expect(view.queryByRole('alertdialog')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    // The strip leaves when its fade has run, however long that takes: a
    // main thread busy elsewhere, or a theme lengthening `duration-short2`,
    // stretches the fade, and a timer set as it started came due partway
    // through it and cut the rest.
    it('stays for the whole of its fade, however long it runs', async () => {
      vi.useFakeTimers()
      try {
        const { key, queue, strip, view } = shownWith()
        act(() => {
          queue.close(key)
        })
        const fade = strip.getAnimations()
        expect(fade).not.toHaveLength(0)
        for (const animation of fade) {
          animation.pause()
        }

        act(() => {
          vi.advanceTimersByTime(1000)
        })
        expect(view.queryByRole('alertdialog')).toBe(strip)

        await fadeOut()
        expect(view.queryByRole('alertdialog')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    // With no animation to wait for — a browser that runs none, or a
    // stylesheet that sets none — the strip leaves at once rather than never.
    it('leaves at once where no fade runs', () => {
      const { key, queue, strip, view } = shownWith()
      vi.spyOn(strip, 'getAnimations').mockReturnValue([])

      act(() => {
        queue.close(key)
      })
      expect(view.queryByRole('alertdialog')).toBeNull()
    })

    // A fade cancelled rather than finished ends too, so nothing waits on
    // one that will never finish.
    it('leaves when its fade is cancelled', async () => {
      const { key, queue, strip, view } = shownWith()
      act(() => {
        queue.close(key)
      })
      expect(view.queryByRole('alertdialog')).toBe(strip)

      await act(async () => {
        for (const animation of strip.getAnimations()) {
          animation.cancel()
        }
        await Promise.resolve()
      })
      await waitFor(() => {
        expect(view.queryByRole('alertdialog')).toBeNull()
      })
    })

    // A fade moves nothing, so it stays for a reader who asked for less
    // motion, as Kanso's page has the strip fade in for them.
    it('still fades out for a reader who asked for less motion', () => {
      vi.useFakeTimers()
      try {
        const { key, queue, strip } = shownWith()
        act(() => {
          queue.close(key)
        })

        const { reduced, resting } = reducedMotionOf(
          strip,
          'animation-duration',
        )
        expect(resting).toBeDefined()
        expect(resting).not.toBe('0s')
        expect(reduced).toBeUndefined()
      } finally {
        vi.useRealTimers()
      }
    })

    // Its close button is React Aria's, which closes the toast on the queue
    // underneath rather than through `close`.
    it('fades out from its close button', async () => {
      vi.useFakeTimers()
      try {
        const { strip, view } = shownWith({ showCloseButton: true })

        fireEvent.click(view.getByRole('button', { name: 'Close' }))
        expect(isFading(strip)).toBe(true)

        await fadeOut()
        expect(view.queryByRole('alertdialog')).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    // A call site committing a change unless Undo was pressed hears of the
    // close when it happens, not once the strip has finished drawing it.
    it('runs onClose as it starts to fade, and once', async () => {
      vi.useFakeTimers()
      try {
        const { key, onClose, queue } = shownWith()

        act(() => {
          queue.close(key)
        })
        expect(onClose).toHaveBeenCalledTimes(1)

        act(() => {
          queue.close(key)
          queue.clear()
        })
        await fadeOut()
        expect(onClose).toHaveBeenCalledTimes(1)
      } finally {
        vi.useRealTimers()
      }
    })

    it('runs its action once, however often it is pressed', () => {
      vi.useFakeTimers()
      try {
        const onPress = vi.fn<() => void>()
        const { view } = shownWith({ action: { label: 'Undo', onPress } })
        const undo = view.getByRole('button', { name: 'Undo' })

        fireEvent.click(undo)
        fireEvent.click(undo)
        expect(onPress).toHaveBeenCalledTimes(1)
      } finally {
        vi.useRealTimers()
      }
    })

    // The page shows one at a time, so a newer message takes the place of
    // one fading out at once, rather than waiting behind it.
    it('gives way at once to a newer message', () => {
      vi.useFakeTimers()
      try {
        const { key, onClose, queue, view } = shownWith()
        act(() => {
          queue.close(key)
        })

        act(() => {
          queue.add('Second item')
        })
        expect(view.queryByText('First item')).toBeNull()
        expect(view.getByText('Second item')).not.toBeNull()
        expect(onClose).toHaveBeenCalledTimes(1)

        // The older one leaves as soon as it is off the page, and does not
        // come back.
        expect(view.queryByText('First item')).toBeNull()
        expect(isFading(view.getByText('Second item'))).toBe(false)
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('the action', () => {
    it('draws no action unless one was given', async () => {
      const { queue, view } = setup()
      act(() => {
        queue.add('First item')
      })
      await waitFor(() => {
        expect(view.getByText('First item')).not.toBeNull()
      })
      expect(view.queryByRole('button')).toBeNull()
    })

    it('runs the action and closes the message', async () => {
      const onPress = vi.fn<() => void>()
      const { queue, view } = setup()
      act(() => {
        queue.add('First item', { action: { label: 'Undo', onPress } })
      })
      await waitFor(() => {
        expect(view.getByRole('button', { name: 'Undo' })).not.toBeNull()
      })

      fireEvent.click(view.getByRole('button', { name: 'Undo' }))

      await waitFor(() => {
        expect(onPress).toHaveBeenCalledTimes(1)
      })
      await waitFor(() => {
        expect(view.queryByText('First item')).toBeNull()
      })
    })

    it('closes from its close button', async () => {
      const { queue, view } = setup()
      act(() => {
        queue.add('First item', { showCloseButton: true })
      })
      await waitFor(() => {
        expect(view.getByRole('button', { name: 'Close' })).not.toBeNull()
      })

      fireEvent.click(view.getByRole('button', { name: 'Close' }))

      await waitFor(() => {
        expect(view.queryByText('First item')).toBeNull()
      })
    })

    // On the overlays around it `isDismissable` is whether a press outside
    // closes them, so the option here is named for what it draws, and the
    // other spelling is taken neither by the type nor at run time.
    it('draws the close button for showCloseButton alone', async () => {
      const { queue, view } = setup()
      // @ts-expect-error -- the option is `showCloseButton`
      const options: SnackbarOptions = { isDismissable: true }
      act(() => {
        queue.add('First item', options)
      })
      await waitFor(() => {
        expect(view.getByText('First item')).not.toBeNull()
      })
      expect(view.queryByRole('button', { name: 'Close' })).toBeNull()
    })

    // Left unnamed, the button takes React Aria's own name in the reader's
    // locale, as localised-names.test.tsx pins; a call site that wants other
    // words names it here.
    it('lets the close button be named by the call site', async () => {
      const { queue, view } = setup({ closeLabel: 'Fermer' })
      act(() => {
        queue.add('First item', { showCloseButton: true })
      })

      await waitFor(() => {
        expect(view.getByRole('button', { name: 'Fermer' })).not.toBeNull()
      })
      expect(view.queryByRole('button', { name: 'Close' })).toBeNull()
    })
  })

  describe('while it is being read', () => {
    // React Aria pauses the timer while the region is hovered or focused, so
    // a message never leaves while someone is reading or acting on it.
    it('pauses its timer while hovered', () => {
      vi.useFakeTimers()
      try {
        const { queue, view } = setup()
        act(() => {
          queue.add('First item')
        })
        act(() => {
          vi.advanceTimersByTime(5000)
        })
        const region = view.getByRole('region')
        fireEvent.pointerOver(snackbarIn(view), { pointerType: 'mouse' })

        act(() => {
          vi.advanceTimersByTime(10_000)
        })
        expect(isFading(view.getByText('First item'))).toBe(false)

        fireEvent.pointerOut(snackbarIn(view), {
          pointerType: 'mouse',
          relatedTarget: document.body,
        })
        expect(region.isConnected).toBe(true)
        act(() => {
          vi.advanceTimersByTime(1100)
        })
        expect(isFading(view.getByText('First item'))).toBe(true)
      } finally {
        vi.useRealTimers()
      }
    })

    it('pauses its timer while focus is inside it', () => {
      vi.useFakeTimers()
      try {
        const queue = new Snackbar.Queue()
        const view = render(
          <>
            <Button>Before</Button>
            <Snackbar queue={queue} />
          </>,
        )
        act(() => {
          queue.add('First item')
        })
        act(() => {
          vi.advanceTimersByTime(5000)
        })
        act(() => {
          snackbarIn(view).focus()
        })

        act(() => {
          vi.advanceTimersByTime(10_000)
        })
        expect(isFading(view.getByText('First item'))).toBe(false)

        act(() => {
          view.getByRole('button', { name: 'Before' }).focus()
        })
        act(() => {
          vi.advanceTimersByTime(1100)
        })
        expect(isFading(view.getByText('First item'))).toBe(true)
      } finally {
        vi.useRealTimers()
      }
    })
  })

  describe('focus', () => {
    it('never moves focus when a message is added', async () => {
      const { before, queue, view } = withBefore()
      act(() => {
        queue.add('First item', { action: UNDO, showCloseButton: true })
      })
      await waitFor(() => {
        expect(statusIn(view).textContent).toBe('First item')
      })
      expect(document.activeElement).toBe(before)
    })

    it('goes back to where it was once Escape closes the strip', async () => {
      const { before, queue, view } = withBefore()
      act(() => {
        queue.add('First item', { action: UNDO })
      })
      const undo = await view.findByRole('button', { name: 'Undo' })
      keyboardModality()
      act(() => {
        undo.focus()
      })
      fireEvent.keyDown(undo, { key: 'Escape' })

      await waitFor(() => {
        expect(view.queryByRole('alertdialog')).toBeNull()
      })
      expect(document.activeElement).toBe(before)
    })

    it('goes back to where it was once Undo is taken', async () => {
      const onPress = vi.fn<() => void>()
      const { before, queue, view } = withBefore()
      act(() => {
        queue.add('First item', { action: { label: 'Undo', onPress } })
      })
      const undo = await view.findByRole('button', { name: 'Undo' })
      keyboardModality()
      act(() => {
        undo.focus()
      })
      fireEvent.keyDown(undo, { key: 'Enter' })
      fireEvent.keyUp(undo, { key: 'Enter' })

      expect(onPress).toHaveBeenCalledOnce()
      await waitFor(() => {
        expect(view.queryByRole('alertdialog')).toBeNull()
      })
      expect(document.activeElement).toBe(before)
    })

    it('lands on the newer strip, not the page, when one replaces a focused strip', async () => {
      const { queue, view } = withBefore()
      act(() => {
        queue.add('First item', { action: UNDO })
      })
      const undo = await view.findByRole('button', { name: 'Undo' })
      keyboardModality()
      act(() => {
        undo.focus()
      })

      act(() => {
        queue.add('Second item', { action: UNDO })
      })
      await waitFor(() => {
        expect(document.activeElement).toBe(snackbarIn(view))
      })
      expect(snackbarIn(view)).toHaveAccessibleName('Second item')
      expect(document.activeElement).not.toBe(document.body)
    })
  })

  describe('semantics', () => {
    // React Aria makes the region a landmark and the strip an alert dialog,
    // which a keyboard can move into. The words are announced by the polite
    // status region beside it — see the header of the component.
    it('puts the message in a landmark region', async () => {
      const { queue, view } = setup()
      act(() => {
        queue.add('First item')
      })
      await waitFor(() => {
        expect(view.getByRole('region')).not.toBeNull()
      })
      expect(snackbarIn(view)).not.toBeNull()
    })

    it('puts a polite status region on the page before any message', () => {
      const { view } = setup()
      const status = statusIn(view)
      expect(status.getAttribute('aria-live')).toBe('polite')
      expect(status.getAttribute('aria-atomic')).toBe('true')
      expect(status.textContent).toBe('')
      expect(view.queryByRole('region')).toBeNull()
    })

    it('writes the message into it a frame after the strip appears', async () => {
      const { queue, view } = setup()
      const status = statusIn(view)
      act(() => {
        queue.add('First item')
      })
      expect(snackbarIn(view)).not.toBeNull()
      expect(status.textContent).toBe('')

      await waitFor(() => {
        expect(status.textContent).toBe('First item')
      })
      expect(statusIn(view)).toBe(status)
    })

    it('keeps the message there while the strip fades, and empties once it has gone', async () => {
      const { queue, view } = setup()
      let key = ''
      act(() => {
        key = queue.add('First item')
      })
      const status = statusIn(view)
      await waitFor(() => {
        expect(status.textContent).toBe('First item')
      })

      act(() => {
        queue.close(key)
      })
      expect(isFading(view.getByText('First item'))).toBe(true)
      expect(status.textContent).toBe('First item')

      await waitFor(() => {
        expect(view.queryByRole('alertdialog')).toBeNull()
      })
      expect(status.textContent).toBe('')
    })

    it('replaces the words with the next message, a frame after its strip', async () => {
      const { queue, view } = setup()
      act(() => {
        queue.add('First item')
      })
      const status = statusIn(view)
      await waitFor(() => {
        expect(status.textContent).toBe('First item')
      })

      act(() => {
        queue.add('First item')
      })
      expect(status.textContent).toBe('')
      await waitFor(() => {
        expect(status.textContent).toBe('First item')
      })
    })

    // React Aria's own content is an assertive alert, which interrupts a
    // screen reader for a routine confirmation.
    it('leaves nothing on the page with the alert role', async () => {
      const { queue, view } = setup()
      act(() => {
        queue.add('First item', { action: UNDO, showCloseButton: true })
      })
      await waitFor(() => {
        expect(statusIn(view).textContent).toBe('First item')
      })
      expect(document.querySelectorAll('[role="alert"]')).toHaveLength(0)
      expect(view.queryByRole('alert')).toBeNull()
      expect(snackbarIn(view)).toHaveAccessibleName('First item')
    })

    // A modal hides everything outside it but what React Aria marks to stay
    // visible, and a hidden live region announces nothing.
    it('keeps the status region visible and speaking while a modal is open', async () => {
      const queue = new Snackbar.Queue()
      render(
        <>
          <Dialog.Content aria-label="Label" isOpen>
            <Dialog.Body>Supporting line</Dialog.Body>
          </Dialog.Content>
          <Snackbar queue={queue} />
        </>,
      )
      const status = document.querySelector('[role="status"]')
      if (status === null) {
        throw new Error('expected a status region on the page')
      }
      // The modal hides the page as it opens, so that it is hiding something
      // is what makes the check below mean anything.
      await waitFor(() => {
        expect(
          document.querySelector('[aria-hidden="true"], [inert]'),
        ).not.toBeNull()
      })

      act(() => {
        queue.add('First item')
      })
      await waitFor(() => {
        expect(status.textContent).toBe('First item')
      })
      expect(status.closest('[aria-hidden="true"], [inert]')).toBeNull()
    })

    // The region repeats the words, not the node, so a message's link is on
    // the page once and the region holds nothing a keyboard can reach.
    it('writes a message holding a link into the region as text alone', async () => {
      const { queue, view } = setup()
      act(() => {
        queue.add(
          <>
            First item, <a href="#details">Details</a>
          </>,
        )
      })
      const status = statusIn(view)
      await waitFor(() => {
        expect(status.textContent).toBe('First item, Details')
      })
      expect(status.children).toHaveLength(0)
      expect(document.querySelectorAll('a')).toHaveLength(1)
    })

    it('names the region when asked', async () => {
      const queue = new Snackbar.Queue()
      const view = render(<Snackbar aria-label="Messages" queue={queue} />)
      act(() => {
        queue.add('First item')
      })
      await waitFor(() => {
        expect(view.getByRole('region', { name: 'Messages' })).not.toBeNull()
      })
    })

    // Left unnamed, the region takes React Aria's own name, which counts the
    // messages it holds and is localized — "1 notification." under the test
    // locale, since the queue shows one at a time. The prop's comment once
    // promised a plain 'Notifications' that nothing ever applied, and
    // applying it now would swap every reader's own language for English, so
    // what is pinned here is the name React Aria gives rather than that one.
    //
    // The exact string is React Aria's and moves with it. If an upgrade
    // changes it, this fails with the new wording in the diff, which is worth
    // knowing about a name every screen reader user hears.
    it("leaves an unnamed region to React Aria's localized count", async () => {
      const { queue, view } = setup()
      act(() => {
        queue.add('First item')
      })

      await waitFor(() => {
        expect(
          view.getByRole('region', { name: '1 notification.' }),
        ).not.toBeNull()
      })
      expect(view.queryByRole('region', { name: 'Notifications' })).toBeNull()
    })
  })

  describe('appearance', () => {
    it('draws the strip in ink, its text in on-ink and its action in accent-on-ink', async () => {
      const { queue, view } = setup()
      act(() => {
        queue.add('First item', {
          action: { label: 'Undo', onPress: () => {} },
        })
      })
      await waitFor(() => {
        expect(view.getByText('First item')).not.toBeNull()
      })

      expect(hasClasses(snackbarIn(view), CLASSES.container)).toBe(true)
      // The colour is on the element holding the text rather than on the
      // text itself, which inherits it — see the message style's comment.
      const content = view.getByText('First item').parentElement
      if (content === null) {
        throw new Error('expected the message to sit inside a content element')
      }
      expect(hasClasses(content, CLASSES.message)).toBe(true)
      expect(
        hasClasses(view.getByRole('button', { name: 'Undo' }), CLASSES.action),
      ).toBe(true)
    })

    // Kanso's strip: a 12px corner, 6px of padding with 16 at the start,
    // and 48 tall on a single line.
    it("draws Kanso's strip shape and single-line height", async () => {
      const { queue, view } = setup()
      act(() => {
        queue.add('First item')
      })
      await waitFor(() => {
        expect(view.getByText('First item')).not.toBeNull()
      })

      const style = getComputedStyle(snackbarIn(view))
      expect(style.borderTopLeftRadius).toBe('12px')
      expect(style.paddingLeft).toBe('16px')
      expect(style.paddingRight).toBe('6px')
      expect(style.paddingTop).toBe('6px')
      expect(snackbarIn(view).getBoundingClientRect().height).toBe(48)
    })

    it('stays 48 tall with 36px controls beside the message', async () => {
      const { queue, view } = setup()
      act(() => {
        queue.add('First item', {
          action: { label: 'Undo', onPress: () => {} },
          showCloseButton: true,
        })
      })
      await waitFor(() => {
        expect(view.getByRole('button', { name: 'Close' })).not.toBeNull()
      })

      expect(snackbarIn(view).getBoundingClientRect().height).toBe(48)
      for (const name of ['Undo', 'Close']) {
        expect(
          view.getByRole('button', { name }).getBoundingClientRect().height,
        ).toBe(36)
      }
      expect(
        view.getByRole('button', { name: 'Close' }).getBoundingClientRect()
          .width,
      ).toBe(36)
    })

    it('is at most 560 wide in a wide window', async () => {
      await page.viewport(1024, 768)
      const { queue, view } = setup()
      act(() => {
        queue.add(LONG_MESSAGE.repeat(4), { action: UNDO })
      })
      await waitFor(() => {
        expect(view.getByRole('alertdialog')).not.toBeNull()
      })

      try {
        expect(snackbarIn(view).getBoundingClientRect().width).toBe(560)
      } finally {
        await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
      }
    })
  })

  // A failure differs from a confirmation by a mark as well as a colour.
  describe('a failure', () => {
    it('leads with a 20px warning glyph in on-ink', async () => {
      const { glyph, strip } = await shownAsFailure()

      expect(strip.firstElementChild).toBe(glyph)
      expect(hasClasses(glyph, CLASSES.glyph)).toBe(true)
      const box = glyph.getBoundingClientRect()
      expect([box.width, box.height]).toEqual([20, 20])
    })

    // At the strip's 16px start, 12px before the words, beside the first
    // line, and the strip still 48 tall on one line.
    it('sits beside the first line, keeping the strip 48 tall', async () => {
      const { glyph, strip, view } = await shownAsFailure({
        action: { label: 'Try again', onPress: () => {} },
      })
      const box = glyph.getBoundingClientRect()
      const frame = strip.getBoundingClientRect()
      const words = view.getByText('First item').getBoundingClientRect()

      expect(box.left - frame.left).toBe(16)
      expect(words.left - box.right).toBe(12)
      expect(box.top - frame.top).toBe(14)
      expect(frame.height).toBe(48)
    })

    it('is decorative, so the strip is named by its words alone', async () => {
      const { glyph, view } = await shownAsFailure()

      expect(glyph).toHaveAttribute('aria-hidden', 'true')
      expect(view.getByRole('alertdialog')).toHaveAccessibleName('First item')
    })

    it('leaves a message without a tone as it was', async () => {
      const { queue, view } = setup()
      act(() => {
        queue.add('First item', { action: UNDO })
      })
      await waitFor(() => {
        expect(view.getByText('First item')).not.toBeNull()
      })

      expect(snackbarIn(view).querySelector(':scope > svg')).toBeNull()
    })
  })

  // Content longer than one line of the strip holds, on a phone. A word
  // with no break in it ran under the controls and past the strip's edge,
  // and a long action squeezed the message into a column a word wide.
  describe('content longer than the strip', () => {
    afterEach(async () => {
      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    it('breaks a word with no break in it inside the strip', async () => {
      const { content, strip } = await shownAt360(LONG_WORD, {
        action: UNDO,
        showCloseButton: true,
      })

      expect(content.scrollWidth).toBeLessThanOrEqual(content.clientWidth)
      expect(content.getBoundingClientRect().right).toBeLessThanOrEqual(
        strip.getBoundingClientRect().right,
      )
    })

    // Material Design's two-line snackbar with a longer action: the action
    // and the close button drop onto a line of their own under the message,
    // at the trailing edge, and the message keeps the strip's width.
    it('moves a long action and the close button under the message', async () => {
      const { content, strip, view } = await shownAt360(LONG_MESSAGE, {
        action: { label: 'Long action label', onPress: () => {} },
        showCloseButton: true,
      })
      const action = view
        .getByRole('button', { name: 'Long action label' })
        .getBoundingClientRect()
      const close = view
        .getByRole('button', { name: 'Close' })
        .getBoundingClientRect()
      const message = content.getBoundingClientRect()
      const edge = strip.getBoundingClientRect()

      expect(action.top).toBeGreaterThanOrEqual(message.bottom)
      expect(close.left).toBeGreaterThanOrEqual(action.right)
      expect(edge.right - close.right).toBe(6)
      expect(message.width).toBeGreaterThan(edge.width / 2)
    })

    // What moves the controls is their width, not the message's: a message
    // of two lines beside a short action keeps the action beside it.
    it('keeps a short action beside a message of several lines', async () => {
      const { content, view } = await shownAt360(LONG_MESSAGE, {
        action: UNDO,
      })
      const action = view
        .getByRole('button', { name: 'Undo' })
        .getBoundingClientRect()
      const message = content.getBoundingClientRect()

      expect(action.left).toBeGreaterThanOrEqual(message.right)
      expect(action.top).toBeLessThan(message.bottom)
    })

    // A short action still shares the message's row, at the page's 48.
    it('keeps a short action beside the message', async () => {
      const { content, strip, view } = await shownAt360('First item', {
        action: UNDO,
        showCloseButton: true,
      })
      const action = view
        .getByRole('button', { name: 'Undo' })
        .getBoundingClientRect()

      expect(action.left).toBeGreaterThanOrEqual(
        content.getBoundingClientRect().right,
      )
      expect(strip.getBoundingClientRect().height).toBe(48)
    })
  })

  // Kanso's 36px control in a 48px strip, with a press area reaching to the
  // strip's edges, as Kanso's page asks on phones.
  describe("the action's size", () => {
    it('takes a press just above and just below its box', async () => {
      const { view } = await shown()
      const action = view.getByRole('button', { name: 'Undo' })
      const box = action.getBoundingClientRect()
      const x = box.left + box.width / 2

      for (const y of [box.top - 5, box.bottom + 5]) {
        expect(action.contains(document.elementFromPoint(x, y))).toBe(true)
      }
    })

    // Close is 36px wide, and Kanso's 12px between it and the action, with
    // the strip's 6px at its end, leave its press area room to reach 48 wide
    // as well as 48 tall. Right to left the strip turns over — Close at the
    // left end, the action to its right — and the gap, the paddings and the
    // insets are all logical, so the same holds with the sides swapped.
    it.each(['ltr', 'rtl'] as const)(
      "takes a press across Close's 48 by 48, %s",
      async (direction) => {
        const { view } = await shown(direction === 'rtl' ? 'ar-EG' : 'en-US')
        const action = view.getByRole('button', { name: 'Undo' })
        // Close is named in the locale's own words, so it is the other one.
        const close = view
          .getAllByRole('button')
          .find((button) => button !== action)!
        expect(getComputedStyle(close).direction).toBe(direction)
        const box = close.getBoundingClientRect()
        const beside = action.getBoundingClientRect()
        const x = box.left + box.width / 2
        const y = box.top + box.height / 2

        expect(box.width).toBe(36)
        for (const [dx, dy] of [
          [-23.5, 0],
          [23.5, 0],
          [0, -23.5],
          [0, 23.5],
        ]) {
          expect(
            close.contains(document.elementFromPoint(x + dx, y + dy)),
          ).toBe(true)
        }
        // The two press areas meet nowhere: the action's ends at its own box,
        // on whichever side of Close the direction puts it.
        const gap =
          direction === 'ltr'
            ? box.left - beside.right
            : beside.left - box.right
        expect(gap).toBeGreaterThanOrEqual(6)
      },
    )
  })

  // Each ring is `accent-on-ink`, made to read on the strip and not on the
  // page, so each lies inside the strip, over the fill its colour reads on:
  // its outer edge, the element's box grown by the offset and the width, lies
  // within the strip.
  describe('the focus rings', () => {
    it.each(['the strip', 'Undo', 'Close'])(
      'draws the ring of %s inside the strip',
      async (part) => {
        const { strip, view } = await shown()
        const element =
          part === 'the strip'
            ? strip
            : view.getByRole('button', { name: part })
        const style = getComputedStyle(element)
        const reach =
          Number.parseFloat(style.outlineOffset) +
          Number.parseFloat(style.outlineWidth)
        const box = element.getBoundingClientRect()
        const edge = strip.getBoundingClientRect()

        expect(box.top - reach).toBeGreaterThanOrEqual(edge.top)
        expect(box.bottom + reach).toBeLessThanOrEqual(edge.bottom)
        expect(box.left - reach).toBeGreaterThanOrEqual(edge.left)
        expect(box.right + reach).toBeLessThanOrEqual(edge.right)
      },
    )

    // Kanso's ring on ink is `accent-on-ink`, for the strip and each control
    // alike: the usual `focus-ring` falls to about 2:1 on ink.
    it.each(['the strip', 'Undo', 'Close'])(
      'draws the ring of %s in accent-on-ink',
      async (part) => {
        const { strip, view } = await shown()
        const element =
          part === 'the strip'
            ? strip
            : view.getByRole('button', { name: part })
        const undo = view.getByRole('button', { name: 'Undo' })

        expect(getComputedStyle(element).outlineColor).toBe(
          getComputedStyle(undo).color,
        )
      },
    )
  })

  // A full-screen dialog's action bar and a sheet's actions sit on the
  // window's bottom edge, as the snackbar does, and the snackbar is drawn
  // above both. A toast with an action stays until it is answered, so one
  // lying over those actions took every tap meant for them: a tap on the
  // dialog's Close fired the toast's Undo instead.
  describe('over an overlay holding the bottom edge', () => {
    afterEach(async () => {
      await page.viewport(DEFAULT_VIEWPORT.width, DEFAULT_VIEWPORT.height)
    })

    it.each([
      { name: 'a full-screen dialog', overlay: 'dialog', width: 360 },
      { name: 'a bottom sheet', overlay: 'sheet', width: 360 },
      { name: 'a side sheet', overlay: 'sheet', width: 1024 },
    ] as const)(
      'rises clear of the actions of $name',
      async ({ overlay, width }) => {
        await page.viewport(width, 640)
        const { confirm, toast } = await toastOver(overlay)

        // Read once the overlay's entry has ended, which is when the strip
        // it holds is measured where it rests and the actions sit where a
        // tap finds them. A sheet arrives by scrolling across the window,
        // which nothing here can finish early as the dialog's animation is
        // finished, so a tap read while it was still on its way could land
        // past its edge, and the wait is as long as the real-time case's
        // below.
        await waitFor(
          () => {
            // Above the actions with the page's 8dp of margin between them,
            // rather than anywhere above them, and still on screen.
            const actions = footerOf(confirm).getBoundingClientRect()
            const box = toast.getBoundingClientRect()
            expect(Math.round(actions.top - box.bottom)).toBe(8)
            expect(box.top).toBeGreaterThan(0)
            expect(tapAtTheCentreOf(confirm)).toBe('itself')
          },
          { timeout: 3000 },
        )
      },
    )

    // The dialog is drawn lower than it rests until its entry has run, so a
    // strip measured as it arrives is short. Left to run in real time here,
    // rather than finished as the cases above finish it, which is what shows
    // the strip is measured again once the dialog has arrived.
    it('measures the action bar where it rests once the dialog arrives', async () => {
      await page.viewport(360, 640)
      const { confirm, toast } = await toastOver('dialog', {
        finishEntries: false,
      })

      await waitFor(
        () => {
          expect(document.getAnimations()).toHaveLength(0)
          const actions = footerOf(confirm).getBoundingClientRect()
          expect(
            Math.round(actions.top - toast.getBoundingClientRect().bottom),
          ).toBe(8)
        },
        { timeout: 3000 },
      )
    })

    // Above the breakpoint the dialog is the basic one, centred with room
    // below it, and an alert dialog is the basic one at every width: neither
    // holds the edge, so the toast stays where it always sits.
    it.each([
      { name: 'a basic dialog', overlay: 'dialog', width: 1024 },
      {
        name: 'an alert dialog on a phone',
        overlay: 'alertdialog',
        width: 360,
      },
    ] as const)('stays at the edge over $name', async ({ overlay, width }) => {
      await page.viewport(width, 640)
      const { region } = await toastOver(overlay)

      expect(getComputedStyle(region).bottom).toBe('0px')
    })

    it('settles back to the edge once the overlay closes', async () => {
      await page.viewport(360, 640)
      const { queue, region, view } = await toastOver('dialog')
      await waitFor(() => {
        expect(getComputedStyle(region).bottom).not.toBe('0px')
      })

      view.rerender(<Snackbar queue={queue} />)

      await waitFor(() => {
        expect(getComputedStyle(view.getByRole('region')).bottom).toBe('0px')
      })
    })
  })
})
