// Reading the compiled stylesheet, for a test that has to know what a media
// query the runner cannot turn on does to an element. Shared by every file
// that asks, so there is one walk rather than a copy per file drifting from
// the rest. Kept out of coverage with the tests themselves, since it is
// theirs rather than the library's.
//
// Why a walk rather than the query itself: Chromium exposes forced colours
// and reduced motion through CDP's `Emulation.setEmulatedMedia` alone, a
// page-level command while Vitest runs every test file as an iframe inside
// one shared page. Two files driving it write one setting, and the send waits
// on whatever the whole page is doing — see AGENTS.md, "Media queries a test
// cannot set". What a walk proves is that the rule is written and that the
// element carries the class it is written against; that the browser then
// applies it is the same thing `getComputedStyle` cannot prove either.

/** A rule reaching an element, as `rulesReaching` reports it. */
interface ReachingRule {
  /** Whether the rule sits inside the query the walk took as holding. */
  held: boolean
  /**
   * The trailing pseudo-class of the selector that reached the element,
   * `focus-within` for `.abc.abc:focus-within`, and `''` for none.
   */
  pseudo: string
  /**
   * The pseudo-element the selector names, `after` for `.abc.abc::after`,
   * and `''` for none. Such a rule styles a box drawn for the element rather
   * than the element itself, which `pseudo` alone does not say.
   */
  pseudoElement: string
  /**
   * Every selector in the rule's list that reaches the element, whole —
   * `.abc.abc:active:has(button:active)`. `pseudo` and `pseudoElement` read
   * the first of them, and only its first pseudo-class, so two selectors
   * that differ only after that, and a second selector sharing the rule,
   * are told apart here alone.
   */
  selectors: string[]
  /** The rule's own declarations. */
  style: CSSStyleDeclaration
}

/**
 * Every declaration reaching `element` from inside the query `holding` names,
 * keyed by property, with the pseudo-class appended where a rule reaches it
 * through one: `outline-style:focus-within`. Where two set one key the later
 * wins.
 *
 * The element's own box by default; name `pseudoElement`, `after` for
 * `::after`, to read the box drawn for it instead. A rule styling a
 * pseudo-element used to be read as the element's own, since its selector
 * still carries the element's class.
 */
function declarationsHeld(
  element: Element,
  holding: string,
  pseudoElement = '',
) {
  const found = new Map<string, string>()

  for (const rule of rulesReaching(element, { holding })) {
    if (!rule.held || rule.pseudoElement !== pseudoElement) {
      continue
    }
    const { pseudo, style } = rule

    for (const property of style) {
      found.set(
        pseudo === '' ? property : `${property}:${pseudo}`,
        style.getPropertyValue(property),
      )
    }
  }

  return found
}

/**
 * A computed comma list's entries, split on the commas between them rather
 * than the ones inside a function's parentheses: `cubic-bezier(0.2, 0, 0, 1)`
 * is one entry.
 */
function entriesOf(list: string) {
  return list.split(/,(?![^(]*\))/u).map((entry) => entry.trim())
}

/**
 * What `property` rests at on `element`, and what
 * `@media (prefers-reduced-motion: reduce)` gives it — the pair a test of a
 * transition or an animation pins together, since a duration of `0s` in both
 * is a transition nobody wrote rather than a query doing its job.
 *
 * The element's own box by default; name `pseudoElement`, `before` for
 * `::before`, to read the box drawn for it instead, as `declarationsHeld`
 * does.
 */
function reducedMotionOf(
  element: Element,
  property: string,
  pseudoElement = '',
) {
  const rules = rulesReaching(element, {
    holding: 'prefers-reduced-motion: reduce',
  }).filter((rule) => rule.pseudoElement === pseudoElement)

  return {
    reduced: valueIn(
      rules.filter((rule) => rule.held),
      property,
    ),
    resting: valueIn(
      rules.filter((rule) => !rule.held),
      property,
    ),
  }
}

/**
 * Every style rule that reaches `element`, in the order the stylesheet
 * applies them, so where two reach the same property the later one wins, as
 * it does in the page.
 *
 * `holding` names the one media query taken as true whatever the page says —
 * `'forced-colors: active'`, `'prefers-reduced-motion: reduce'` — and a rule
 * inside it comes back marked `held`. Any other query a rule sits inside is
 * asked of the page as it stands, so a rule keyed on a breakpoint reaches the
 * element only at the widths it names, and a test sets the viewport to read
 * one side of it. Every other grouping rule, the cascade layers StyleX writes
 * into among them, is walked into as it is.
 *
 * A rule reaches the element through any one of its selectors. StyleX gives
 * each declaration a class of its own, repeated to raise specificity, but two
 * modules writing the same declaration share one rule —
 * `.abc.abc:focus-within, .def.def:focus` — so reading only the first
 * selector would miss the element whichever module lost that race.
 */
function rulesReaching(
  element: Element,
  { holding }: { holding?: string } = {},
): ReachingRule[] {
  const found: ReachingRule[] = []

  for (const sheet of document.styleSheets) {
    walk([...sheet.cssRules], false)
  }

  return found

  function walk(rules: CSSRule[], held: boolean) {
    for (const rule of rules) {
      if (rule instanceof CSSMediaRule) {
        const isHolding =
          holding !== undefined && rule.conditionText.includes(holding)

        if (isHolding || matchMedia(rule.conditionText).matches) {
          walk([...rule.cssRules], held || isHolding)
        }
        continue
      }

      // Not a style rule, which is a grouping rule itself in a browser
      // whose style rules hold others, as Firefox's do.
      if (rule instanceof CSSGroupingRule && !(rule instanceof CSSStyleRule)) {
        walk([...rule.cssRules], held)
        continue
      }

      if (!(rule instanceof CSSStyleRule)) {
        continue
      }

      const selectors = rule.selectorText
        .split(',')
        .map((selectorText) => selectorText.trim())
        .filter((selectorText) => {
          const [selector] = selectorText.split(':', 1)
          const className = selector.split('.').find(Boolean)
          return (
            className !== undefined && element.classList.contains(className)
          )
        })

      if (selectors.length === 0) {
        continue
      }

      const [first] = selectors
      const [, pseudo = ''] = first.split(':', 2)
      const pseudoElement = /::([\w-]+)/u.exec(first)?.[1] ?? ''
      found.push({ held, pseudo, pseudoElement, selectors, style: rule.style })
    }
  }
}

/**
 * An element's transition as the page computes it, as three lists — the
 * properties, their durations and their curves — so a test can hold them to
 * one length. A list shorter than the properties repeats from its start, so a
 * single duration silently reaches every property, including one added after
 * it was written. Not a walk, since nothing here is behind a query; it sits
 * beside `reducedMotionOf` because the two are read together.
 */
function transitionOf(element: Element) {
  const computed = getComputedStyle(element)

  return {
    durations: entriesOf(computed.transitionDuration),
    easings: entriesOf(computed.transitionTimingFunction),
    properties: entriesOf(computed.transitionProperty),
  }
}

/**
 * The value the last of `rules` to set `property` gives it, which is the one
 * the page applies, or `undefined` where none does.
 */
function valueIn(rules: readonly ReachingRule[], property: string) {
  let value: string | undefined

  for (const rule of rules) {
    const declared = rule.style.getPropertyValue(property)

    if (declared !== '') {
      value = declared
    }
  }

  return value
}

export type { ReachingRule }

export {
  declarationsHeld,
  entriesOf,
  reducedMotionOf,
  rulesReaching,
  transitionOf,
  valueIn,
}
