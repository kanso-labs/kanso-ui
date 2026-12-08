'use client'

import type { HTMLAttributes, RefAttributes } from 'react'

import * as stylex from '@stylexjs/stylex'
import { useId, useRef } from 'react'

import { CopyButton } from '../../copy'
import { mergeStyles } from '../../styles/merge'
import {
  colors,
  radii,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'

// No Material Design page draws a read-only value with a copy control. It
// follows the outlined text field: the 1dp rule in the outline role, the
// surface behind it, and the control at its trailing end. The value is
// body-small beside a 32dp text button with 8dp above and below it, so the
// box is 50dp against the field's 56, which suits a value that is read
// rather than edited, and its corner is the shape scale's small step for the
// same reason.
//
// The 8dp is what holds the button's focus ring, which reaches 4dp out from
// it, clear of the rule, and the trailing end gives the button the same 8dp
// rather than the 12dp the value starts in by. The button brings 12dp of its
// own around its label, so the label ends 20dp in where the two paddings
// added up to 24.
const styles = stylex.create({
  root: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.outline,
    borderRadius: radii.sm,
    borderStyle: 'solid',
    borderWidth: '1px',
    boxSizing: 'border-box',
    display: 'flex',
    gap: spacing.sm,
    paddingBlock: spacing.sm,
    paddingInlineEnd: spacing.sm,
    paddingInlineStart: spacing.md,
  },
  // The box the value sits in, in the row beside the button. `minInlineSize:
  // 0` is the load-bearing rule: left at `auto`, a long unbroken value sets
  // the flex row's floor and pushes the button out of the box instead of
  // wrapping. The colour is the on surface role the field's own surface pairs
  // with, rather than whatever the page around the field sets.
  //
  // The type is the whole body-small role — size, weight, tracking and line
  // height — rather than its size alone, with text-transform and ligatures
  // pinned: the rest used to come from the page, so an uppercase heading
  // style around the field uppercased a case-sensitive token, which then
  // read differently from what was copied. White space is kept as written,
  // for the same reason: a command over several lines, or a value with runs
  // of spaces, showed one string and copied another.
  //
  // One click or tap selects exactly the value, which is what a reader
  // copying it by hand wants: a double-click took one dotted segment and a
  // triple-click the line break after it, which a shell runs on paste.
  value: {
    color: colors.onSurface,
    flexGrow: 1,
    fontSize: typography.bodySmallSize,
    fontVariantLigatures: 'none',
    fontWeight: typography.bodySmallWeight,
    letterSpacing: typography.bodySmallTracking,
    lineHeight: typography.bodySmallLineHeight,
    minInlineSize: 0,
    textTransform: 'none',
    userSelect: 'all',
    whiteSpace: 'pre-wrap',
  },
  // The value itself, in the mono face at the body-small size — 12dp — where
  // a `0` and an `O`, an `l`, a `1` and an `I` have to be told apart. Its own
  // `<code>` rather than Code, which sets its size relative to the text
  // around it: inside the box above that came to 10.5dp, under the smallest
  // role the page has, and a size set over Code's from outside is a second
  // StyleX call whose order against Code's own is not guaranteed. It breaks
  // a long unbroken value as Code does.
  //
  // It also keeps its own direction whatever the page's: left to right,
  // isolated from the text around it, since it is a literal to copy. Under a
  // right-to-left page the bidi algorithm otherwise ran a path, a flag or a
  // command into the page's direction, moving a leading or trailing `/`,
  // `--` or `$` to the other end — so the field showed one string and copied
  // another. On the `<code>` rather than the box around it, which keeps the
  // page's direction and so keeps the value at the row's inline start.
  //
  // And it is in English whatever the page's language, through `lang` on the
  // `<code>`. The mono stack names no face Windows ships ahead of the generic
  // `monospace`, and Chromium resolves that generic by language: under
  // Japanese it picked MS Gothic, which draws U+005C as a yen sign, and under
  // Korean a face drawing it as a won sign, so a backslash ending a line of
  // a command showed as one character and copied as another. A Latin value
  // gets a Latin face, and a value with Japanese in it still draws, since
  // the browser falls back character by character for what that face lacks.
  valueText: {
    boxSizing: 'border-box',
    fontFamily: typography.fontFamilyMono,
    fontSize: 'inherit',
    overflowWrap: 'anywhere',
    unicodeBidi: 'isolate',
  },
})

