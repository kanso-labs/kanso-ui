'use client'

import type { HTMLAttributes, ReactElement, RefAttributes } from 'react'

import * as stylex from '@stylexjs/stylex'
import { useCollator } from 'react-aria'

import { mergeStyles } from '../../styles/merge'
import { colors, radii } from '../../tokens/design.tokens.stylex'

// The term a person searched for, marked wherever it occurs in a result's
// text. Kanso's search results draw it, and no Material Design page carries
// one: the nearest is a search view's list, whose text this sits inside, so
// the part draws only the mark and takes every other property of its type
// from the text around it.
//
// It is a part of its own rather than a `query` prop on Text and ListItem.
// Both take nodes rather than strings, so a prop on them would either walk
// whatever they hold or apply to strings alone and do nothing for the rest,
// and one part reaches every place a result's text lands — a ListItem's
// headline and supporting line, a table cell, a link — where a prop would
// have to be added to each of them in turn.
//
// **Matching is the locale's.** Through `Intl.Collator` in the
// I18nProvider's locale, at `sensitivity: 'base'`, so case and accents are
// ignored and a locale that keeps two letters apart keeps them apart: "cafe"
// marks "Café". The text is compared as it stands, window by window, so what
// is marked is the text as written, with nothing rewritten and no offset
// mapped back from a changed copy. A window is counted in clusters — see
// `CLUSTER` — so a decomposed "Café" is four, as the composed one is, and a
// mark never splits an emoji or a letter from its accents. One a cluster
// longer and one shorter are tried too, which takes in a soft hyphen or
// another character the collator ignores, and "ß" against "ss"; a text more
// than one cluster off is not matched, so two ß, two soft hyphens or a
// three-letter ligature such as "ﬃ" against its letters are missed. The
// query is split at white space and each term marked wherever it occurs.
// After a match the scan goes on past it, so one term's own overlapping
// repeats mark the first: "ana" in "banana" marks the first "ana". Different
// terms that meet or overlap are drawn as one mark.
//
// **The mark is drawn, never read.** It is a `<mark>` made presentational, so
// a screen reader that would announce "highlight" around it reads the text
// alone, once, with no pause inside a word. The person typed the term, so
// hearing where it fell adds nothing they do not know.
//
// **The cue does not rest on colour.** The mark is the accent's soft fill
// with its text on it, and a thin underline in the text's own colour, 1px
// thick and 2px below the baseline, so a run is told apart where its fill
// cannot be seen: in grey, or against a ground near the fill. The underline
// rests on neither colour nor the font, where a heavier weight is no cue at
// 700 and above or in a font with no heavier face, and it keeps the weight of
// the text around it, so nothing reflows as the query changes. The fill is
// not held to 3:1 against the page — it is the soft accent by design — and
// the text on it is held to 4.5:1. Its 4px corners and 1px of inline room are
// cloned across a line break, so a mark that wraps is two marks rather than
// one cut open. Under forced colours it takes `Mark` and `MarkText`, the
// system's own pair for highlighted text; the underline draws in `MarkText`,
// so a light forced theme, where `Mark` is near the page, keeps a cue.

const FORCED_COLORS = '@media (forced-colors: active)'

// What carries a cluster on past its first character: a combining mark,
// which takes in variation selectors and a keycap's enclosing square; an
// emoji's skin-tone modifier (U+1F3FB–1F3FF); a tag character, as a
// subdivision flag spells its region in (U+E0020–E007F); a zero-width joiner
// with the character it joins; and a conjoining Hangul vowel or final
// (U+1160–11FF, U+D7B0–D7FF), so a decomposed syllable is one cluster as the
// composed one is.
const CONTINUES = String.raw`(?:\p{M}|[\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}\u1160-\u11FF\uD7B0-\uD7FF]|\u200D\P{M})`

// The text's user-perceived characters, near enough for a search mark: a
// pair of regional indicators, which is one flag, or a character with what
// carries on from it, or marks with nothing before them. Written out rather
// than taken from `Intl.Segmenter`, which Hermes lacks, so React Native's copy
// keeps the same clusters; the ranges stand in for `\p{RI}` and
// `\p{Emoji_Modifier}` for the same reason.
const CLUSTER = new RegExp(
  String.raw`[\u{1F1E6}-\u{1F1FF}]{2}${CONTINUES}*|\P{M}${CONTINUES}*|\p{M}${CONTINUES}*`,
  'gu',
)

const WHITE_SPACE = /\s+/u

