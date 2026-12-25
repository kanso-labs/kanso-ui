'use client'

import type { CSSProperties, ReactNode, RefAttributes } from 'react'
import type {
  ButtonRenderProps,
  ColorPickerProps as RACColorPickerProps,
} from 'react-aria-components'

import * as stylex from '@stylexjs/stylex'
import {
  parseColor,
  Button as RACButton,
  ColorPicker as RACColorPicker,
  Dialog as RACDialog,
  DialogTrigger as RACDialogTrigger,
  useLocale,
} from 'react-aria-components'

import { OverlayScope } from '../../overlay'
import { Popup } from '../../overlay/popup'
import { focus } from '../../styles/focus'
import { mergeStatefulStyles } from '../../styles/merge'
import { overlay } from '../../styles/overlay'
import { popoverClassName } from '../../styles/picker'
import { SwatchSquareContext } from '../../swatch'
import {
  colors,
  radii,
  spacing,
  stateLayerOpacity,
  typography,
} from '../../tokens/design.tokens.stylex'
import ColorArea from '../color-area'
import ColorField from '../color-field'
import ColorSlider from '../color-slider'
import ColorSwatch from '../color-swatch'

// Everything in this phase, in one control: a swatch and a label as the
// trigger, and a plane, a hue slider, an alpha slider and a text field on
// the surface it opens. React Aria's `ColorPicker` renders nothing of its
// own — it is the state the five share — so what is here is the trigger,
// the overlay and the arrangement inside it.
//
// The design carries no page for a colour picker. What it does carry is the
// text fields page, which the field inside this one already draws through,
// and the overlay surface every popover here shares. Three choices are the
// library's own.
//
// **The trigger is a swatch beside a name, not a swatch alone.** A swatch
// on its own is a coloured square with no affordance — nothing says it can
// be pressed, and a screen reader is told a colour rather than an action.
// The label is what makes it a button. Its edge is a 1px border in outline
// variant, as an unselected chip's is, rather than its container alone: the
// container sits within about 1.05:1 of the surface, and a forced-colours
// mode drops it outright, which left a swatch and a word with no edge at
// all. Under that mode the border names `ButtonBorder`, and `GrayText`
// while the trigger is disabled, as a disabled chip's does. The padding
// gives the border's pixel back, so the trigger keeps its size.
//
// **Hue is a slider rather than a wheel here.** A wheel and the plane want
// the same space and would make the surface square and large; the strip
// sits under the plane at the width it already has. `ColorWheel` is for a
// picker that wants to be round, which is a different shape rather than a
// different control.
//
// **It is docked above the medium breakpoint and modal below it**, centred
// over a scrim there — the same swap `DatePicker` makes, at the width `Sheet`
// changes presentation too, and the shared one in `src/styles/picker.ts`
// rather than a third copy. A 280dp surface anchored to a trigger is
// unreachable at 375px.
//
// One thing the picker has to do that its parts do not. **The plane and the
// hue strip are pinned to HSL.** A channel has to belong to the value's own
// space or React Aria throws, and a hex parses as RGB, which has no
// saturation — so `<ColorPicker defaultValue="#6750A4" />`, the call anyone
// writes first, would throw outright. Converting here is what makes the
// picker take any notation, and it costs the caller nothing: the value
// handed back is still in whatever they passed.

const styles = stylex.create({
  // What the overlay holds, stacked: the plane, the two strips, then the
  // field. One column, so a picker reads top to bottom.
  body: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacing.md,
    inlineSize: '280px',
    maxInlineSize: '100%',
    padding: spacing.lg,
  },
  // The swatch in the trigger, at the size a label's line is tall rather
  // than the 40dp a swatch takes on its own. Handed over through
  // SwatchSquareContext rather than as the swatch's class — see src/swatch.
  triggerSwatch: {
    blockSize: '24px',
    flexShrink: 0,
    inlineSize: '24px',
  },
  // Laid over the swatch while the trigger is disabled, at the opacity a
  // disabled label's colour mixes at, so the swatch fades with the label and
  // the trigger does not read as half enabled. Through the same context as
  // the size, for the reason src/swatch gives.
  triggerSwatchDisabled: {
    opacity: stateLayerOpacity.disabledContent,
  },
})

