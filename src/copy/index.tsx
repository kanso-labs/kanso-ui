'use client'

import type { RefObject } from 'react'

import * as stylex from '@stylexjs/stylex'
import { useCallback, useEffect, useId, useRef, useState } from 'react'

import Button from '../components/button'
import { useMessages } from '../i18n'
import { copyStyles as styles } from './styles'

// The copy control the library draws wherever a value is offered to be taken
// away: CopyField's button, the Copy button at the end of a KeyValueList pair,
// and a code block's Copy. One module, so they cannot drift apart in what they
// write, what they say or what they do when the clipboard refuses them.
//
// Apart from `src/components` because it is shared internals rather than a
// component: a directory there is a public component with stories, a barrel
// entry and a `styling.test.tsx` case, and this has none of the three.

// How long the confirmation stands before the control returns to offering the
// copy again. Not a motion token: those are transition durations, measured in
// hundreds of milliseconds, and this is a dwell — long enough to be read
// without being long enough to leave the button lying about what it will do.
const COPIED_RESET_MS = 2000

type CopyButtonProps = {
  /** What the button says once the value is copied, and what is announced. */
  copiedLabel?: string
  /** What the button says at rest. */
  copyLabel?: string
  /**
   * The id of what the button's name ends with — the field's or the pair's
   * label — so a screen reader hears "Copy Token ID" rather than one "Copy"
   * after another. Left out, the name is the label on show alone.
   */
  nameId?: string
  /** Called with the value after it reaches the clipboard, never before. */
  onCopied?: (value: string) => void
  /** Called when the write is refused and the fallback has not copied it. */
  onCopyFailed?: (error: unknown) => void
  /**
   * What is announced when the clipboard refused the write and the value has
   * been selected for the reader to copy themselves.
   */
  selectedLabel?: string
  /**
   * The element whose text is selected when the clipboard refuses the write,
   * which is what the keyboard's own copy then acts on. It should draw the
   * value and nothing else.
   */
  selectTarget: RefObject<HTMLElement | null>
  /**
   * The text copied, or a function returning it at the moment of the press,
   * for a value whose text is whatever its element renders — a code block's
   * highlighted spans. A function cannot be compared with what was copied,
   * so a confirmation for one stands its whole dwell.
   */
  value: (() => string) | string
}

/**
 * A text button that copies `value`, confirms on itself for a couple of
 * seconds, and announces the confirmation, which a label changing under a
 * screen reader is not reliably.
 *
 * A write refused — outside a secure context, or where the permission is
 * denied — does not leave the reader with nothing. The button selects the
 * value and tries the older copy command, which some of those places still
 * allow; failing that, the selection is left ready for the keyboard's own
 * copy, the button announces so, and `onCopyFailed` is called.
 */
