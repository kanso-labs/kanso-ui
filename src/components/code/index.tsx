'use client'

import type { HTMLAttributes, ReactNode, RefAttributes, RefObject } from 'react'

import * as stylex from '@stylexjs/stylex'
import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react'

import type { RenderComponentProps } from '../../render/useRender'

import { CopyButton } from '../../copy'
import { warnOnce } from '../../deprecation'
import { useMessages } from '../../i18n'
import { useRender } from '../../render/useRender'
import { focus } from '../../styles/focus'
import { mergeStyles } from '../../styles/merge'
import {
  colors,
  radii,
  spacing,
  typography,
} from '../../tokens/design.tokens.stylex'

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records.
const FORCED_COLORS = '@media (forced-colors: active)'

// Sized in em rather than px, so a fragment of code takes the scale of
// whatever it interrupts. A mono face at the same nominal size as the prose
// around it reads a little larger — its glyphs are wider and its x-height
// taller — so 0.875em is what makes the two look level rather than what makes
// them measure the same.
//
// No background. The mono face against the serif and sans faces the rest of
// the system uses is already an unmistakable signal, and a tint here would
// introduce a second surface inside Card and Sheet, competing with the
// hierarchy those already establish. A call site wanting one can wrap this.
//
// No Material Design page draws inline code. What it follows is the type it
// interrupts: the role and the colour of the prose around it, at the ratio
// above, in the mono face the type tokens carry.
//
// The colour is inherited rather than set. A fixed on surface matched the
// prose only when the prose was on surface too: inside a muted or an error
// line it went dark mid-sentence, and on an inverse surface, a tooltip's or a
// snackbar's, it was on surface over inverse surface and could not be read.
// Whatever paints a surface around Code sets the colour that pairs with it,
// as CopyField does for its value.
//
// It is in English whatever the page's language, through `lang` on the
// element, as CopyField's value is. The mono stack names no face Windows
// ships ahead of the generic `monospace`, and Chromium resolves that generic
// by language: under Japanese it picked MS Gothic, which draws U+005C as a
// yen sign, and under Korean a face drawing it as a won sign, so a path
// showed one character and copied another. A Latin fragment gets a Latin
// face, and one with Japanese in it still draws, since the browser falls back
// character by character for what that face lacks. A call site's own `lang`
// wins, for a fragment that is in another language, in both forms: the block
// puts it on its `<code>` rather than on its root, so its caption stays in the
// page's language while its sample takes the one given.
const styles = stylex.create({
  base: {
    boxSizing: 'border-box',
    color: 'inherit',
    fontFamily: typography.fontFamilyMono,
    fontSize: '0.875em',
    // Identifiers that end up in code are often long and unbreakable by the
    // usual rules — a package path, a hash, a URL. `anywhere` lets one break
    // instead of pushing its container wider, and unlike `break-all` it only
    // does so when the line cannot otherwise fit.
    overflowWrap: 'anywhere',
  },
})

// The block form, `block`, is a sample to be read whole: a request, a
// response, a configuration file. No Material Design page draws one either,
// so it follows the nearest, the filled text field's container: a surface a
// step down from the page, the medium corner, and 12dp of padding above and
// below its text. Inline it takes the 16dp step rather than the 14 the
// product's artboards draw, which is off the spacing scale.
//
// The type is the mono face at 13dp on a 20dp line — the size the system
// gives its small mono figures, on body-medium's line, at body-medium's
// weight rather than the figures' medium, since a sample is read rather than
// glanced at. In the ink role the sunken surface pairs with, rather than
// inherited as the inline form's is: the block paints its own surface, so it
// sets the colour that reads on it.
//
// Its lines are kept as written and never wrap. A wrapped line in a request
// reads as two lines of code, so a line too long for the block scrolls
// sideways inside it instead. Only then does the block take a tab stop and a
// name, as a region, which is how a keyboard reaches what is past its edge;
// a block that fits is passed over by Tab like any other text.
//
// It is left to right whatever the page's direction, as CopyField's value
// is, since it is a literal: under a right-to-left page a path, a flag or a
// command would otherwise move its leading `/`, `--` or `$` to the other
// end. The caption above it keeps the page's direction.
//
// Under forced colours, which paint every background in `Canvas`, the
// surface is gone, so a 1px `CanvasText` border draws its edge instead.
const blockStyles = stylex.create({
  // The caption and its Copy sit above the surface rather than on it, so the
  // surface holds the sample and nothing else, and a selection inside it
  // never takes the caption with it.
  caption: {
    alignItems: 'center',
    boxSizing: 'border-box',
    display: 'flex',
    gap: spacing.sm,
    justifyContent: 'flex-end',
    minInlineSize: 0,
  },
  captionLabel: {
    color: colors.inkMuted,
    flexGrow: 1,
    fontFamily: typography.tLabelFont,
    fontSize: typography.tLabelSize,
    fontWeight: typography.tLabelWeight,
    letterSpacing: typography.tLabelTracking,
    lineHeight: typography.tLabelLineHeight,
    minInlineSize: 0,
    overflowWrap: 'anywhere',
  },
  // The `<code>` inside the `<pre>`. A block of its own, as wide as its
  // longest line and never narrower than the surface, so the observer below
  // sees it change size when the text does: an inline box reports nothing.
  code: {
    boxSizing: 'border-box',
    display: 'block',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    inlineSize: 'max-content',
    minInlineSize: '100%',
  },
  pre: {
    backgroundColor: colors.surfaceSunken,
    borderColor: { default: null, [FORCED_COLORS]: 'CanvasText' },
    borderRadius: radii.md,
    borderStyle: { default: 'none', [FORCED_COLORS]: 'solid' },
    borderWidth: '1px',
    boxSizing: 'border-box',
    color: colors.ink,
    fontFamily: typography.fontFamilyMono,
    fontSize: typography.tFigureSmallSize,
    fontVariantLigatures: 'none',
    fontWeight: typography.bodyMediumWeight,
    letterSpacing: 0,
    lineHeight: typography.bodyMediumLineHeight,
    margin: 0,
    overflowX: 'auto',
    paddingBlock: spacing.md,
    paddingInline: spacing.lg,
    textTransform: 'none',
    whiteSpace: 'pre',
  },
  root: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.xs,
    minInlineSize: 0,
  },
})