const styles = stylex.create({
  mark: {
    backgroundColor: { default: colors.accentSoft, [FORCED_COLORS]: 'Mark' },
    borderRadius: radii.kansoXs,
    boxDecorationBreak: 'clone',
    boxSizing: 'border-box',
    color: { default: colors.onAccentSoft, [FORCED_COLORS]: 'MarkText' },
    forcedColorAdjust: 'none',
    paddingInline: '1px',
    textDecorationColor: 'currentColor',
    textDecorationLine: 'underline',
    textDecorationThickness: '1px',
    textUnderlineOffset: '2px',
  },
  root: {
    boxSizing: 'border-box',
  },
})

/**
 * A {@link Highlight}'s props: the text and the query, beside a `<span>`'s
 * own attributes, which land on its root.
 */
type HighlightProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children'> & {
  /**
   * The text to draw. A string, so the matches can be found and marked
   * inside it.
   */
  children: string
  /**
   * What the person typed. Split at white space into terms, each marked
   * wherever it occurs, ignoring case and accents in the I18nProvider's
   * locale. An empty query draws the text alone.
   */
  query: string
}

/** The offsets each cluster of `text` starts and ends at, in UTF-16. */
function clustersOf(text: string) {
  return [...text.matchAll(CLUSTER)].map((match) => ({
    end: match.index + match[0].length,
    start: match.index,
  }))
}

/**
 * Draws a result's text with the searched-for term marked inside it.
 *
 * ```tsx
 * <ListItem supporting={<Highlight query={query}>{note}</Highlight>}>
 *   <Highlight query={query}>{title}</Highlight>
 * </ListItem>
 * ```
 *
 * It takes its type from the text around it and draws only the mark: the
 * accent's soft fill and a thin underline, at the weight of the text around
 * it. Matching ignores case and accents through the locale, so "cafe" marks
 * "Café", and a screen reader reads the text alone, with nothing added around
 * the term. It scans the whole text on each render, so it is meant for short
 * text, such as a result's title and supporting line.
 *
 * The name is shared with the CSS Custom Highlight API's global `Highlight`,
 * which an import shadows: in a module that also uses that API, import this
 * one under another name.
 *
 * The call site's `className` and `style` land on the root `<span>`.
 */
function Highlight({
  children,
  query,
  ...props
}: HighlightProps & RefAttributes<HTMLSpanElement>): ReactElement {
  const collator = useCollator({ sensitivity: 'base', usage: 'search' })
  const ranges = matchesOf(children, query, collator)
  const parts: (ReactElement | string)[] = []
  let at = 0
  for (const [start, end] of ranges) {
    if (start > at) {
      parts.push(children.slice(at, start))
    }
    parts.push(
      <mark key={start} role="presentation" {...stylex.props(styles.mark)}>
        {children.slice(start, end)}
      </mark>,
    )
    at = end
  }
  if (at < children.length) {
    parts.push(children.slice(at))
  }

  return (
    <span {...props} {...mergeStyles(stylex.props(styles.root), props)}>
      {parts}
    </span>
  )
}

/**
 * Where any of the query's terms occurs in `text`, as sorted, separate
 * `[start, end)` offsets, with terms that meet or overlap joined into one.
 */
function matchesOf(text: string, query: string, collator: Intl.Collator) {
  const terms = query.split(WHITE_SPACE).filter((term) => term !== '')
  if (terms.length === 0 || text === '') {
    return []
  }
  const clusters = clustersOf(text)
  const found: [number, number][] = []
  for (const term of terms) {
    const size = clustersOf(term).length
    // The term's own length first, then one longer and one shorter.
    const sizes = [size, size + 1, size - 1].filter((length) => length > 0)
    let index = 0
    while (index < clusters.length) {
      const length = sizes.find(
        (candidate) =>
          index + candidate <= clusters.length &&
          collator.compare(
            text.slice(
              clusters[index].start,
              clusters[index + candidate - 1].end,
            ),
            term,
          ) === 0,
      )
      if (length === undefined) {
        index += 1
      } else {
        found.push([clusters[index].start, clusters[index + length - 1].end])
        index += length
      }
    }
  }
  found.sort((one, two) => one[0] - two[0])
  const joined: [number, number][] = []
  for (const [start, end] of found) {
    const last = joined.at(-1)
    if (last !== undefined && start <= last[1]) {
      last[1] = Math.max(last[1], end)
    } else {
      joined.push([start, end])
    }
  }
  return joined
}

export type { HighlightProps }

export default Highlight
