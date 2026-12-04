import { createContext, useContext } from 'react'

// How a field's chrome is drawn: Kanso's two densities, from its layout and
// density page. `comfortable` is the field as every page draws it, with its
// label above a 48px box and its line under it. `compact` is the field set
// into a bar of controls, `Toolbar` the one that provides it: the box takes
// Kanso's 40px control height and `t-body-small`, and the label and the line
// under the box are drawn for assistive technology alone, since a bar has no
// room above or below a control for either.
//
// A context rather than a prop on every field, so a field placed in a bar
// is compact without being told, and the bar is the one place a call site
// turns it off. Apart from ./index.tsx so that file exports components alone,
// which is what keeps fast refresh working for it.

/** Kanso's two densities for a field's chrome — see ./density.ts. */
type FieldDensity = 'comfortable' | 'compact'

const FieldDensityContext = createContext<FieldDensity>('comfortable')

/** Whether the field is drawn at Kanso's compact density. */
function useCompactField() {
  return useContext(FieldDensityContext) === 'compact'
}

export type { FieldDensity }

export { FieldDensityContext, useCompactField }