function CopyButton({
  copiedLabel: copiedLabelProp,
  copyLabel: copyLabelProp,
  nameId,
  onCopied,
  onCopyFailed,
  selectedLabel: selectedLabelProp,
  selectTarget,
  value,
}: CopyButtonProps) {
  const messages = useMessages()
  const copiedLabel = copiedLabelProp ?? messages.copied
  const copyLabel = copyLabelProp ?? messages.copy
  const selectedLabel = selectedLabelProp ?? messages.copySelected
  // What the last write put on the clipboard, and how many writes there have
  // been. The confirmation is that text still being the value shown, so a
  // value that changes inside the dwell — a token regenerated, a selection
  // swapped — takes the label back to Copy at once rather than confirming a
  // copy of something else. The count is what lets a second press be
  // announced, below. `kind` is whether the text reached the clipboard or
  // was only selected for the reader to copy, after a refusal.
  const [copy, setCopy] = useState<null | {
    count: number
    kind: 'copied' | 'selected'
    text: string
  }>(null)
  const shown: 'copied' | 'copy' | 'selected' =
    copy !== null && (typeof value === 'function' || copy.text === value)
      ? copy.kind
      : 'copy'
  const copied = shown === 'copied'
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const copyId = useId()
  const copiedId = useId()

  // The button is named by the label slot on show and then by `nameId`:
  // "Copy Repository URL", then "Copied Repository URL". The slot on show
  // rather than both, since the two swap `aria-hidden` and a name taking both
  // would say both.
  const buttonName =
    nameId === undefined ? undefined : `${copied ? copiedId : copyId} ${nameId}`

  // Without this, a button unmounted inside the dwell leaves a timer holding a
  // setState for a tree that is gone.
  useEffect(
    () => () => {
      clearTimeout(timer.current)
    },
    [],
  )

  const handleCopy = useCallback(() => {
    // The component's own state first, the dwell included, and the call
    // site's handler after it: a handler that threw used to skip the timer,
    // leaving the button on Copied for good. Its error is still the call
    // site's to see, raised on its own rather than swallowed.
    const text = typeof value === 'function' ? value() : value
    const settle = (kind: 'copied' | 'selected') => {
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        setCopy(null)
      }, COPIED_RESET_MS)
      setCopy((current) => ({
        count: (current?.count ?? 0) + 1,
        kind,
        text,
      }))
    }
    const write = async () => {
      try {
        await navigator.clipboard.writeText(text)
      } catch (error) {
        // A clipboard write is refused outside a secure context and wherever
        // the permission is denied, neither of which the call site can fix,
        // and a button that did nothing there left the reader with nothing.
        // So the value is selected, which is what the keyboard's own copy
        // acts on, and the older copy command is tried on that selection,
        // since some of those places still allow it. Only where that fails
        // too does the button announce that the value is selected — not that
        // it is copied, which it is not — and report the refusal.
        //
        // Nothing is logged — the library writes to the console nowhere, and
        // a warning an app cannot turn off is not its to emit.
        if (selectAndCopy(selectTarget.current)) {
          settle('copied')
          reportCopied(onCopied, text)
          return
        }
        settle('selected')
        onCopyFailed?.(error)
        return
      }
      settle('copied')
      reportCopied(onCopied, text)
    }
    void write()
  }, [onCopied, onCopyFailed, selectTarget, value])

  return (
    <>
      <Button
        aria-labelledby={buttonName}
        onClick={handleCopy}
        size="xs"
        variant="text"
        {...stylex.props(styles.button)}
      >
        <span {...stylex.props(styles.labels)}>
          <span
            aria-hidden={copied || undefined}
            id={copyId}
            {...stylex.props(styles.labelSlot, copied && styles.labelHidden)}
          >
            {copyLabel}
          </span>
          <span
            aria-hidden={!copied || undefined}
            id={copiedId}
            {...stylex.props(styles.labelSlot, !copied && styles.labelHidden)}
          >
            {copiedLabel}
          </span>
        </span>
      </Button>
      {/* The button's own label changes, but a label changing under a screen
          reader is not reliably announced. This is. `<output>` carries an
          implicit role of status, so it needs no role attribute of its own.
          Each write puts a new node in it, keyed by the count, since a second
          press inside the dwell otherwise left the text as it was and the
          region had nothing to announce. */}
      <output {...stylex.props(styles.announcement)}>
        {copy !== null && shown !== 'copy' ? (
          <span key={copy.count}>
            {shown === 'copied' ? copiedLabel : selectedLabel}
          </span>
        ) : null}
      </output>
    </>
  )
}

/**
 * Hands the call site the value it copied. What its handler throws is raised
 * on its own, outside the copy: it still reaches the page's error reporting,
 * where a rejection of the copy's own promise reached nothing but an
 * unhandled-rejection warning. Outside the component, since the React
 * Compiler compiles neither optional chaining nor a captured catch binding
 * inside a `try`.
 */
function reportCopied(
  onCopied: ((value: string) => void) | undefined,
  value: string,
) {
  if (onCopied === undefined) {
    return
  }
  try {
    onCopied(value)
  } catch (thrown) {
    queueMicrotask(() => {
      throw thrown
    })
  }
}

/**
 * Selects the value's text, which is what the keyboard's own copy acts on,
 * and tries the older copy command on that selection, saying whether it
 * copied. The command is deprecated, and still the one way to the clipboard
 * on an insecure origin, which is where the newer one is refused.
 */
function selectAndCopy(element: HTMLElement | null) {
  const selection = window.getSelection()
  if (element === null || selection === null) {
    return false
  }
  const range = document.createRange()
  range.selectNodeContents(element)
  selection.removeAllRanges()
  selection.addRange(range)
  try {
    // oxlint-disable-next-line typescript/no-deprecated -- the one fallback an insecure origin still allows
    return document.execCommand('copy')
  } catch {
    return false
  }
}

export { CopyButton }