// Hoisted so the context is handed one array rather than a new one on every
// render, which would re-render every swatch reading it.
const DISABLED_TRIGGER_SWATCH = [
  styles.triggerSwatch,
  styles.triggerSwatchDisabled,
]

// Windows High Contrast and the rest of the forced-colours modes. Spelled
// here rather than imported, for the reason src/field/styles.ts records: the
// StyleX compiler resolves a constant across files only out of a `.stylex.ts`
// module, and the generated one holds design tokens rather than queries.
const FORCED_COLORS = '@media (forced-colors: active)'

const triggerStyles = stylex.create({
  // The edge is a border; see the header.
  base: {
    alignItems: 'center',
    backgroundColor: colors.surfaceContainerLow,
    borderColor: {
      default: colors.outlineVariant,
      [FORCED_COLORS]: 'ButtonBorder',
    },
    borderRadius: radii.pill,
    borderStyle: 'solid',
    borderWidth: '1px',
    boxSizing: 'border-box',
    color: colors.onSurface,
    cursor: 'pointer',
    display: 'inline-flex',
    fontFamily: typography.labelLargeFont,
    fontSize: typography.labelLargeSize,
    fontWeight: typography.labelLargeWeight,
    gap: spacing.sm,
    letterSpacing: typography.labelLargeTracking,
    lineHeight: typography.labelLargeLineHeight,
    // Less the border's pixel; see the header.
    paddingBlock: `calc(${spacing.sm} - 1px)`,
    paddingInline: `calc(${spacing.md} - 1px)`,
  },
  disabled: {
    backgroundColor: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContainer} * 100%), transparent)`,
    borderColor: {
      default: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContainer} * 100%), transparent)`,
      [FORCED_COLORS]: 'GrayText',
    },
    color: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.disabledContent} * 100%), ${colors.surface})`,
    cursor: 'not-allowed',
  },
  // The hover and pressed layers over the container, from the trigger's
  // render state rather than `:hover` and `:active`, for Button's reasons —
  // see its header: a hover layer stayed on after a tap, and no pressed layer
  // showed for a press made from the keyboard.
  hovered: {
    backgroundColor: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.hover} * 100%), ${colors.surfaceContainerLow})`,
  },
  pressed: {
    backgroundColor: `color-mix(in srgb, ${colors.onSurface} calc(${stateLayerOpacity.pressed} * 100%), ${colors.surfaceContainerLow})`,
  },
})

type ColorPickerProps = Omit<RACColorPickerProps, 'children'> & {
  /** Whether the alpha strip is drawn under the hue one. @default false */
  alpha?: boolean
  /** Replaces everything on the surface, for a picker that arranges its own parts. */
  children?: ReactNode
  /** Lands on the trigger, which is the element a layout positions. */
  className?: string
  /**
   * Where to portal the surface. Defaults to the container of the `ThemeScope`
   * around it, which keeps the surface on that scope's tokens, or to the end of
   * `<body>` where there is none. A subtree themed through the `themeScope`
   * class has no container of its own, so point this inside it, or the surface
   * renders outside and keeps the page's tokens.
   */
  container?: Element
  /** Whether the surface starts open. Uncontrolled; pair `isOpen` with `onOpenChange` instead. */
  defaultOpen?: boolean
  /**
   * Whether the whole picker is inert — the trigger, and the plane, strips
   * and field on the surface, which can be on screen while disabled since
   * the surface opens independently of the trigger. An arrangement passed
   * as `children` is the call site's own to disable.
   * @default false
   */
  isDisabled?: boolean
  /** Whether the surface is open. Controlled; needs `onOpenChange`. */
  isOpen?: boolean
  /** What the trigger says beside its swatch. Always rendered; it is the button's name. */
  label: string
  /** Called when the surface opens or closes. */
  onOpenChange?: (isOpen: boolean) => void
  /** Lands on the trigger, as `className` does. */
  style?: CSSProperties
}

// Any HSL colour names the channels the two strips draw. The labels are read
// off it in the reader's locale, as React Aria words them, rather than written
// here in English.
const CHANNELS = parseColor('hsl(0, 0%, 0%)')

