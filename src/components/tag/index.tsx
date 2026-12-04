'use client'

import type { ReactNode } from 'react'

import * as stylex from '@stylexjs/stylex'

import type { RenderComponentProps } from '../../render/useRender'

import { warnDeprecated } from '../../deprecation'
import { useRender } from '../../render/useRender'
import { mergeStyles } from '../../styles/merge'
import {
  colors,
  radii,
  sizing,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'

// A tag states something about what it sits beside — a status, a count, an
// attribute — and is never itself the thing you press. That is the whole line
// between this and Chip: a chip is a two-state button announcing itself
// through `aria-pressed`, so reaching for one to render a read-only label
// puts a control in the accessibility tree that nothing can operate.
//
// It is Kanso's status pill, the word form of its Badge page: a 26px pill,
// 10px either side of one to three words at 12/16 and weight 700, with an
// optional 16px icon before them, tucked 2px into the padding. The page's
// 26px and 10px are its own, between the sizing and spacing scales' steps.
// It has no hover, focus or pressed state: it changes with the data, and
// each state is a different word, so colour is never the only cue.
//
// Tabular figures are unconditional, for the same reason Currency sets them:
// a column of tags holding times or counts wobbles on proportional digits.
// Text that carries no digits is unaffected.
//
// The tones follow the Badge page's names. `accent` is the solid product
// colour, which Kanso keeps for the one thing happening now, and
// `accent-soft` its quiet container. Avatar's page names its soft fill
// `accent`, so the same word draws differently on the two components.
//
// Material Design's `primary` tone and `outlined` variant are deprecated.
// They draw the `accent-soft` tone and the filled tag, and say so once in
// development.
//
// Under forced colours the fill is dropped for `Canvas`, so the pill draws a
// `CanvasText` border in its place, and takes the mode's colours even inside
// something that opts out of them. A selected Table or List row does, to keep
// its `Highlight`, and the property inherits, so a tag there kept its theme
// container on the row's `Highlight`. Handed back, it is drawn as a tag
// anywhere else in the mode is.
const FORCED_COLORS = '@media (forced-colors: active)'

const styles = stylex.create({
  base: {
    alignItems: 'center',
    borderColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderRadius: radii.kansoPill,
    borderStyle: { default: null, [FORCED_COLORS]: 'solid' },
    borderWidth: { default: 0, [FORCED_COLORS]: '1px' },
    boxSizing: 'border-box',
    display: 'inline-flex',
    flexShrink: 0,
    fontFamily: typography.fontFamilyPlain,
    fontSize: typography.tCaptionSize,
    fontVariantNumeric: 'tabular-nums',
    fontWeight: typography.weightBold,
    forcedColorAdjust: { default: null, [FORCED_COLORS]: 'auto' },
    gap: spacing.kansoXs,
    letterSpacing: 0,
    lineHeight: typography.tCaptionLineHeight,
    minBlockSize: '26px',
    paddingInline: '10px',
    // A tag labels something else, so it should not be the element that
    // decides a row can wrap. A state broken across two lines is
    // unreadable.
    whiteSpace: 'nowrap',
  },
  // The icon's slot, at Kanso's small icon size. `fontSize` as well as the
  // box, so a glyph drawn in `em` or an icon font lands at the size an SVG
  // does. Its colour is the tag's.
  icon: {
    alignItems: 'center',
    blockSize: sizing.kansoIconSm,
    display: 'inline-flex',
    flexShrink: 0,
    fontSize: sizing.kansoIconSm,
    inlineSize: sizing.kansoIconSm,
    justifyContent: 'center',
    marginInlineStart: '-2px',
  },
})

// Each tone is a soft container under its own on-colour, apart from two:
// `neutral`, the plain `container` under `ink`, which states without
// ranking, and `accent`, the product colour itself under `on-accent`. `positive` and `negative` are the pair Currency and Figure use;
// `caution` is late or needs attention; `critical` is for errors alone, so
// money over budget, `negative`, never reads as a broken field.
const tones = stylex.create({
  accent: {
    backgroundColor: colors.accent,
    color: colors.onAccent,
  },
  'accent-soft': {
    backgroundColor: colors.accentSoft,
    color: colors.onAccentSoft,
  },
  caution: {
    backgroundColor: colors.cautionSoft,
    color: colors.onCautionSoft,
  },
  critical: {
    backgroundColor: colors.criticalSoft,
    color: colors.onCriticalSoft,
  },
  negative: {
    backgroundColor: colors.negativeSoft,
    color: colors.onNegativeSoft,
  },
  neutral: {
    backgroundColor: colors.container,
    color: colors.ink,
  },
  positive: {
    backgroundColor: colors.positiveSoft,
    color: colors.onPositiveSoft,
  },
})

type TagProps = {
  /**
   * An icon before the words, which the words already say: hidden from
   * assistive technology.
   */
  icon?: ReactNode
  /**
   * Which state the tag names. `neutral` states without ranking — an
   * attribute; `accent` spends the product colour, and is for "Now" alone;
   * `accent-soft` is its quiet fill, for what comes next; `positive` is
   * done, or money coming in; `caution` is late, or needs attention;
   * `negative` is money over budget; `critical` is an error.
   *
   * Avatar's `accent` is drawn soft, as its own page names it: the soft
   * tag is `accent-soft` here.
   *
   * `primary` is deprecated, draws `accent-soft`, and warns once in
   * development.
   * @default 'neutral'
   */
  tone?: TagTone
  /**
   * Kanso's tag is filled, so `outlined` draws the filled tag and warns once
   * in development.
   * @default 'filled'
   * @deprecated Leave `variant` out: the tag is filled.
   */
  variant?: TagVariant
} & RenderComponentProps<'span'>

type TagTone =
  | 'accent'
  | 'accent-soft'
  | 'caution'
  | 'critical'
  | 'negative'
  | 'neutral'
  | 'positive'
  | 'primary'

type TagVariant = 'filled' | 'outlined'

/**
 * A short, read-only label attached to something else, Kanso's status pill:
 * "Done", "Late", "Label". It renders a `<span>` with no role
 * and no tab stop, so put it after the title it describes, which is the
 * order a screen reader reads them in. For a label that can be selected,
 * reach for Chip; for a count on an icon, Badge.
 *
 * ```tsx
 * <Tag icon={<ScheduleIcon />} tone="caution">
 *   Late
 * </Tag>
 * ```
 */
function Tag({
  children,
  icon,
  render,
  tone = 'neutral',
  // oxlint-disable-next-line typescript/no-deprecated -- read only to warn that it is deprecated
  variant = 'filled',
  ...props
}: TagProps) {
  if (tone === 'primary') {
    warnDeprecated('Tag', 'tone="primary"', 'Use tone="accent-soft"')
  }
  if (variant === 'outlined') {
    warnDeprecated(
      'Tag',
      'variant="outlined"',
      'Leave variant out: the tag is filled',
    )
  }

  return useRender({
    defaultTagName: 'span',
    props: {
      ...props,
      ...mergeStyles(
        stylex.props(
          styles.base,
          tones[tone === 'primary' ? 'accent-soft' : tone],
        ),
        props,
      ),
      children: (
        <>
          {icon === undefined || icon === null ? null : (
            <span aria-hidden {...stylex.props(styles.icon)}>
              {icon}
            </span>
          )}
          {children}
        </>
      ),
    },
    render,
  })
}

export type { TagProps, TagTone, TagVariant }

export default Tag