/** The block form: a sample of its own, on a surface, kept as written. */
type CodeBlockProps = {
  /**
   * What the region is called while its lines run past its edge and a
   * keyboard can scroll it. Left out, it is `label`, and without one the
   * phrase for it in the I18nProvider's locale — "Code sample" in English.
   */
  'aria-label'?: string
  /**
   * Renders the block form: a `<pre>` on its own surface. Written as the bare
   * attribute or `block={true}`, a literal: the props are a union on it, so a
   * `boolean` variable does not compile, since nothing could tell which
   * form's props apply. A call site choosing at run time renders one form or
   * the other.
   */
  block: true
  /** The sample, with its line breaks and its runs of spaces as written. */
  children?: ReactNode
  /**
   * What the Copy button says once the sample is copied, and what is
   * announced. Left out, it is "Copied" in the I18nProvider's locale.
   */
  copiedLabel?: string
  /**
   * Draws a Copy button above the block, at its trailing end, which copies
   * the sample's text and confirms on itself, as CopyField's does. Give the
   * block a `label` with it: the label joins the button's name, "Copy curl",
   * and without one every block's button is "Copy", which a page of samples
   * cannot tell apart.
   */
  copyable?: boolean
  /** What the Copy button says at rest. Left out, it is "Copy". */
  copyLabel?: string
  /**
   * A caption above the block, such as the language or the tool —
   * "curl", "JSON". It names the region and joins the Copy button's name,
   * so a screen reader hears "Copy curl" and tells one block's button from
   * another's.
   */
  label?: string
  /** Called with the sample's text after it reaches the clipboard. */
  onCopied?: (value: string) => void
  /**
   * Called when the clipboard refuses the write and the fallback has not
   * copied it either. The sample is selected by then, for the reader to copy
   * themselves.
   */
  onCopyFailed?: (error: unknown) => void
  render?: never
  /**
   * What is announced when the clipboard refused the write and the sample
   * has been selected instead. Left out, it is "Selected to copy".
   */
  selectedLabel?: string
} & Omit<HTMLAttributes<HTMLDivElement>, 'aria-label' | 'children'> &
  RefAttributes<HTMLDivElement>

/** The inline form: a `<code>` in the run of the text around it. */
type CodeInlineProps = RenderComponentProps<'code'> & {
  block?: false
  copiedLabel?: never
  copyable?: never
  copyLabel?: never
  label?: never
  onCopied?: never
  onCopyFailed?: never
  selectedLabel?: never
}

type CodeProps = CodeBlockProps | CodeInlineProps

/**
 * A fragment of code, a path, or an identifier set in the mono face. It
 * renders a `<code>` and takes its scale from the text around it.
 *
 * With `block`, it is a sample of its own — a request, a response, a file —
 * on a sunken surface, its lines kept as written. A line too long for it
 * scrolls sideways rather than wrapping, and the block is then a named
 * region a keyboard can reach. `label` puts a caption above it and
 * `copyable` a Copy button beside the caption.
 *
 * ```tsx
 * <Code block copyable label="curl">
 *   {sample}
 * </Code>
 * ```
 */
function Code(props: CodeProps) {
  if (props.block === true) {
    return <CodeBlock {...props} />
  }
  return <CodeInline {...props} />
}