/**
 * A colour picked from a plane, a hue strip and a text field, behind a
 * trigger showing the colour. The value is React Aria's: pass `value` with
 * `onChange` to control it, or `defaultValue`, as a CSS colour string or a
 * `Color` from `parseColor`, which this package re-exports.
 *
 * ```tsx
 * <ColorPicker defaultValue="#6750A4" label="Label" />
 * ```
 *
 * `alpha` adds the transparency strip. Above the medium breakpoint the
 * surface is docked to the trigger; below it, it opens centred, the same
 * swap `DatePicker` makes. `defaultOpen`, `isOpen` and `onOpenChange` reach
 * the overlay, since the picker itself carries no open state — React Aria
 * keeps that on the dialog trigger this renders inside.
 *
 * Every part inside is this package's own — `ColorArea`, `ColorSlider`,
 * `ColorField` and `ColorSwatch` — and they share the picker's value
 * through React Aria's context rather than props. Passing `children`
 * replaces all of them, for a picker that wants a different arrangement.
 *
 * The call site's `className` and `style` land on the trigger, which is the
 * element a layout positions.
 */
function ColorPicker({
  alpha = false,
  children,
  className,
  container,
  defaultOpen,
  isDisabled = false,
  isOpen,
  label,
  onOpenChange,
  ref,
  style,
  ...props
}: ColorPickerProps & RefAttributes<HTMLButtonElement>) {
  const { locale } = useLocale()

  return (
    <RACColorPicker {...props}>
      <RACDialogTrigger
        defaultOpen={defaultOpen}
        isOpen={isOpen}
        onOpenChange={onOpenChange}
      >
        <RACButton
          isDisabled={isDisabled}
          // React Aria's picker renders no element of its own, so the ref
          // lands on the trigger, as the call site's class and style do.
          ref={ref}
          {...mergeStatefulStyles(
            // A function of the state rather than a fixed class, since the
            // trigger is the element a layout positions and the call site's
            // own class has to merge into it — a plain `className` would
            // overwrite one or the other.
            (state: ButtonRenderProps) =>
              stylex.props(
                triggerStyles.base,
                focus.ring,
                state.isHovered && triggerStyles.hovered,
                state.isPressed && triggerStyles.pressed,
                state.isDisabled && triggerStyles.disabled,
              ),
            { className, style },
          )}
        >
          {(state: ButtonRenderProps) => (
            <>
              <SwatchSquareContext
                value={
                  state.isDisabled
                    ? DISABLED_TRIGGER_SWATCH
                    : styles.triggerSwatch
                }
              >
                <ColorSwatch />
              </SwatchSquareContext>
              {label}
            </>
          )}
        </RACButton>
        <OverlayScope>
          <Popup
            className={popoverClassName}
            // oxlint-disable-next-line typescript/no-deprecated -- its replacement, UNSAFE_PortalProvider, is not exported by react-aria-components
            UNSTABLE_portalContainer={container}
          >
            <RACDialog {...stylex.props(overlay.popupDialog, focus.ring)}>
              {/*
                Disabled reaches every control here, not only the trigger.
                React Aria's colour picker carries no disabled state of its
                own — react-stately's `useColorPickerState` has no such
                concept — so nothing hands it down the way a field's context
                would. And the surface opens independently of the trigger, so
                a disabled picker can still be on screen: already open when a
                form disables it, or opened from outside. Without this the
                plane could be dragged, the strips moved with the arrow keys
                and the field typed into, all changing the value of something
                documented as inert.

                An arrangement a call site passes as `children` is its own to
                disable; there is no context to reach it through.
              */}
              {children ?? (
                <div {...stylex.props(styles.body)}>
                  <ColorArea
                    aria-label={label}
                    colorSpace="hsl"
                    isDisabled={isDisabled}
                    xChannel="saturation"
                    yChannel="lightness"
                  />
                  <ColorSlider
                    channel="hue"
                    colorSpace="hsl"
                    isDisabled={isDisabled}
                    label={CHANNELS.getChannelName('hue', locale)}
                  />
                  {alpha ? (
                    <ColorSlider
                      channel="alpha"
                      isDisabled={isDisabled}
                      label={CHANNELS.getChannelName('alpha', locale)}
                    />
                  ) : null}
                  <ColorField isDisabled={isDisabled} label={label} />
                </div>
              )}
            </RACDialog>
          </Popup>
        </OverlayScope>
      </RACDialogTrigger>
    </RACColorPicker>
  )
}

export type { ColorPickerProps }

export default ColorPicker
