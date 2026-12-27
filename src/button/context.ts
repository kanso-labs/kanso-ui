import type * as stylex from '@stylexjs/stylex'
import type { ComponentType, ReactElement, ReactNode } from 'react'

import { createContext } from 'react'

import type { ButtonState } from '.'
import type { DrawnSize } from './size'

// What a group hands each Button or IconButton in it: ButtonGroup's two
// variants and SplitButton's two halves. Apart from ./index.tsx so that file
// exports components alone, which is what keeps fast refresh working for it.

type ButtonGroupItem = {
  /** Called as a press on the button ends, so the group lets go of it. */
  onPressEnd?: () => void
  /**
   * Called as a press on the button starts, with its width, so a standard
   * group can widen it and narrow its neighbours.
   */
  onPressStart?: (width: number) => void
  /**
   * How far the button's width moves while it or a neighbour is pressed, in
   * pixels: the pressed button's gain, or a neighbour's loss as a negative.
   * Zero at rest.
   */
  shift: number
  /** The group's size, which a button takes unless it names its own. */
  size: GroupSize | undefined
  /**
   * Styles the group lays over the button's own, from its render state: a
   * connected group's inner corners, a split button's paddings. Applied
   * after the button's own shape and before its disabled styles.
   */
  styles?: (state: ButtonState) => stylex.StyleXStyles[]
}

/**
 * What an AppBar tells the buttons in its `trailing` that give up their label once
 * it has collapsed — see `collapsesLabel` in Button.
 */
type ButtonLabels = {
  /** Whether the labels are gone and the buttons are their icons alone. */
  isCollapsed: boolean
  /**
   * Whether the bar has measured its slot, and so keeps each label to one
   * line. Before that, as on a page from a server, a label wraps as any does.
   */
  isMeasured: boolean
  /**
   * Draws a button's icon and label, the label as one that goes. The bar brings
   * this and `styles`, since a Button on its own has no use for their weight.
   */
  Label: ComponentType<CollapsingLabelProps>
  /** Whether a change is drawn moving, which the first one is not. */
  moves: boolean
  /**
   * Puts a button in the tooltip that shows its name while its label is gone,
   * which the bar brings too.
   */
  name: (button: ReactElement, label: ReactNode) => ReactElement
  /** Tells the bar of a label's elements, until the returned call. */
  register: (parts: LabelParts) => () => void
  /** What such a button lays over its size's own styles, edged or not. */
  styles: (size: DrawnSize, isEdged: boolean) => stylex.StyleXStyles[]
}

/**
 * Styles a component built on Button lays over the button's own, from its
 * render state: SpotlightCard's actions, which are Button drawn in the
 * card's colours and at its 48px step. Applied after the button's shape,
 * its state layers and a group's styles, and before its pending and
 * disabled styles, so the press still morphs and ripples as every Button's
 * does. Private to the library: nothing outside `src` provides it.
 */
type ButtonStyles = (state: ButtonState) => stylex.StyleXStyles[]

/** What a button that gives up its label hands the bar's drawing of it. */
type CollapsingLabelProps = {
  /** The label. */
  children: ReactNode
  icon: ReactNode
  /** The size's own type size for the icon, which the icon is drawn at. */
  iconSize: stylex.StyleXStyles
  labels: ButtonLabels
  size: DrawnSize
}

/** The five sizes Button and IconButton share. */
type GroupSize = 'lg' | 'md' | 'xl' | 'xs' | 'xxl'

/** The elements of a label that goes, which the bar measures. */
type LabelParts = {
  /** The box round the label, which closes on it. */
  box: HTMLElement
  /** The icon with the room before it, which goes with the label. */
  lead: HTMLElement
  /** The label itself, at its own width whether or not it shows. */
  text: HTMLElement
}

const ButtonGroupItemContext = createContext<ButtonGroupItem | null>(null)

const ButtonStylesContext = createContext<ButtonStyles | null>(null)

const ButtonLabelsContext = createContext<ButtonLabels | null>(null)

export type {
  ButtonGroupItem,
  ButtonLabels,
  ButtonStyles,
  CollapsingLabelProps,
  GroupSize,
  LabelParts,
}

export { ButtonGroupItemContext, ButtonLabelsContext, ButtonStylesContext }
