import type { MockInstance } from 'vitest'

import * as stylex from '@stylexjs/stylex'
import { act, render, waitFor } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { CodeInlineProps } from '.'

import Code from '.'
import { declarationsHeld } from '../../styles/stylesheet.testing'
import { colors } from '../../tokens/design.tokens.stylex'
import Text from '../text'

const harnessStyles = stylex.create({
  // A tooltip's and a snackbar's surface, with the text role that pairs
  // with it.
  inverse: {
    backgroundColor: colors.inverseSurface,
    color: colors.inverseOnSurface,
  },
  narrow: { inlineSize: '80px' },
  // Wide enough for a short line and nowhere near wide enough for a long one.
  panel: { inlineSize: '320px' },
  prose: { fontFamily: 'Georgia, serif', fontSize: '32px' },
})

const probeStyles = stylex.create({
  sunken: { backgroundColor: colors.surfaceSunken },
})

const LIST_ITEM = <li />

/** The `<pre>` a block renders, and the `<code>` inside it. */
function block(element: HTMLElement) {
  const pre = element.querySelector('pre')
  const code = pre?.querySelector('code')
  if (pre === null || code === null || code === undefined) {
    throw new Error('expected a <pre> holding a <code>')
  }
  return { code, pre }
}

function setup(props: Partial<CodeInlineProps> = {}) {
  const view = render(
    <Code data-testid="code" {...props}>
      identifier
    </Code>,
  )
  return { ...view, code: view.getByTestId('code') }
}

