import * as stylex from '@stylexjs/stylex'

import { colors } from '../tokens/design.tokens.stylex'

// Spelled here for the reason src/styles/kanso-disabled.ts gives.
const FORCED_COLORS = '@media (forced-colors: active)'

// What ButtonBase draws inside every button, whatever the component's own
// container: the label, held in place while the button is pending, and the
// ring over it. Apart from ./index.tsx so that file exports components alone,
// which is what keeps fast refresh working for it.
const buttonBaseStyles = stylex.create({
  // While pending, the label stays in the flow so the button keeps its
  // width, and is hidden — `display: contents` leaves the layout exactly as
  // it was, and `visibility` is inherited, so the label's own parts go with
  // it.
  label: {
    display: 'contents',
  },
  labelPending: {
    visibility: 'hidden',
  },
  // The ring sits over the hidden label, centred in the button.
  pending: {
    alignItems: 'center',
    display: 'flex',
    inset: 0,
    justifyContent: 'center',
    position: 'absolute',
  },
  // A disabled button's content is `ink` at 38%, a translucent colour, and
  // the indeterminate ring's parts overlap where its halves meet and where
  // each cap rides an arc's end, so a translucent ring draws those overlaps
  // twice and shows darker there. A disabled button draws its ring in `ink`
  // itself and fades the whole ring once with `kansoDisabled.opacityContent`,
  // which comes to the same 38% with every overlap drawn once. Under forced
  // colours the ring is the mode's colour at full strength, as the label is.
  pendingDisabled: {
    color: { default: colors.ink, [FORCED_COLORS]: 'GrayText' },
  },
})

export { buttonBaseStyles }
