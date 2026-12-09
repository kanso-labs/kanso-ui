'use client'

import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'
import { createElement } from 'react'

import type { ButtonStyles } from '../../button/context'
import type { RenderComponentProps } from '../../render/useRender'

import { ButtonStylesContext } from '../../button/context'
import { warnDeprecated } from '../../deprecation'
import { CheckGlyph } from '../../glyphs'
import { hasContent } from '../../render/content'
import { useRender } from '../../render/useRender'
import { rowStyles } from '../../row/styles'
import { mergeStyles } from '../../styles/merge'
import {
  colors,
  radii,
  sizing,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'
import Button from '../button'
import StatusMark from '../status-mark'

// Kanso's empty state: what a list or a screen draws when it has nothing in
// it, in plain words with one next step. Kanso draws two of the four layouts
// here; the two row layouts are the library's own, in Kanso's colours.
//
// - **`first`**, a list or a screen with nothing in it yet: Kanso's column,
//   centred, 32px above and below and 20px at the sides, its parts 12px
//   apart. The picture is the four status marks in their outlined `next`
//   state, circle, pill, diamond and square, at their large size, 8px more
//   above the title; Kanso uses no illustration. The title is in the voice
//   face at 22/28 and weight 300, the line in `ink-muted` at 15/22 and at
//   most 320px wide, and the one action the `accent` Button at 48px.
// - **`status`**, a screen that cannot show what it was opened for: the same
//   column, Kanso's "the reason and a retry button", with the action a
//   `tonal` Button. Kanso spends the accent on the one thing that needs the
//   person now, and a retry is not that: it is a way round what went wrong,
//   offered without asking for attention.
// - **`first` at `size="inline"`**, a section with nothing in it yet: the
//   icon in a 40px `container` circle and the line alone, in the lists
//   page's 72px row, drawn on src/row's styles as ListItem's row is.
// - **`done`**, a list some things were in and none are left: a 24px check
//   in `ink` and the line, in the 56px row, lined up where the rows were. No
//   title and no button: nothing is wrong. `detail` adds a second line under
//   it, in `ink-muted` at the body-small role, and the row grows to the 72px
//   two-line row ListItem's two-line row takes. It is inline content, so it
//   can hold a Link to what comes next.
//
// Each form's props are its own, so a part a layout does not draw, such as
// a title on `done`, does not compile. The marks are decorative and hidden
// from screen readers, the row's icon with them; the title says what is
// empty. `icon` on the two column layouts is deprecated, since the marks take
// its place: it still compiles, draws nothing, and warns in development.
//
// The title is a heading at `headingLevel`, 2 unless the app says otherwise:
// an empty state sits under the page's own title, the app bar's `<h1>`, and
// in a card it is an `h3`. The 320px measure is a literal: it bounds a line
// of reading rather than measuring anything a theme resizes.
//
// `size` takes `default` and `inline` rather than the library's size scale:
// it names a layout, a screen's or a section's row, not a step of a scale,
// and it is the name react-native-kanso-ui's EmptyState gives the same prop.
//
// An empty state is not announced when it replaces what was there, since one
// drawn on a screen's first render should not be. Where removing the last
// item or a failed load swaps one in, announce the change through a live
// region already on the page: one inserted with its words inside it is often
// not read at all.
//
// Under forced colours the row mark's fill is painted over, which leaves the
// glyph in the system's text colour on the page, as an icon is anywhere else;
// the status marks keep their own outlines there.

const styles = stylex.create({
  // The screen layouts: Kanso's centred column.
  block: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.kansoMd,
    paddingBlock: spacing.kanso3xl,
    paddingInline: spacing.kansoXl,
    textAlign: 'center',
  },
  // The 24px check a list done draws in `ink`.
  check: {
    blockSize: '24px',
    color: colors.ink,
    flexShrink: 0,
    inlineSize: '24px',
  },
  // The second line of a list done: body-small in `ink-muted`.
  detail: {
    boxSizing: 'border-box',
    color: colors.inkMuted,
    fontFamily: typography.tBodySmallFont,
    fontSize: typography.tBodySmallSize,
    fontWeight: typography.tBodySmallWeight,
    letterSpacing: typography.tBodySmallTracking,
    lineHeight: typography.tBodySmallLineHeight,
    margin: 0,
    overflowWrap: 'anywhere',
  },
  // A centred column sizes each line to its content, and a word with no break
  // in it — a file name, an address, a long compound — would otherwise run
  // past the container rather than breaking inside itself.
  fitted: {
    maxInlineSize: '100%',
    overflowWrap: 'anywhere',
  },
  // The 40px circle of a section's row, with its 20px glyph.
  inlineMark: {
    alignItems: 'center',
    backgroundColor: colors.container,
    blockSize: sizing.kansoControlMd,
    borderRadius: radii.kansoPill,
    boxSizing: 'border-box',
    color: colors.ink,
    display: 'flex',
    flexShrink: 0,
    fontSize: '20px',
    inlineSize: sizing.kansoControlMd,
    justifyContent: 'center',
  },
  // The line: 15/22 in `ink-muted`, as a paragraph.
  line: {
    boxSizing: 'border-box',
    color: colors.inkMuted,
    fontFamily: typography.tBodyFont,
    fontSize: typography.tBodySize,
    fontWeight: typography.tBodyWeight,
    letterSpacing: typography.tBodyTracking,
    lineHeight: '22px',
    margin: 0,
  },
  // The screen line's measure, and never wider than the room it is given.
  lineMeasure: {
    maxInlineSize: 'min(320px, 100%)',
  },
  // The four marks over the title, 12px apart, with 8px more below them.
  marks: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    gap: spacing.kansoMd,
    marginBlockEnd: spacing.kansoSm,
  },
  // The line beside a row's mark or check, taking the room left.
  rowLine: {
    flexGrow: 1,
    minInlineSize: 0,
  },
  // A list done's two lines, stacked in the room the line would take.
  rowLines: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    minInlineSize: 0,
  },
  // The title: Kanso's section style, in the voice face.
  title: {
    boxSizing: 'border-box',
    color: colors.ink,
    fontFamily: typography.tSectionFont,
    fontSize: typography.tSectionSize,
    fontWeight: typography.tSectionWeight,
    letterSpacing: typography.tSectionTracking,
    lineHeight: typography.tSectionLineHeight,
    margin: 0,
  },
})

const HEADINGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const

// The screen line's styles, one stable value rather than an array built at
// the prop.
const SCREEN_LINE = [styles.lineMeasure, styles.fitted]

// The four marks, in the order Kanso draws them.
const MARK_SHAPES = ['circle', 'pill', 'diamond', 'square'] as const

type EmptyStateAction = {
  /** Where the button leads, through the app's router. */
  href?: string
  /** What the button says. */
  label: string
  /** Run when the button is pressed. */
  onPress?: () => void
}

type EmptyStateBaseProps = Omit<
  RenderComponentProps<'div'>,
  'children' | 'title'
>

// Every prop any form takes, which the component reads once the form is
// known.
type EmptyStateFields = EmptyStateBaseProps &
  EmptyStateScreenParts & {
    detail?: ReactNode
    kind?: EmptyStateKind
    size?: EmptyStateSize
  }

type EmptyStateKind = 'done' | 'first' | 'status'

type EmptyStateProps = (
  | (EmptyStateScreenParts & {
      detail?: never
      /**
       * `first`, nothing there yet; `done`, nothing left; `status`, what
       * was opened cannot be shown.
       * @default 'first'
       */
      kind?: 'first' | 'status'
      /**
       * `inline` draws `first` as a 72dp row for a section, with a 40dp
       * mark and the line alone.
       * @default 'default'
       */
      size?: 'default'
    })
  | {
      action?: never
      description: ReactNode
      /**
       * A second line under `description`, in `ink-muted` at the body-small
       * role: what was just done, or where to go next. Phrasing content
       * only, since it is drawn in a `<p>`: words, a `Link`, emphasis, but
       * no `<div>` or list. The row grows to its 72px two-line height.
       */
      detail?: ReactNode
      headingLevel?: never
      icon?: never
      kind: 'done'
      size?: never
      title?: never
    }
  | {
      action?: never
      description: ReactNode
      detail?: never
      headingLevel?: never
      /**
       * The glyph in the row's 40px circle, `1em` square in `currentColor`,
       * drawn at 20px.
       */
      icon?: ReactNode
      kind?: 'first'
      size: 'inline'
      title?: never
    }
) &
  EmptyStateBaseProps

// The screen layouts' parts, which `first` and `status` share.
type EmptyStateScreenParts = {
  /**
   * The one button: the `accent` button for `first`, `tonal` for `status`.
   * Its label names the outcome with a verb. The row forms draw none.
   */
  action?: EmptyStateAction
  /**
   * The line saying what is empty, what is done, or what can be done about
   * it: inline content, since it is drawn as a paragraph. The row forms need
   * it, since it is all they say.
   */
  description?: ReactNode
  /**
   * Where the title sits in the page's outline, as one of the six heading
   * levels. A value outside the six that reaches it untyped falls back to 2.
   * @default 2
   */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6
  /**
   * Deprecated on these two layouts, and drawn nowhere: Kanso's empty state
   * shows the four status marks in place of an icon, and a development build
   * warns once. Remove it. The section's row, `size="inline"`, still draws
   * its icon. Not marked `@deprecated` in the types: tried, oxlint's
   * `typescript/no-deprecated` flagged that row's `icon` too, since the
   * union's members share the property.
   */
  icon?: ReactNode
  /** The title, a heading in the page's outline. The row forms draw none. */
  title?: ReactNode
}

type EmptyStateSize = 'default' | 'inline'

