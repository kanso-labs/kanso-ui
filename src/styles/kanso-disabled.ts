import * as stylex from '@stylexjs/stylex'

import { colors, stateLayerOpacity } from '../tokens/design.tokens.stylex'

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

// Kanso's disabled content and container, `ink` at 38% and 12%, over whatever
// is behind it.
const CONTENT = `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContent} * 100%), transparent)`
const CONTAINER = `color-mix(in srgb, ${colors.ink} calc(${stateLayerOpacity.kansoDisabledContainer} * 100%), transparent)`

// Kanso's disabled colours, drawn once for every family that has moved to
// Kanso's look: the actions (Button, IconButton, Fab, Link, Breadcrumbs) and
// the selection controls (Checkbox, Switch, RadioGroup, Slider, Chip,
// SegmentedControl and the row and message they share), the inputs (every
// field drawn through src/field, and SearchField), and the content family
// (Card, ListItem and the List and Table rows). Each of them spelled
// the mix out, so a change to it was a dozen edits with nothing failing if
// one were missed.
//
// One style per property, and each holds the whole property, its
// forced-colours branch included. `stylex.props` merges by property, so a
// branch applied as a style of its own after a shared default would replace
// the default rather than add to it; the branch has to travel with it. That
// is also why a property here comes in more than one form: what the mode
// paints in place of the mix is the component's decision, written beside the
// style that applies it, and the forms are the ones the library draws.
//
// A component applies one of these right after the style it was taken out
// of, which is where its own declaration of the property used to sit, so
// what wins over what is unchanged. StyleX hashes a bare value the same as a
// `default`, so the atomic classes are the ones the components already had.
//
// These are not `defineConsts` or `defineVars`, and kanso-labs/kanso-ui#2409
// records why: the first takes no token reference, and the second would
// resolve the mix on `:root`, out of reach of a `ThemeScope` that sets `ink`
// on a subtree.
export const kansoDisabled = stylex.create({
  // The container, for a fill the forced palette repaints as it likes.
  backgroundContainer: {
    backgroundColor: CONTAINER,
  },
  // The container, emptied under forced colours, where the edge or the text
  // in `GrayText` is what still says the control is there.
  backgroundContainerClear: {
    backgroundColor: { default: CONTAINER, [FORCED_COLORS]: 'transparent' },
  },
  // The content as a fill, left to the forced palette.
  backgroundContent: {
    backgroundColor: CONTENT,
  },
  // The content as a fill, in `GrayText` under forced colours: a drawn part of
  // a control the mode greys only in its hidden native input.
  backgroundContentGray: {
    backgroundColor: { default: CONTENT, [FORCED_COLORS]: 'GrayText' },
  },
  // The container as an edge, in `GrayText` under forced colours.
  borderContainerGray: {
    borderColor: { default: CONTAINER, [FORCED_COLORS]: 'GrayText' },
  },
  // The content as an edge, in `GrayText` under forced colours.
  borderContentGray: {
    borderColor: { default: CONTENT, [FORCED_COLORS]: 'GrayText' },
  },
  // The content as text, left to the forced palette.
  colorContent: {
    color: CONTENT,
  },
  // The content as text, in `GrayText` under forced colours.
  colorContentGray: {
    color: { default: CONTENT, [FORCED_COLORS]: 'GrayText' },
  },
  // The content as an opacity, for a part whose content is the call site's
  // and draws colours of its own — a card's children, a row's avatar, a
  // table cell holding a tag — which no colour property reaches. The 38% of
  // `kanso-disabled-content`, the same share the colour forms take of `ink`.
  // Under forced colours the mode greys the text itself, in `GrayText`, so
  // the part is drawn at full strength rather than faded twice.
  opacityContent: {
    opacity: {
      default: stateLayerOpacity.kansoDisabledContent,
      [FORCED_COLORS]: 1,
    },
  },
  // The content as a control's placeholder, which `color` does not reach:
  // a disabled field's, faded with its value. Left to the forced palette,
  // which greys a disabled input's placeholder with the rest of it.
  placeholderContent: {
    '::placeholder': { color: CONTENT },
  },
})