describe('code', () => {
  describe('structure', () => {
    it('renders a code element carrying its children', () => {
      const { code } = setup()
      expect(code.tagName).toBe('CODE')
      expect(code.textContent).toBe('identifier')
    })

    it('renders as another element when given one', () => {
      const { code } = setup({ render: LIST_ITEM })
      expect(code.tagName).toBe('LI')
    })

    it('passes attributes through to the element', () => {
      const { code } = setup({ id: 'repo-url' })
      expect(code.id).toBe('repo-url')
    })
  })

  describe('typography', () => {
    it('renders in the mono face', () => {
      const { code } = setup()
      expect(getComputedStyle(code).fontFamily).toContain('Roboto Mono')
    })

    // Sized in em, so the same component serves a heading and a footnote.
    // A fixed size here would make one of the two wrong.
    it('scales with the text it interrupts', () => {
      const view = render(
        <div {...stylex.props(harnessStyles.prose)}>
          <Code data-testid="code">identifier</Code>
        </div>,
      )
      // 0.875em against the harness's 32px.
      expect(getComputedStyle(view.getByTestId('code')).fontSize).toBe('28px')
    })
  })

  // Code follows the prose it interrupts, so its colour is the line's
  // whatever the line's tone, rather than on surface in every line.
  describe('colour', () => {
    it.each(['muted', 'error', 'neutral'] as const)(
      'takes the colour of a %s line around it',
      (tone) => {
        const view = render(
          <Text data-testid="line" tone={tone}>
            A line naming <Code data-testid="code">identifier</Code>
          </Text>,
        )

        expect(getComputedStyle(view.getByTestId('code')).color).toBe(
          getComputedStyle(view.getByTestId('line')).color,
        )
      },
    )

    // On surface over inverse surface is about 1.3:1, which nobody reads.
    it('takes the text role of an inverse surface around it', () => {
      const view = render(
        <div data-testid="surface" {...stylex.props(harnessStyles.inverse)}>
          <Code data-testid="code">identifier</Code>
        </div>,
      )

      expect(getComputedStyle(view.getByTestId('code')).color).toBe(
        getComputedStyle(view.getByTestId('surface')).color,
      )
    })
  })

  describe('long identifiers', () => {
    // A package path or a hash has no spaces to break at, so without this it
    // would push its container wider rather than wrapping inside it.
    it('breaks rather than widening its container', () => {
      const view = render(
        <div {...stylex.props(harnessStyles.narrow)}>
          <Code data-testid="code">
            registry.example/first-second/a-long-unbroken-identifier
          </Code>
        </div>,
      )
      const code = view.getByTestId('code')
      expect(getComputedStyle(code).overflowWrap).toBe('anywhere')
      // Guards the declaration above: a value the browser did not honour
      // would still read back correctly from the computed style.
      expect(code.getBoundingClientRect().width).toBeLessThanOrEqual(80)
    })
  })

  // The mono stack names no face Windows ships ahead of the generic
  // `monospace`, and under a Japanese or Korean page Chromium resolves that
  // generic to a face drawing U+005C as a yen or a won sign, so a path showed
  // one character and copied another. Code is in English whatever the page's
  // language, which is what picks a Latin face for it, unless the call site
  // says otherwise.
  describe('under a Japanese or Korean page', () => {
    it.each(['ja-JP', 'ko-KR'])(
      'marks the code as English under %s',
      (lang) => {
        const view = render(
          <div lang={lang}>
            <Code data-testid="code">{'C:\\path\\to'}</Code>
          </div>,
        )
        const code = view.getByTestId('code')

        expect(code.closest('[lang]')?.getAttribute('lang')).toBe('en')
      },
    )

    it('keeps a language the call site gives it', () => {
      const { code } = setup({ lang: 'ja' })
      expect(code.getAttribute('lang')).toBe('ja')
    })
  })

  // The mono face is the whole signal, so a container would be a second one.
  // This pins that decision rather than leaving it to drift.
  describe('surface', () => {
    it('paints no background of its own', () => {
      const { code } = setup()
      expect(getComputedStyle(code).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    })
  })

  describe('as a block', () => {
    const SAMPLE = 'first  line\n    second line'
    const LONG =
      'a-command --first-option=first-value --second-option=second-value --third-option=third-value'

    it('keeps its line breaks and its runs of spaces as written', () => {
      const view = render(
        <Code block data-testid="block">
          {SAMPLE}
        </Code>,
      )
      const { code, pre } = block(view.getByTestId('block'))

      expect(code.textContent).toBe(SAMPLE)
      expect(getComputedStyle(pre).whiteSpace).toBe('pre')
      // Two lines, so the break reached the layout rather than collapsing.
      const lineHeight = Number.parseFloat(getComputedStyle(pre).lineHeight)
      expect(code.getBoundingClientRect().height).toBe(lineHeight * 2)
    })

    it('marks its sample as English and left to right', () => {
      const view = render(
        <div dir="rtl" lang="ja">
          <Code block data-testid="block">
            {SAMPLE}
          </Code>
        </div>,
      )
      const { code, pre } = block(view.getByTestId('block'))

      expect(code.getAttribute('lang')).toBe('en')
      expect(pre.getAttribute('dir')).toBe('ltr')
    })

    // As on inline code, a call site's own language wins — on the sample,
    // not on the root, whose caption stays in the page's language.
    it('puts a language the call site gives it on its sample', () => {
      const view = render(
        <Code block data-testid="block" label="shell" lang="ja">
          {SAMPLE}
        </Code>,
      )
      const root = view.getByTestId('block')

      expect(block(root).code.getAttribute('lang')).toBe('ja')
      expect(root.hasAttribute('lang')).toBe(false)
    })

    it('paints the sunken surface in the mono face', () => {
      const view = render(
        <div>
          <Code block data-testid="block">
            {SAMPLE}
          </Code>
          <span data-testid="probe" {...stylex.props(probeStyles.sunken)} />
        </div>,
      )
      const { pre } = block(view.getByTestId('block'))

      expect(getComputedStyle(pre).backgroundColor).toBe(
        getComputedStyle(view.getByTestId('probe')).backgroundColor,
      )
      expect(getComputedStyle(pre).fontFamily).toContain('Roboto Mono')
    })

    // A wrapped line in a request reads as two lines of code.
    it('scrolls a long line rather than wrapping it', () => {
      const view = render(
        <div {...stylex.props(harnessStyles.panel)}>
          <Code block data-testid="block">
            {LONG}
          </Code>
        </div>,
      )
      const { pre } = block(view.getByTestId('block'))

      expect(getComputedStyle(pre).overflowX).toBe('auto')
      expect(pre.scrollWidth).toBeGreaterThan(pre.clientWidth)
    })

    it('is a named region a keyboard can reach once its lines overflow', async () => {
      const view = render(
        <div {...stylex.props(harnessStyles.panel)}>
          <Code block data-testid="block">
            {LONG}
          </Code>
        </div>,
      )

      const region = await view.findByRole('region', { name: 'Code sample' })
      expect(region.tagName).toBe('PRE')
      expect(region.tabIndex).toBe(0)
    })

    it('takes its name from its label, or from aria-label over both', async () => {
      const view = render(
        <div {...stylex.props(harnessStyles.panel)}>
          <Code block label="shell">
            {LONG}
          </Code>
          <Code aria-label="Request" block label="shell">
            {LONG}
          </Code>
        </div>,
      )

      expect(
        await view.findByRole('region', { name: 'shell' }),
      ).toBeInTheDocument()
      expect(
        await view.findByRole('region', { name: 'Request' }),
      ).toBeInTheDocument()
    })

    // A tab stop on every sample would be a stop with nothing to scroll.
    it('takes no tab stop and no role while its lines fit', async () => {
      const view = render(
        <div {...stylex.props(harnessStyles.panel)}>
          <Code block data-testid="block">
            short
          </Code>
        </div>,
      )
      const { pre } = block(view.getByTestId('block'))

      // Let the observer report before asserting its answer stayed "fits".
      await act(async () => {
        await new Promise(requestAnimationFrame)
      })
      expect(pre.hasAttribute('tabindex')).toBe(false)
      expect(pre.hasAttribute('role')).toBe(false)
      expect(pre.hasAttribute('aria-label')).toBe(false)
    })

    it('becomes a region when its text grows past its edge', async () => {
      const view = render(
        <div {...stylex.props(harnessStyles.panel)}>
          <Code block data-testid="block">
            short
          </Code>
        </div>,
      )
      view.rerender(
        <div {...stylex.props(harnessStyles.panel)}>
          <Code block data-testid="block">
            {LONG}
          </Code>
        </div>,
      )

      await waitFor(() => {
        expect(block(view.getByTestId('block')).pre.tabIndex).toBe(0)
      })
    })

    it('stops being a region when its text shrinks to fit again', async () => {
      const view = render(
        <div {...stylex.props(harnessStyles.panel)}>
          <Code block data-testid="block">
            {LONG}
          </Code>
        </div>,
      )
      const { pre } = block(view.getByTestId('block'))
      await waitFor(() => {
        expect(pre.getAttribute('role')).toBe('region')
      })

      view.rerender(
        <div {...stylex.props(harnessStyles.panel)}>
          <Code block data-testid="block">
            short
          </Code>
        </div>,
      )

      await waitFor(() => {
        expect(pre.hasAttribute('role')).toBe(false)
      })
      expect(pre.hasAttribute('tabindex')).toBe(false)
      expect(pre.hasAttribute('aria-label')).toBe(false)
    })

    it('shows its label as a caption above the surface', () => {
      const view = render(
        <Code block data-testid="block" label="shell">
          {SAMPLE}
        </Code>,
      )
      const caption = view.getByText('shell')
      const { pre } = block(view.getByTestId('block'))

      expect(caption.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        pre.getBoundingClientRect().top,
      )
    })

    // The surface is a background, which forced colours paint in Canvas.
    it('draws its edge as a border under forced colours', () => {
      const view = render(
        <Code block data-testid="block">
          {SAMPLE}
        </Code>,
      )
      const { pre } = block(view.getByTestId('block'))
      const held = declarationsHeld(pre, 'forced-colors: active')

      expect(held.get('border-top-style')).toBe('solid')
      expect(held.get('border-top-color')).toBe('canvastext')
      expect(getComputedStyle(pre).borderTopStyle).toBe('none')
    })

    it('puts a ref and a class on its root', () => {
      const ref = createRef<HTMLDivElement>()
      const view = render(
        <Code block className="outside" data-testid="block" ref={ref}>
          {SAMPLE}
        </Code>,
      )
      const root = view.getByTestId('block')

      expect(ref.current).toBe(root)
      expect(root.classList.contains('outside')).toBe(true)
    })

    describe('copy', () => {
      let original: PropertyDescriptor | undefined
      let writeText: ReturnType<typeof vi.fn<(text: string) => Promise<void>>>

      beforeEach(() => {
        original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
        writeText = vi.fn<(text: string) => Promise<void>>(async () => {})
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: { writeText },
        })
      })

      afterEach(() => {
        if (original === undefined) {
          // @ts-expect-error -- removing a property the platform normally owns
          delete navigator.clipboard
        } else {
          Object.defineProperty(navigator, 'clipboard', original)
        }
      })

      it('draws no Copy button unless asked to', () => {
        const view = render(<Code block>{SAMPLE}</Code>)
        expect(view.queryByRole('button')).toBeNull()
      })

      it('writes the sample and confirms, named by the label', async () => {
        const onCopied = vi.fn<(value: string) => void>()
        const view = render(
          <Code block copyable label="shell" onCopied={onCopied}>
            {SAMPLE}
          </Code>,
        )
        const button = view.getByRole('button', { name: 'Copy shell' })

        await act(async () => {
          button.click()
          await Promise.resolve()
        })

        expect(writeText).toHaveBeenCalledWith(SAMPLE)
        expect(onCopied).toHaveBeenCalledWith(SAMPLE)
        expect(
          view.getByRole('button', { name: 'Copied shell' }),
        ).toBeInTheDocument()
        expect(view.getByRole('status').textContent).toBe('Copied')
      })

      // Highlighted samples are spans, not a string; what is copied is the
      // text they render.
      it('copies the text that elements inside it render', async () => {
        const view = render(
          <Code block copyable>
            <span>first</span> <span>second</span>
          </Code>,
        )

        await act(async () => {
          view.getByRole('button', { name: 'Copy' }).click()
          await Promise.resolve()
        })

        expect(writeText).toHaveBeenCalledWith('first second')
      })

      // The shared module is handed the block's own `<code>` to select and
      // its own value, so CopyField's tests of a refusal do not reach this.
      describe('when the clipboard refuses the write', () => {
        const WHITESPACE = 'a  b\n  c'
        let execCommand: MockInstance<Document['execCommand']>

        beforeEach(() => {
          writeText.mockRejectedValue(new DOMException('', 'NotAllowedError'))
          execCommand = vi.spyOn(document, 'execCommand').mockReturnValue(false)
        })

        afterEach(() => {
          execCommand.mockRestore()
          getSelection()?.removeAllRanges()
        })

        it('selects the sample, says so and reports the refusal', async () => {
          const onCopied = vi.fn<(value: string) => void>()
          const onCopyFailed = vi.fn<(error: unknown) => void>()
          const view = render(
            <Code
              block
              copyable
              onCopied={onCopied}
              onCopyFailed={onCopyFailed}
            >
              {WHITESPACE}
            </Code>,
          )

          await act(async () => {
            view.getByRole('button', { name: 'Copy' }).click()
            await Promise.resolve()
          })

          expect(onCopyFailed).toHaveBeenCalledTimes(1)
          expect(onCopied).not.toHaveBeenCalled()
          expect(view.getByRole('status').textContent).toBe('Selected to copy')
          expect(getSelection()?.toString()).toBe(WHITESPACE)
        })

        it('confirms the copy when the older copy command takes it', async () => {
          execCommand.mockReturnValue(true)
          const onCopied = vi.fn<(value: string) => void>()
          const onCopyFailed = vi.fn<(error: unknown) => void>()
          const view = render(
            <Code
              block
              copyable
              onCopied={onCopied}
              onCopyFailed={onCopyFailed}
            >
              {WHITESPACE}
            </Code>,
          )

          await act(async () => {
            view.getByRole('button', { name: 'Copy' }).click()
            await Promise.resolve()
          })

          expect(execCommand).toHaveBeenCalledWith('copy')
          expect(onCopied).toHaveBeenCalledWith(WHITESPACE)
          expect(onCopyFailed).not.toHaveBeenCalled()
          expect(view.getByRole('status').textContent).toBe('Copied')
        })
      })
    })
  })

  // The block form's props exist only on it, so the types refuse them on
  // inline code rather than ignoring them.
  describe('types', () => {
    it('refuses the block form’s props on inline code', () => {
      // @ts-expect-error -- `label` belongs to the block form
      const inline = <Code label="shell">identifier</Code>
      // @ts-expect-error -- `copyable` belongs to the block form
      const copyable = <Code copyable>identifier</Code>
      expect([inline, copyable]).toHaveLength(2)
    })

    // A caller the types do not reach still gets inline code, without the
    // block's props landing on the element as unknown attributes.
    it('drops the block form’s props on inline code, and warns', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const loose = { copyable: true, onCopied: () => {} } as object
      const view = render(
        <Code data-testid="code" {...loose}>
          identifier
        </Code>,
      )
      const code = view.getByTestId('code')

      expect(code.hasAttribute('copyable')).toBe(false)
      expect(view.queryByRole('button')).toBeNull()
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("Code's copyable belongs to the block form"),
      )
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("Code's onCopied belongs to the block form"),
      )
      warn.mockRestore()
    })
  })
})