// Kanso's empty state sets its button at `size-control-lg`, 48px, a step
// Button's scale does not have: Button's `md` type and padding at 48px, with
// the round corner at rest that a press takes Button's pressed corner from,
// as SpotlightCard's actions are drawn.
const actionStyles = stylex.create({
  round: {
    borderRadius: `min(${radii.kansoPill}, calc(${sizing.kansoControlLg} / 2))`,
  },
  size: {
    minBlockSize: sizing.kansoControlLg,
  },
})

const ACTION_STYLES: ButtonStyles = (state) => [
  actionStyles.size,
  !state.isPressed && actionStyles.round,
]

// The one button, at Kanso's 48px, as a link where it has somewhere to go.
function ActionButton({
  action,
  variant,
}: {
  action: EmptyStateAction
  variant: 'accent' | 'tonal'
}) {
  return (
    <ButtonStylesContext value={ACTION_STYLES}>
      {action.href === undefined ? (
        <Button onPress={action.onPress} variant={variant}>
          {action.label}
        </Button>
      ) : (
        <Button href={action.href} onPress={action.onPress} variant={variant}>
          {action.label}
        </Button>
      )}
    </ButtonStylesContext>
  )
}

/**
 * What a screen, a list or a section draws when it has nothing to show.
 *
 * ```tsx
 * <EmptyState
 *   action={{ label: 'Label', onPress: add }}
 *   description="Supporting line"
 *   title="Headline"
 * />
 * ```
 *
 * `kind="first"` is a screen with nothing in it yet, `size="inline"` the
 * same for a section, `kind="done"` a list emptied, and `kind="status"` a
 * screen that cannot show what it was opened for. Draw it where the content
 * would be, under the screen's bar. The call site's `className` and `style`
 * land on its own element.
 */
function EmptyState(props: EmptyStateProps) {
  const fields: EmptyStateFields = props
  const {
    action,
    description,
    detail,
    headingLevel = 2,
    icon,
    kind = 'first',
    render,
    size = 'default',
    title,
    ...rest
  } = fields
  const status = kind === 'status'
  const inline = kind === 'first' && size === 'inline'
  const row = kind === 'done' || inline
  const twoLine = inline || (kind === 'done' && hasContent(detail))

  let children: ReactNode
  if (kind === 'done') {
    children = (
      <>
        <CheckGlyph {...stylex.props(styles.check)} />
        {!hasContent(detail) ? (
          <Line xstyle={styles.rowLine}>{description}</Line>
        ) : (
          <div {...stylex.props(styles.rowLines)}>
            <Line xstyle={styles.fitted}>{description}</Line>
            <p {...stylex.props(styles.detail)}>{detail}</p>
          </div>
        )}
      </>
    )
  } else if (inline) {
    children = (
      <>
        {!hasContent(icon) ? null : (
          <div aria-hidden="true" {...stylex.props(styles.inlineMark)}>
            {icon}
          </div>
        )}
        <Line xstyle={styles.rowLine}>{description}</Line>
      </>
    )
  } else {
    if (icon !== undefined) {
      warnDeprecated(
        'EmptyState',
        'icon',
        'Kanso draws the four status marks in its place, so remove it',
      )
    }
    children = (
      <>
        <div aria-hidden="true" {...stylex.props(styles.marks)}>
          {MARK_SHAPES.map((shape) => (
            <StatusMark key={shape} shape={shape} size="lg" state="next" />
          ))}
        </div>
        {!hasContent(title) ? null : (
          <Heading level={headingLevel}>{title}</Heading>
        )}
        {!hasContent(description) ? null : (
          <Line xstyle={SCREEN_LINE}>{description}</Line>
        )}
        {action === undefined ? null : (
          <ActionButton action={action} variant={status ? 'tonal' : 'accent'} />
        )}
      </>
    )
  }

  return useRender({
    defaultTagName: 'div',
    props: {
      ...rest,
      ...mergeStyles(
        stylex.props(
          row ? [rowStyles.base, rowStyles.list] : styles.block,
          twoLine && rowStyles.twoLine,
        ),
        rest,
      ),
      children,
    },
    render,
  })
}

// The title's element, looked up rather than interpolated into a tag name,
// for the reason AppBar's `heading` gives: a level outside the six falls back
// to the default rather than rendering a custom element.
function Heading({ children, level }: { children: ReactNode; level: number }) {
  const known = Number.isInteger(level) && level >= 1 && level <= 6
  return createElement(
    known ? HEADINGS[level - 1] : HEADINGS[1],
    stylex.props(styles.title, styles.fitted),
    children,
  )
}

// The line, 15/22 in `ink-muted`, as a paragraph.
function Line({
  children,
  xstyle,
}: {
  children: ReactNode
  xstyle: stylex.StyleXStyles
}) {
  return <p {...stylex.props(styles.line, xstyle)}>{children}</p>
}

export type {
  EmptyStateAction,
  EmptyStateKind,
  EmptyStateProps,
  EmptyStateSize,
}

export default EmptyState