function CodeBlock({
  'aria-label': ariaLabel,
  block: _block,
  children,
  copiedLabel,
  copyable = false,
  copyLabel,
  label,
  lang = 'en',
  onCopied,
  onCopyFailed,
  render: _render,
  selectedLabel,
  ...props
}: CodeBlockProps) {
  const messages = useMessages()
  const pre = useRef<HTMLPreElement>(null)
  const code = useRef<HTMLElement>(null)
  const labelId = useId()
  const overflows = useOverflows(pre, code)

  // Named only while it scrolls: a name on a `<pre>` without a role is one
  // nothing reads, and a region around every sample on a page is noise.
  const region = overflows
    ? {
        'aria-label':
          ariaLabel ?? (label === undefined ? messages.codeSample : undefined),
        'aria-labelledby':
          ariaLabel === undefined && label !== undefined ? labelId : undefined,
        role: 'region',
        tabIndex: 0,
      }
    : undefined

  // Plain text is copied as it is; anything else, highlighted spans say, as
  // the text it renders, read when the button is pressed.
  const readCode = useCallback(() => code.current?.textContent ?? '', [])
  const value = typeof children === 'string' ? children : readCode

  return (
    <div {...props} {...mergeStyles(stylex.props(blockStyles.root), props)}>
      {label !== undefined || copyable ? (
        <div {...stylex.props(blockStyles.caption)}>
          {label === undefined ? null : (
            <span id={labelId} {...stylex.props(blockStyles.captionLabel)}>
              {label}
            </span>
          )}
          {copyable ? (
            <CopyButton
              copiedLabel={copiedLabel}
              copyLabel={copyLabel}
              nameId={label === undefined ? undefined : labelId}
              onCopied={onCopied}
              onCopyFailed={onCopyFailed}
              selectedLabel={selectedLabel}
              selectTarget={code}
              value={value}
            />
          ) : null}
        </div>
      ) : null}
      <pre
        dir="ltr"
        ref={pre}
        {...region}
        {...stylex.props(blockStyles.pre, focus.kansoRingInset)}
      >
        <code
          dir="ltr"
          lang={lang}
          ref={code}
          {...stylex.props(blockStyles.code)}
        >
          {children}
        </code>
      </pre>
    </div>
  )
}

// The block form's props, which the types refuse on inline code. A caller the
// types do not reach — plain JavaScript, or a cast — would otherwise spread
// them onto the `<code>`, where React warns about each as an attribute it does
// not know, so they are dropped here and the call site told once.
const BLOCK_ONLY = [
  'copiedLabel',
  'copyable',
  'copyLabel',
  'label',
  'onCopied',
  'onCopyFailed',
  'selectedLabel',
] as const

function CodeInline(allProps: CodeInlineProps) {
  const {
    block: _block,
    copiedLabel: _copiedLabel,
    copyable: _copyable,
    copyLabel: _copyLabel,
    label: _label,
    onCopied: _onCopied,
    onCopyFailed: _onCopyFailed,
    render,
    selectedLabel: _selectedLabel,
    ...props
  } = allProps
  warnBlockOnly(allProps)
  return useRender({
    defaultTagName: 'code',
    props: {
      lang: 'en',
      ...props,
      ...mergeStyles(stylex.props(styles.base), props),
    },
    render,
  })
}

/**
 * Whether the `<pre>`'s text runs past its edge, kept current as either the
 * block or its text changes size. Measured by an observer rather than on
 * render, since the width the block is given is the layout's, and nothing
 * the component renders says what it will be.
 */
function useOverflows(
  pre: RefObject<HTMLElement | null>,
  code: RefObject<HTMLElement | null>,
) {
  const [overflows, setOverflows] = useState(false)

  // A layout effect, so a block that overflows from the start is a region
  // with a tab stop before it is first painted, rather than a frame later
  // when the observer first reports: a check run in between found a
  // scrollable box no keyboard could reach.
  useLayoutEffect(() => {
    const outer = pre.current
    const inner = code.current
    if (outer === null || inner === null) {
      return undefined
    }
    const measure = () => {
      setOverflows(outer.scrollWidth > outer.clientWidth)
    }
    measure()
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    if (observer !== null) {
      observer.observe(outer)
      observer.observe(inner)
    }
    return () => {
      observer?.disconnect()
    }
  }, [code, pre])

  return overflows
}

// Read as loose props, since the types say these are never given.
function warnBlockOnly(
  props: Readonly<Partial<Record<(typeof BLOCK_ONLY)[number], unknown>>>,
) {
  for (const name of BLOCK_ONLY) {
    if (props[name] !== undefined) {
      warnOnce(
        `Code:${name}`,
        `Code's ${name} belongs to the block form, so inline Code ignores it; add block to draw a sample with it`,
      )
    }
  }
}

export type { CodeBlockProps, CodeInlineProps, CodeProps }

export default Code