type CopyFieldProps = {
  /**
   * What the button says once the value has been copied, and what is
   * announced. It reverts to `copyLabel` on its own after a couple of
   * seconds. Left out, it is the word for it in the I18nProvider's locale —
   * "Copied" in English.
   */
  copiedLabel?: string
  /**
   * What the button says at rest. Left out, it is the word for it in the
   * I18nProvider's locale — "Copy" in English.
   */
  copyLabel?: string
  /**
   * What the value is — "Repository URL", "Access token" — for a page with
   * more than one field. It names the field as a group and joins the button's
   * name, so a screen reader hears "Copy Repository URL" rather than one
   * "Copy" after another; it is not shown. The value itself stays out of the
   * button's name, since a token would be read aloud. Left out, the field is
   * unnamed and its button is "Copy" alone, as it always was.
   */
  label?: string
  /**
   * Called with the value after it reaches the clipboard, never before.
   *
   * Named `onCopied` rather than `onCopy` because the root is a `<div>`, which
   * already has an `onCopy` of its own — React's handler for the native copy
   * event, fired when the reader presses the copy shortcut inside the element.
   * The two are different moments, and a prop that quietly shadowed the
   * built-in would be a trap rather than a convenience.
   */
  onCopied?: (value: string) => void
  /**
   * Called when the write is refused, with whatever was thrown, and the
   * field's own fallback has not copied the value either. By then the value
   * is selected and the field says so — see `selectedLabel` — so this is for
   * an app that wants to say more, in a snackbar say.
   *
   * Takes the error where `onCopied` takes the value, because the value is
   * the one thing the call site already has and the reason is the one thing
   * it does not. The two refusals throw differently: outside a secure
   * context `navigator.clipboard` is not there at all, and where the
   * permission is denied it is a `DOMException`.
   */
  onCopyFailed?: (error: unknown) => void
  /**
   * What is announced when the clipboard refused the write and the value has
   * been selected for the reader to copy themselves. The button keeps saying
   * `copyLabel`, since a label slot wide enough for this would double the
   * button's width at rest; the selection itself is what shows. Left out, it
   * is the phrase for it in the I18nProvider's locale — "Selected to copy"
   * in English.
   */
  selectedLabel?: string
  /** The text shown, and the text copied. */
  value: string
} & Omit<HTMLAttributes<HTMLDivElement>, 'children'>

/**
 * A value to be read and taken away — a repository URL, a token, a command.
 * It shows the value in the mono face and copies it on request, confirming
 * on the button itself.
 *
 * A write refused — outside a secure context, or where the permission is
 * denied — does not leave the reader with nothing. The field selects the
 * value and tries the older copy command, which some of those places still
 * allow; failing that, the selection is left ready for the keyboard's own
 * copy, the field announces so, and `onCopyFailed` is called. One click on
 * the value selects exactly the value too.
 */
function CopyField({
  copiedLabel,
  copyLabel,
  label,
  onCopied,
  onCopyFailed,
  selectedLabel,
  value,
  ...props
}: CopyFieldProps & RefAttributes<HTMLDivElement>) {
  const code = useRef<HTMLElement>(null)
  const generatedId = useId()
  const rootId = props.id ?? generatedId

  // With a label, the field is a group it names, and the button's name ends
  // with it: "Copy Repository URL", then "Copied Repository URL".
  const named =
    label === undefined
      ? undefined
      : { 'aria-label': label, id: rootId, role: 'group' }

  return (
    <div
      {...props}
      {...named}
      {...mergeStyles(stylex.props(styles.root), props)}
    >
      <span {...stylex.props(styles.value)}>
        <code
          dir="ltr"
          lang="en"
          ref={code}
          {...stylex.props(styles.valueText)}
        >
          {value}
        </code>
      </span>
      <CopyButton
        copiedLabel={copiedLabel}
        copyLabel={copyLabel}
        nameId={label === undefined ? undefined : rootId}
        onCopied={onCopied}
        onCopyFailed={onCopyFailed}
        selectedLabel={selectedLabel}
        selectTarget={code}
        value={value}
      />
    </div>
  )
}

export type { CopyFieldProps }

export default CopyField
