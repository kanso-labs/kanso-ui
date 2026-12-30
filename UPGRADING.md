# Upgrading to 1.0

Every breaking change kanso-ui made on its way to 1.0, with the edit each one
asks of a call site. Find the version you are on and work down from the first
section after it; everything above it already applies to you.

The changelog lists the same releases, but it cannot stand in for this page. Its
entries are pull request titles, and for most of 0.x a title was all that
reached it, so a line such as "rename isDismissable" never says what the new
name is. From here on a breaking pull request carries its migration into the
changelog itself — see "Pull request bodies" in `AGENTS.md` — and adds a line
here as well.

Three kinds of change are on this page, each under its own heading:

- **Breaking changes**, release by release: a prop, a type, an export or a
  default a call site has to change for.
- **Removed custom properties**: a `--kui-*` override that no longer applies.
  These raise no error at all, so they are the easiest to miss.
- **Behaviour changes**: nothing fails to compile, but what a reader sees or
  hears is different, which matters to a test that queries by name or by text.

## Which version you are on

`npm ls @kanso-labs/kanso-ui` prints it. The package was `kanso-ui`, private and
unpublished, until 0.4.0, and 0.4.0 is the first version CI published under the
scoped name. 0.2.0 was published once by hand; 0.1.0, 0.3.0 and 0.30.5 never
reached npm at all.

The 0.31.0 entry in `CHANGELOG.md` repeats every earlier breaking change under
its own heading. That is release-please comparing against a tag that does not
exist, not a second round of breaks: 0.31.0 broke nothing.

## Breaking changes

### 0.5.0: ESM only

The package ships ES modules alone. The exports map names `types` and `default`
rather than `import` and `require`, and `dist/cjs` is gone.

- **Node** has to be `^20.19.0 || >=22.12.0`, the versions with `require(esm)`.
  A `require()` of the package still resolves on those, and under a bundler
  returns the same named exports an `import` does, since the package has no
  default export. Plain Node runs `@kanso-labs/kanso-ui/date` alone, since the
  main entry imports its own stylesheet.
- **A bundler** needs no change.
- **A test runner without ESM support**, such as Jest in its default CommonJS
  mode, needs a transform for this package and a stand-in for its stylesheet.
  The README's "Server rendering and tests" gives both, and Vitest's setting.

### 0.12.0: React Aria Components in place of Base UI

Every interactive component moved from Base UI to React Aria Components, and
four habits change at every call site:

- **Booleans take an `is` prefix**: `disabled` is `isDisabled`, `readOnly` is
  `isReadOnly`, `required` is `isRequired`, and `open` is `isOpen`.
- **Change handlers lose their details argument**: `onXChange(value, details)`
  is `onChange(value)` or `onSelectionChange(key)`.
- **`onPress` is the handler to use.** `onClick` still compiles on a button, as
  an alias React Aria keeps but does not recommend.
- **`render` on a React Aria component is a function**, handed the props it
  would have used, and it must return the element React Aria would have rendered
  itself. A `className` or `style` function is handed React Aria's state names —
  `isSelected`, `isPressed`, `isFocusVisible` — rather than Base UI's.

`@base-ui/react` is no longer a dependency; `react-aria-components` is the only
one, and the package re-exports what a consumer needs from it, so do not install
a copy of your own.

Component by component:

- **Button and IconButton.** A link is `href`, with `target` and `rel` beside
  it, where it was `render={<a href="…" />}`; the button then renders React
  Aria's `Link`. `nativeButton` is gone, and `render` must return a `<button>`.
- **Chip.** `pressed` is `isSelected`, `defaultPressed` is `defaultSelected`,
  and `onPressedChange(pressed, details)` is `onChange(isSelected)`. `value` and
  the type parameter are gone.
- **Sheet.** `open` is `isOpen`, and `onOpenChange` is handed the boolean alone.
  `Sheet.Trigger` and `Sheet.Close` are gone, with their props types: the
  trigger is a `Button` placed directly inside `<Sheet>`, and the close button
  is any button given `slot="close"`.

  ```tsx
  // Before
  <Sheet.Trigger render={<Button />}>Open</Sheet.Trigger>
  <Sheet.Close render={<IconButton aria-label="Close" />} />

  // After
  <Button>Open</Button>
  <IconButton aria-label="Close" slot="close" />
  ```

  `Sheet.Content`'s `container` takes an `Element`, not a ref or a shadow root.
  Base UI's `disablePointerDismissal` is `isDismissable={false}` on
  `Sheet.Content`, and Escape is turned off separately, with
  `isKeyboardDismissDisabled`.

- **Tabs.** `value` is `selectedKey`, `defaultValue` is `defaultSelectedKey`,
  and `onValueChange(value, details)` is `onSelectionChange(key)`. A tab and its
  panel are matched by `id` where they were matched by `value`, and children are
  a node rather than a function. A panel that is not selected is unmounted;
  React Aria's `shouldForceMount` keeps it, where Base UI's `keepMounted` did.

  ```tsx
  // Before
  <Tabs defaultValue="a">
    <Tabs.Tab value="a">First item</Tabs.Tab>
    <Tabs.Panel value="a">…</Tabs.Panel>
  </Tabs>

  // After
  <Tabs defaultSelectedKey="a">
    <Tabs.Tab id="a">First item</Tabs.Tab>
    <Tabs.Panel id="a">…</Tabs.Panel>
  </Tabs>
  ```

- **TextField.** `onChange` is handed the string rather than the event.
  `placeholder` is no longer accepted: the label is always rendered, and the
  supporting text under the field says what a placeholder would have. The call
  site's `className` and `style` land on the field as a whole rather than on the
  `<input>`; `inputRef` reaches the `<input>` itself.

### 0.13.0: Link and Divider on React Aria

Neither takes an element as `render` any more.

- **Link** takes `href`. A router's links go through `RouterProvider`, which the
  package re-exports, around plain `<Link href="…">` elements, where they used
  to be `render={<RouterLink to="…" />}`.
- **Divider** renders an `<hr>` when horizontal and a `<div>` with
  `aria-orientation` when vertical, and takes React Aria's render function.

### 0.14.0: Button sizes follow the Material Design spec

The size names stay and three of them keep their heights, but **`xl` grows from
80px to 96px**, and `xxl` is new at 136px. Padding moved from the variant to the
size, so a medium button is 16px either side where it was 24px. A layout sized
around the old `xl` needs looking at; nothing else does.

### 0.15.0: ListItem's type and selected colour

A visual change only. The headline is body-large where it was label-large, the
supporting line body-medium where it was body-small, a row is at least 56px
tall, and a selected row is on the primary container rather than the secondary
one.

### 0.16.0: Badge is Tag, and three spec alignments

- **Badge is renamed Tag**, and `BadgeProps` is `TagProps`. `tone` and `variant`
  are unchanged.

  ```tsx
  // Before
  import { Badge, type BadgeProps } from '@kanso-labs/kanso-ui'

  // After
  import { Tag, type TagProps } from '@kanso-labs/kanso-ui'
  ```

  **0.36.0 gave the name `Badge` to a different component**, the notification
  badge, whose children are what it is anchored to. A missed `<Badge tone=…>`
  fails to compile, but a missed `<Badge>Text</Badge>` with neither prop
  compiles, and draws the text with a notification dot beside it. Search for
  `Badge` rather than waiting for the compiler.

- **Sheet's `size` prop is removed.** The side sheet is always 400px. A narrower
  panel sets its width through `className` or `style` on `Sheet.Content`.
- **TextField's label floats by default**, sitting in the box while it is empty
  and moving into its top once it is focused or filled. `floatingLabel={false}`
  keeps the fixed label above the box.
- **Tabs are Material Design's primary tabs**: an equal-width 48px bar with a
  divider and a 3px indicator. No prop changed. The pill look they replaced is
  `SegmentedControl`.

### 0.29.0: the full radius split in two

`--kui-radius-full` is gone. See "Removed custom properties" below.

### 0.32.0: Table's empty state is a function

```tsx
// Before
<Table.Body emptyState="Nothing to show">…</Table.Body>

// After
<Table.Body renderEmptyState={() => 'Nothing to show'}>…</Table.Body>
```

The function is handed the body's render state, as every other collection's is.

### 0.33.0: Snackbar's isDismissable is showCloseButton

```ts
// Before
queue.add('Message', { isDismissable: true })

// After
queue.add('Message', { showCloseButton: true })
```

`SnackbarMessage.isDismissable` is renamed the same way. There is no alias: the
old name is a type error, and at runtime it draws no button.

### 0.34.0: Toolbar's standard tone is neutral

`tone="standard"` is `tone="neutral"`, which is also the default, so the prop
can simply be dropped. `ToolbarTone` is `'neutral' | 'vibrant'`.

### After 0.38.0: AppBar, Text and ProgressIndicator props

Three props that predated the library's shared prop vocabularies now use them.

- **AppBar's `size`** takes the size scale: `small`, `medium` and `large` are
  `sm`, `md` and `lg`, and the default is `sm`.
- **Text's neutral `tone`** is `neutral`, where it was `default`, and it is
  still the default.
- **ProgressIndicator's `size`** is `diameter`. It is still a CSS length.

```tsx
// Before
<AppBar headline="Headline" size="large" />
<Text tone="default">Supporting line</Text>
<ProgressIndicator size="24px" />

// After
<AppBar headline="Headline" size="lg" />
<Text tone="neutral">Supporting line</Text>
<ProgressIndicator diameter="24px" />
```

### 0.53.0: Kanso's tokens are the base

kanso-ui builds on `@kanso-labs/kanso-ui-core` 0.5.0, which gives every colour
role, shadow and type role Kanso's value. Nothing fails to compile, and no
`--kui-*` property is removed, but every component looks different: ink on paper
in place of the violet primary, softer shadows that are deeper in dark, and the
display, headline and title-large roles at weight 300.

- **An override of a role still applies**, since every role kept its name. One
  written against Material Design's values may now clash with the grounds around
  it, so check it in both schemes.
- **The scrim carries its own alpha**, `rgba(0, 0, 0, 0.4)` in light and `0.6`
  in dark, and the overlays draw it at full strength. An override of
  `--kui-color-scrim` written as an opaque colour, as the old `#000000` was, now
  draws an opaque scrim behind every dialog, sheet and modal picker, hiding the
  page: give it an alpha, or drop the override and take Kanso's.
- **Adopt it in a pull request of its own.** Every component changes how it
  looks, so a product moves to this release deliberately, with its own overrides
  read against Kanso in both schemes and the scrim above checked, rather than
  through an automatic dependency update.
- **A `--kui-shadow-*` override applies in both schemes**, where the library's
  own shadows now differ between them. Give each scheme its value, as a colour
  override does.
- **The colours follow `color-scheme`.** Each is `light-dark()`, and the
  stylesheet sets `color-scheme: light dark` on `:root`, so on a dark OS a page
  that pins nothing now has the browser's dark canvas, scrollbars and form
  controls as well as dark components. `colorScheme` pins by setting
  `color-scheme` and the scheme's shadows, and an app that sets `color-scheme`
  itself has the colours follow it. Pins have no effect on a page that loads
  `tokens.css`, which overrides every colour and shadow under
  `prefers-color-scheme`. In a browser without `light-dark()`, before Chrome
  123, Safari 17.5 and Firefox 120, the colours follow the OS whatever is
  pinned, as every colour did before this release; the shadows follow the pin.
  The pins hold in a consumer's production build that lowers `light-dark()`, as
  Vite's does by default, so nothing has to keep it as written; only an override
  of your own written as `light-dark()` on `:root` then follows a pin on
  `<html>` alone. Set your own `color-scheme` unlayered or in a layer after
  `kanso`: one in an earlier layer, such as Tailwind's `base`, loses to the
  library's on `:root`. A `light-dark()` override needs an `@supports not`
  fallback for those browsers; see "Pinning light or dark" in the README.
- **A product colour is a theme of its own, not an override of `primary`.** From
  0.54.0 a product brings its own colour; see "A product brings its own colour"
  below for that release.

### 0.54.0: the actions family moves to Kanso

Button, ButtonGroup, IconButton, SplitButton, Fab, FabMenu and Link take Kanso's
look: its colours, type, focus ring, boundaries and shadows, over Material
Design's expressive shapes, sizes and motion. Every name and prop still
compiles, but these defaults and sizes change what a call site draws:

- **`Fab` and `FabMenu` default to ink.** `tone` defaults to `ink`, where it was
  `primary`, and Fab's `variant` to `filled`, where it was `tonal`, as Kanso's
  FAB is an ink button. Pass `tone="accent"` for the product's colour, or
  `variant="tonal"` for the quieter container.
- **The FAB has one size, 56px.** `size="lg"` (80px) and `size="xl"` (96px)
  render at `md` and warn in development; drop the prop.
- **Button and IconButton stop at 56px.** `size="xl"` (96px) and `size="xxl"`
  (136px) render at `lg` and warn in development, on ButtonGroup and SplitButton
  too; use `lg`.
- **A standard ButtonGroup sets its buttons 8px apart at every size**, where it
  was 18px at `xs` and 12px at `md`.
- **Buttons take Kanso's padding**, 16, 20 and 32px a side at `xs`, `md` and
  `lg`, so a button with the same label is wider than before; `xs` sets its
  label at 14px.

**`--kui-*` overrides aimed at the family need Kanso's names.** The family reads
Kanso's roles and steps now, so an override of a Material Design property no
longer reaches it, with no error to say so: a `--kui-color-primary` on `:root`
still recolours every family that has not moved, and leaves Button, Fab, FabMenu
and Link as they were. Override the property on the right for the family, and
keep the one on the left for the rest of the library until its family moves:

| No longer reaches the family                                                                                                                                                                | Override instead                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `--kui-color-primary`, `--kui-color-on-primary`, `--kui-color-inverse-surface`, `--kui-color-inverse-on-surface`                                                                            | `--kui-color-ink`, `--kui-color-on-ink`                                                                                                       |
| `--kui-color-secondary`, `--kui-color-secondary-container`, `--kui-color-tertiary`, `--kui-color-tertiary-container` and their `on-` roles, for a FAB's `tone="secondary"` and `"tertiary"` | `--kui-color-ink`, `--kui-color-on-ink`, and `--kui-color-container` for the tonal form                                                       |
| `--kui-color-primary`, `--kui-color-primary-container` and their `on-` roles, for a text button, a link and an accent or primary FAB                                                        | `--kui-color-accent`, `--kui-color-on-accent`, `--kui-color-accent-soft`, `--kui-color-on-accent-soft`                                        |
| `--kui-color-secondary-container`, `--kui-color-surface`, `--kui-color-surface-container*`, `--kui-color-on-surface*`                                                                       | `--kui-color-container`, `--kui-color-kanso-surface`, `--kui-color-ink`                                                                       |
| `--kui-color-outline-variant`                                                                                                                                                               | `--kui-color-outline`                                                                                                                         |
| `--kui-color-secondary`, as the focus ring                                                                                                                                                  | `--kui-color-focus-ring`                                                                                                                      |
| `--kui-radius-*`                                                                                                                                                                            | `--kui-radius-kanso-*`                                                                                                                        |
| `--kui-spacing-*`                                                                                                                                                                           | `--kui-spacing-kanso-*`                                                                                                                       |
| `--kui-sizing-control-*`                                                                                                                                                                    | `--kui-sizing-kanso-control-*`, `--kui-sizing-kanso-icon-*`                                                                                   |
| `--kui-shadow-elevation1` to `--kui-shadow-elevation4`                                                                                                                                      | `--kui-shadow-kanso-1`, `--kui-shadow-kanso-2`                                                                                                |
| `--kui-typography-label-large-*`, `-title-medium-*`, `-title-large-*`, `-headline-*`                                                                                                        | `--kui-typography-t-label-strong-*`, `--kui-typography-t-body-strong-*`, `--kui-typography-t-body-small-size`, `--kui-typography-weight-bold` |
| `--kui-state-layer-opacity-*`                                                                                                                                                               | `--kui-state-layer-opacity-kanso-*`                                                                                                           |

What a reader sees changes too, with nothing to edit: a filled button is ink, a
text button and a link take the product's accent, an outlined control's edge is
the `outline` role, a selected toggle keeps its variant — filled fills ink,
outlined turns its edge ink, tonal lifts inside an ink edge, and a standard icon
toggle fills its ink icon over no container — and its label turns bold, at a
width it holds either way, nothing lifts on hover, and the family's focus ring
is 2px in the `focus-ring` role, which a page in a product's colours draws in
its accent.

**Deprecated, and kept working until a later breaking release:**

| Deprecated                                           | What it draws now                      | Use instead                                                |
| ---------------------------------------------------- | -------------------------------------- | ---------------------------------------------------------- |
| Button's and IconButton's `size="xl"`, `"xxl"`       | `lg`, 56px, with a development warning | `size="lg"`                                                |
| Fab's and FabMenu's `size="lg"`, `"xl"`              | `md`, 56px, with a development warning | No `size`                                                  |
| Fab's and FabMenu's `tone="primary"`                 | `accent`                               | `tone="accent"`                                            |
| Fab's and FabMenu's `tone="secondary"`, `"tertiary"` | `ink`                                  | `tone="ink"`, the default                                  |
| Button's `variant="elevated"`                        | Kanso's raised surface                 | `variant="tonal"` or `variant="outlined"`                  |
| Link's `underline="hover"`, `"none"`                 | As before                              | The default underline; `tone="inherit"` for a quieter link |

### 0.54.0: a product brings its own colour

The library no longer carries any product's colours. `productTheme` and its
per-product class, the `ThemeProduct` type and `ThemeScope`'s `product` prop are
gone, and so is the per-product `.kui-theme-*` class in `tokens.css`. A product
now keeps its palette as data and builds its theme with `defineProductTheme`,
which the package exports:

- **Build the theme once.** `defineProductTheme(palette)` takes the product
  roles, `productRoles`, in `light` and `dark` — `accent`, `onAccent`,
  `accentSoft`, `onAccentSoft`, `accentOnInk` and the seven `spotlight` roles,
  `spotlightTonal` among them optional — each a `#rrggbb` or `rgba()` value.
  From 0.61.0 the list holds a thirteenth, `ring`, optional too: see "A badge's
  ring follows its container" below. It returns a `ProductTheme`, and throws a
  `ProductThemeError` naming every pair below Kanso's contrast targets. Call it
  at module scope and keep the result as a constant.
- **`ThemeScope`'s `product` prop becomes `productTheme`**,
  `<ThemeScope productTheme={theme}>`. It follows the scheme pinned on it,
  around it or inside it, as `product` did, and a scope inside keeps it unless
  given another.
- **`productTheme`'s per-product class on `<html>` becomes
  `productThemeStyle(theme)`**, a style object of the theme's colours as
  `light-dark()` pairs, set as the element's `style` beside any `colorScheme`
  class. Without React, set each property with `style.setProperty`; off
  `<html>`, add `themeScope` too.
- **The values that per-product class drew** are no longer in any Kanso package:
  a product's palette lives in its own package. A plain-CSS page that used the
  per-product `.kui-theme-*` class writes its own rule from the theme's
  `changes`.

Two behaviours move with it:

- **An override of a colour the product sets no longer reaches inside it.** The
  product's colours are `--kui-*` declarations on the scope's element now, and
  the nearest declaration wins. A `--kui-color-*` override of one of them —
  `accent`, `primary`, `focus-ring` or any other colour that follows a product
  role — declared around the product scope or on its element by a class or a
  stylesheet, `:root` and `<html>` included, used to reach inside and now loses
  to the product. Pass it as `theme` or `style` on the product scope instead,
  which still win.
- **A browser without `light-dark()` draws none of the product's colours.**
  Before Chrome 123, Safari 17.5 and Firefox 120 a colour the product gives a
  value per scheme is invalid, so accent fills, text buttons and links draw
  transparent or in the colour they inherit, where the old class had a fallback.
  Safari 17.0 to 17.4 on iOS is the case to check. Where those browsers matter,
  set the theme's `light` or `dark` map there instead, as `theme` or as
  properties on `<html>`.

### 0.55.0: the selection family moves to Kanso

Checkbox, CheckboxGroup, RadioGroup, Switch, Chip, ChipGroup, SegmentedControl
and Slider take Kanso's look: its colours, type, focus ring, boundaries and
state layers, over Material Design's shape morphs, springs and ripples. Every
name and prop still compiles, but these change what a call site draws:

- **A selected or checked control is ink in every product.** A checked box, a
  chosen radio, a switch that is on and a selected chip fill with `ink`, and a
  chosen segment lifts onto `kanso-surface` inside an `outline` edge. Only a
  slider's filled track takes the product's accent.
- **SegmentedControl draws no check.** The chosen segment's cues are its lifted
  surface and its label turning `ink` at weight 600. `showSelectedIcon` now
  defaults to `false`; `true` still draws the check and warns in development.
- **SegmentedControl sits in a sunken track**, `surface-sunken` with 4px of
  padding and 2px between 36px pill segments, where it was a 40px outlined row
  of joined segments.
- **Slider has one size.** A 6px track in a 48px row, with a 24px thumb. The
  value is always shown at the end of a head row beside the label, and the
  indicator that rose over the thumb while it moved is gone.
- **A chip keeps its width when selected.** A selectable chip without an icon
  holds the check's room as padding while unselected, so it is wider at rest
  than before.
- **Group labels are Kanso's legend**, 13px at weight 500 in `ink-muted`, on
  CheckboxGroup, RadioGroup, ChipGroup and Slider.
- **An invalid checkbox or switch is `critical`**, Kanso's error colour, where
  it was `error`. So are an invalid group's legend and the message under any
  member, which also opens on Kanso's `error` icon; a disabled legend is `ink`
  at 38%, where it was `on-surface` at 38%.
- **A switch that is off darkens its thumb to `ink-muted`** while it is hovered,
  focused or pressed, so the thumb holds 3:1 against the state layer drawn over
  its track.

**`--kui-*` overrides aimed at the family need Kanso's names.** As for the
actions family above, an override of a Material Design property still reaches
every family that has not moved and silently stops reaching this one. Override
the property on the right for the family:

| No longer reaches the family                                                                                                                                                                                                                                                                         | Override instead                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--kui-color-primary`, `--kui-color-on-primary`, `--kui-color-primary-container`, `--kui-color-on-primary-container`, `--kui-color-on-surface`, `--kui-color-on-surface-variant`, for a checked box, a chosen radio, a switch that is on with its thumb and the thumb's icon, a thumb and the labels | `--kui-color-ink`, `--kui-color-on-ink`, `--kui-color-ink-muted`                                                                                               |
| `--kui-color-secondary-container`, `--kui-color-on-secondary-container`, `--kui-color-secondary`, `--kui-color-on-secondary`, for a selected chip and a chosen segment                                                                                                                               | `--kui-color-ink`, `--kui-color-on-ink`, `--kui-color-kanso-surface`                                                                                           |
| `--kui-color-primary`, `--kui-color-secondary-container`, `--kui-color-inverse-surface`, `--kui-color-inverse-on-surface`, for a slider's track and value                                                                                                                                            | `--kui-color-accent`, `--kui-color-on-accent`, `--kui-color-container`, `--kui-color-ink`                                                                      |
| `--kui-color-surface-container-highest`, `--kui-color-surface-container-low`, `--kui-color-surface`, for a switch's track, an elevated chip and the controls' fill                                                                                                                                   | `--kui-color-surface-sunken`, `--kui-color-kanso-surface`                                                                                                      |
| `--kui-color-outline`, `--kui-color-outline-variant`                                                                                                                                                                                                                                                 | `--kui-color-outline` still applies; `--kui-color-outline-variant` no longer does                                                                              |
| `--kui-color-error`, `--kui-color-on-error`, for an invalid box, its tick, an invalid switch, an invalid legend and the message                                                                                                                                                                      | `--kui-color-critical`, `--kui-color-on-critical`                                                                                                              |
| `--kui-color-secondary`, as the focus ring                                                                                                                                                                                                                                                           | `--kui-color-focus-ring`                                                                                                                                       |
| `--kui-radius-*`                                                                                                                                                                                                                                                                                     | `--kui-radius-kanso-*`                                                                                                                                         |
| `--kui-spacing-*`                                                                                                                                                                                                                                                                                    | `--kui-spacing-kanso-*`                                                                                                                                        |
| `--kui-sizing-control-*`                                                                                                                                                                                                                                                                             | `--kui-sizing-kanso-control-*`                                                                                                                                 |
| `--kui-shadow-elevation*`                                                                                                                                                                                                                                                                            | `--kui-shadow-kanso-1`                                                                                                                                         |
| `--kui-typography-label-large-*`, `-body-large-*`, `-body-medium-*`                                                                                                                                                                                                                                  | `--kui-typography-t-body-*`, `--kui-typography-t-body-small-*`, `--kui-typography-t-label-*`, `--kui-typography-weight-*`, `--kui-typography-font-family-mono` |
| `--kui-state-layer-opacity-*`                                                                                                                                                                                                                                                                        | `--kui-state-layer-opacity-kanso-*`                                                                                                                            |

TokenField's tokens draw the chip as they did before; the field around them
moves to Kanso in the section below, and the tokens with a later family.

**Deprecated, and kept working until a later breaking release:**

| Deprecated                                   | What it draws now                                           | Use instead                                                        |
| -------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------ |
| RadioGroup's `orientation="horizontal"`      | The radios along a line, with a development warning         | No `orientation`, or a SegmentedControl for a short row of choices |
| Chip's `elevated`                            | The outlined chip, with a development warning               | No `elevated`                                                      |
| Chip's `variant="suggestion"`                | The assist chip, with a development warning                 | `variant="assist"`                                                 |
| SegmentedControl's `showSelectedIcon`        | The check before a chosen label, with a development warning | No `showSelectedIcon`                                              |
| Slider's `size="sm"`, `"md"`, `"lg"`, `"xl"` | `xs`, the one size, with a development warning              | No `size`                                                          |
| Slider's `icon`                              | Nothing, with a development warning                         | Name what the slider sets in `label`                               |

### 0.55.0: the inputs family moves to Kanso

The field chrome — the label, the box, the description and the message — and
TextField, TextArea, NumberField, SearchField, Select, ComboBox and Autocomplete
take Kanso's look: its colours, type, focus ring and boundaries. The field draws
no transitions, as Kanso's draws none; only Select's and ComboBox's chevron
still turns, on Material Design's motion. DateField, TimeField, ColorField,
TokenField, DatePicker, DateRangePicker and TimePicker take the chrome alone;
their segments, tokens, swatch, triggers and popovers draw as they did before.
Every name and prop still compiles, but these change what a call site draws:

- **The label sits above the box**, 13px at weight 500 in `ink-muted`, and wraps
  rather than being cut short. It no longer floats into the box, so a field is
  the label's line taller than before; an empty field shows its `placeholder`
  from the start.
- **The box is one bordered box**, 48px tall on `kanso-surface` with a 1px
  `outline` border and a 12px corner, where it was 56px, filled or outlined.
  TextArea is at least 96px.
- **Focus draws an `ink` border and a 2px `focus-ring` outline** 1px outside the
  box. Hover changes nothing but the cursor.
- **An invalid field is `critical`**: a 2px border, and the message after
  Kanso's `error` icon. The label stays `ink-muted`.
- **Read-only fills the box with `surface-sunken`**, and disabled fades the
  border to `ink` at 12% and the content to `ink` at 38%: the label, the value
  or the placeholder, the icons and the description alike.
- **Icons are 20px**, `ink-muted` at the start and `ink` at the end, 12px from
  the box's edge.
- **SearchField is Kanso's pill**: 48px on `surface-sunken`, the 20px search
  icon 16px in, a 2px `focus-ring` outline 2px outside it while focused, and
  Clear search as the small icon button. Kanso draws no 3:1 boundary round the
  pill; under forced colours it takes a 1px border.
- **Select's and ComboBox's lists open on `kanso-surface`** with Kanso's 12px
  corner and `kanso-2` shadow. Their rows are ListBox's and are unchanged.

**`--kui-*` overrides aimed at the family need Kanso's names.** As for the
families above, an override of a Material Design property still reaches every
family that has not moved and silently stops reaching this one:

| No longer reaches the family                                                                                                                                                     | Override instead                                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `--kui-color-primary`, for the focused label, the focused indicator and the caret                                                                                                | `--kui-color-ink` for the focused border, `--kui-color-focus-ring` for the ring                                                     |
| `--kui-color-on-surface`, `--kui-color-on-surface-variant`, for the value, the label, the icons and the help line                                                                | `--kui-color-ink`, `--kui-color-ink-muted`                                                                                          |
| `--kui-color-surface`, mixed into every disabled colour: the box's border, its content and NumberField's steppers                                                                | `--kui-color-ink`, with `--kui-state-layer-opacity-kanso-disabled-container` and `--kui-state-layer-opacity-kanso-disabled-content` |
| `--kui-color-error`, `--kui-color-on-error-container`, for an invalid field, its label, message and icon                                                                         | `--kui-color-critical`                                                                                                              |
| `--kui-color-secondary`, as NumberField's stepper ring                                                                                                                           | `--kui-color-focus-ring`                                                                                                            |
| `--kui-color-surface-container-highest`, `--kui-color-surface-container-high`, for the filled box and the search bar                                                             | `--kui-color-kanso-surface`, `--kui-color-surface-sunken`                                                                           |
| `--kui-color-surface-container-low`, for the list Select and ComboBox open                                                                                                       | `--kui-color-kanso-surface`                                                                                                         |
| `--kui-color-outline`, for the outlined box                                                                                                                                      | `--kui-color-outline` still applies, as every box's border                                                                          |
| `--kui-radius-xs`, `--kui-radius-pill`, for the box, the list and the search bar                                                                                                 | `--kui-radius-kanso-md`, `--kui-radius-kanso-pill`                                                                                  |
| `--kui-radius-circle`, for ComboBox's toggle                                                                                                                                     | `--kui-radius-kanso-pill`                                                                                                           |
| `--kui-spacing-*`                                                                                                                                                                | `--kui-spacing-kanso-*`                                                                                                             |
| `--kui-sizing-control-*`                                                                                                                                                         | `--kui-sizing-kanso-control-lg`, `--kui-sizing-kanso-icon-md`                                                                       |
| `--kui-shadow-elevation*`, for the list's shadow                                                                                                                                 | `--kui-shadow-kanso-2`                                                                                                              |
| `--kui-typography-body-large-*`, `-body-small-*`, `-label-medium-*`, `-label-large-*`, for the value, the label and the help line                                                | `--kui-typography-t-body-*`, `--kui-typography-t-label-*`, `--kui-typography-t-caption-*`                                           |
| `--kui-state-layer-opacity-*`: `-hover`, `-pressed`, `-disabled-container` and `-disabled-content`, for the steppers, the clear button, ComboBox's toggle and the disabled field | `--kui-state-layer-opacity-kanso-*`. The box itself draws no hover layer                                                            |

**Deprecated, and kept working until a later breaking release:**

| Deprecated                                      | What it draws now                                   | Use instead        |
| ----------------------------------------------- | --------------------------------------------------- | ------------------ |
| Every field's `floatingLabel`                   | The label above the box, with a development warning | No `floatingLabel` |
| Every field's `variant`, `filled` or `outlined` | Kanso's bordered box, with a development warning    | No `variant`       |

### 0.56.0: the content family moves to Kanso

Avatar, Badge, Card, Divider, ListItem, List and Table take Kanso's look: its
colours, type, focus ring, hairlines and state layers, over Material Design's
ripples. Every name and prop still compiles, but these change what a call site
draws:

- **Avatar is 28, 36 or 56px**, where it was 36, 40 and 56, with its initials in
  the voice face. Its tones are Kanso's three: `neutral`, the default, on
  `container`; `ink` for the person signed in; and `accent` on `accent-soft` for
  the product itself. A new `group` draws a team as a square with 8px corners.
- **Badge's count is an ink pill**, 20px tall in `ink` under `on-ink` with a 2px
  ring, where it was a 16px `error` pill; the dot is `ink` too. The ring is
  `paper` unless `--kui-color-ring` names the ground the badge sits on, and a
  mark in the flow wears none. It sits 2px higher on the icon than before. A new
  `label` gives a badge standing in a line of text the words a screen reader
  hears in its place.
- **Card is `kanso-surface` with 20px corners.** The default card casts
  `shadow-1`, the flat card draws a `divider` hairline, or `outline` when it is
  pressable, and both pad 16px. A pressable card no longer lifts on hover; it
  takes the hover and focus layers at 8% and 10% of `ink` and the focus ring. A
  disabled card fills at 12% of `ink` and fades its content to 38%.
- **Divider is a `divider` hairline**, held 16px off an end by `inset`. A new
  `label` draws the now line: the label in an `accent` pill beside a 2px
  `accent` rule, read as text rather than as a separator.
- **A ListItem and a List row are Kanso's row**: 60px, or 44px with the new
  `density="compact"`, 16px in with 12px between the slots, centred top to
  bottom. The title is 16/22 at weight 500, the line under it and an overline
  13/18 in `ink-muted`, and the trailing slot is set in mono with tabular
  figures. A selected List row is `accent-soft` under `on-accent-soft` with its
  title at weight 600, where it was `primary-container`. A List draws a
  `divider` hairline above every row after the first; a ListItem draws none, so
  the Dividers a call site places between ListItems stay.
- **ListBox and Tree rows keep their Material Design look** until their family
  moves, so `collectionSizes.listRow` and `listRowTwoLine` now give a List's
  row, 60px either way, and the new `listBoxRow` and `listBoxRowTwoLine` give
  the 56 and 72px rows of a ListBox and a Tree. A virtualized ListBox or Tree
  passing `listRow` has to switch to `listBoxRow`.
- **Table is Kanso's compact table**: a 40px header in `ink-muted` at 13/18,
  44px rows at 14/20 with `divider` hairlines, where they were 56 and 52px. A
  column of `align="end"` cells is set in mono at weight 500 with tabular
  digits, under a header in the plain face. A row no press acts on takes
  `surface-sunken` under a hovering pointer; a selected row is `accent-soft`.
  `collectionSizes.tableHeaderRow` and `tableRow` follow, at 40 and 44. A new
  `caption` draws the table's title over it, in the voice face, and names it. A
  captioned table's `ref` and a value `className` and `style` land on a wrapper
  holding the caption and the table, so `Table`'s `ref` type is
  `HTMLDivElement | HTMLTableElement`; a function `className` or `style` stays
  on the table.
- **Focus rings inside a row, a cell and a header are 2px of `focus-ring`**, 2px
  in from the edge, where they were 3px of `secondary`.

**`--kui-*` overrides aimed at the family need Kanso's names.** As for the
families above, an override of a Material Design property still reaches every
family that has not moved and silently stops reaching this one. Override the
property on the right for the family:

| No longer reaches the family                                                                                                                                                                                                                                                                                                                                                     | Override instead                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--kui-color-primary-container`, `--kui-color-on-primary-container`, `--kui-color-secondary-container`, `--kui-color-on-secondary-container`, `--kui-color-tertiary-container`, `--kui-color-on-tertiary-container`, `--kui-color-positive-container`, `--kui-color-on-positive-container`, `--kui-color-negative-container`, `--kui-color-on-negative-container`, for an avatar | `--kui-color-container`, `--kui-color-ink`, `--kui-color-on-ink`, `--kui-color-accent-soft`, `--kui-color-on-accent-soft`                                                                                  |
| `--kui-color-error`, `--kui-color-on-error`, for a badge                                                                                                                                                                                                                                                                                                                         | `--kui-color-ink`, `--kui-color-on-ink`, `--kui-color-paper`                                                                                                                                               |
| `--kui-color-surface-container-low`, `--kui-color-surface-container-highest`, `--kui-color-surface`, for a card's fill, a sticky table header and a dragged List or Table row                                                                                                                                                                                                    | `--kui-color-kanso-surface`, `--kui-color-surface-sunken`, `--kui-color-paper`                                                                                                                             |
| `--kui-color-on-surface`, `--kui-color-on-surface-variant`, for a card, a row, a table's text and a List section's heading                                                                                                                                                                                                                                                       | `--kui-color-ink`, `--kui-color-ink-muted`                                                                                                                                                                 |
| `--kui-color-primary-container`, `--kui-color-on-primary-container`, for a selected List or Table row                                                                                                                                                                                                                                                                            | `--kui-color-accent-soft`, `--kui-color-on-accent-soft`                                                                                                                                                    |
| `--kui-color-outline-variant`, for a divider, a flat card's border, the hairlines between rows and a column's resize rule                                                                                                                                                                                                                                                        | `--kui-color-divider`, and `--kui-color-outline` for a pressable flat card and the resize rule                                                                                                             |
| `--kui-color-primary`, for a column's resize rule while it is dragged, and for a List or a Table and their rows as a drop target                                                                                                                                                                                                                                                 | `--kui-color-ink`, and `--kui-color-focus-ring` for the drop target's outline                                                                                                                              |
| `--kui-color-secondary`, as the focus ring of a row, a cell, a header, and an empty List or Table holding focus                                                                                                                                                                                                                                                                  | `--kui-color-focus-ring`                                                                                                                                                                                   |
| `--kui-shadow-elevation*`, for a card and a dragged List or Table row                                                                                                                                                                                                                                                                                                            | `--kui-shadow-kanso-1` for a card, `--kui-shadow-kanso-2` for a dragged row                                                                                                                                |
| `--kui-radius-md`, for a card, `--kui-radius-circle`, for an avatar, and `--kui-radius-pill`, for a badge                                                                                                                                                                                                                                                                        | `--kui-radius-kanso-xl`, `--kui-radius-kanso-sm`, `--kui-radius-kanso-pill`                                                                                                                                |
| `--kui-spacing-*`                                                                                                                                                                                                                                                                                                                                                                | `--kui-spacing-kanso-*`                                                                                                                                                                                    |
| `--kui-sizing-row-*`                                                                                                                                                                                                                                                                                                                                                             | `--kui-sizing-kanso-row`, `--kui-sizing-kanso-row-compact`, `--kui-sizing-kanso-avatar-*`                                                                                                                  |
| `--kui-typography-title-medium-*`, `-title-large-*`, `-title-small-*`, `-label-large-*`, `-label-small-*`, `-body-large-*`, `-body-medium-*`                                                                                                                                                                                                                                     | `--kui-typography-t-body-strong-*`, `-t-body-small-*`, `-t-body-*`, `-t-label-*`, `-t-caption-*`, `-t-figure-*`, `-t-section-*`, `--kui-typography-font-family-voice`, `--kui-typography-font-family-mono` |
| `--kui-state-layer-opacity-*`, for every state layer, a dragged row's and a drop target's included                                                                                                                                                                                                                                                                               | `--kui-state-layer-opacity-kanso-*`                                                                                                                                                                        |
| `--kui-motion-*`, for a pressable card's lift and colour transitions                                                                                                                                                                                                                                                                                                             | Nothing: a pressable card no longer transitions.                                                                                                                                                           |

ProductIcon keeps Material Design's tones and sizes until its own family moves,
so the Material Design overrides above still reach it.

**Deprecated, and kept working until a later breaking release:**

| Deprecated                                                                         | What it draws now                                                     | Use instead                                                                                    |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Avatar's `tone="primary"`, `"secondary"`, `"tertiary"`, `"positive"`, `"negative"` | The `neutral` avatar, with a development warning                      | `tone="ink"` for the person signed in, `"neutral"` for anyone else, `"accent"` for the product |
| Card's `variant="filled"`                                                          | A card on `surface-sunken` with no shadow, with a development warning | `variant="elevated"` or `"outlined"`                                                           |

**New in 0.56.0, and nothing to change for:** InlineAlert is a short message
beside what it is about, in a caution, positive, info or critical tone, and
StatusMark is the small shape before a row's label that shows its type and its
state. Neither replaces a component, so no call site changes for them.

### 0.57.0

Each family 0.57.0 moves or adds has its own part below.

#### Tag moves to Kanso, and Figure and SpotlightCard are new

Tag takes Kanso's look, as the content family did in 0.56.0. Every name and prop
still compiles, but this changes what a call site draws:

- **Tag is Kanso's status pill**: 26px tall, 10px either side of its words at
  12/16 and weight 700, with a full corner and no border, where it was a 4px
  corner inside a 1px rule at Material Design's label small. Its tones are
  `neutral` on `container`; `accent`, the solid product colour, kept for "Now";
  and `accent-soft`, `positive`, `caution`, `negative` and `critical`, each on
  its own soft container under its on-colour. A new `icon` draws a 16px icon
  before the words.

**`defineProductTheme` refuses a tonal fill its label cannot be read on.** It
now throws `ProductThemeError` for a palette whose `spotlightTonal` leaves
`onSpotlight` below 4.5:1 under the hover or pressed layer, a palette it
accepted before. Leave `spotlightTonal` out to have it worked out from
`spotlight` and `onSpotlight`, or pick one that holds 4.5:1 under the pressed
layer.

Figure and SpotlightCard are new, and nothing they replace changes: Figure sets
a number in Kanso's hero, display or inline figure, and SpotlightCard holds the
one thing that needs the person now with its actions. Currency is unchanged, and
shares its formatter with Figure.

**`--kui-*` overrides aimed at a tag need Kanso's names.** An override of a
Material Design property still reaches every component that has not moved and
silently stops reaching Tag. Override the property on the right:

| No longer reaches a tag                                                                                                                                                                                                                                                                                                                                                                                                   | Override instead                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--kui-color-surface-container-highest`, `--kui-color-on-surface-variant`, `--kui-color-primary-container`, `--kui-color-on-primary-container`, `--kui-color-positive-container`, `--kui-color-on-positive-container`, `--kui-color-negative-container`, `--kui-color-on-negative-container`, and the outlined tag's `--kui-color-primary`, `--kui-color-positive`, `--kui-color-negative`, `--kui-color-outline-variant` | `--kui-color-container`, `--kui-color-ink`, `--kui-color-accent`, `--kui-color-on-accent`, and each soft tone's `--kui-color-<tone>-soft` and `--kui-color-on-<tone>-soft`: `accent`, `positive`, `caution`, `negative`, `critical` |
| `--kui-radius-sm`                                                                                                                                                                                                                                                                                                                                                                                                         | `--kui-radius-kanso-pill`                                                                                                                                                                                                           |
| `--kui-typography-label-small-*`                                                                                                                                                                                                                                                                                                                                                                                          | `--kui-typography-t-caption-size`, `--kui-typography-t-caption-line-height`, `--kui-typography-font-family-plain`                                                                                                                   |
| `--kui-spacing-*`                                                                                                                                                                                                                                                                                                                                                                                                         | `--kui-spacing-kanso-*`                                                                                                                                                                                                             |

**Deprecated, and kept working until a later breaking release:**

| Deprecated                 | What it draws now                                 | Use instead          |
| -------------------------- | ------------------------------------------------- | -------------------- |
| Tag's `tone="primary"`     | The `accent-soft` tag, with a development warning | `tone="accent-soft"` |
| Tag's `variant="outlined"` | The filled tag, with a development warning        | Leave `variant` out  |

#### The status family moves to Kanso

Meter, ProgressIndicator and LoadingIndicator take Kanso's look: its colours,
type and motion. Every name and prop still compiles, but these change what a
call site draws:

- **Meter is Kanso's meter**: a 4px `container` track with 2px corners and the
  fill in `accent` from its start, with no stop indicator and no gap, where it
  was Material Design's three-part line. The label is 13/18 at weight 500 in
  `ink-muted`, and the value is set in mono at 14/20 with tabular figures in
  `ink`, 6px above the track. Its tones are `accent`, the default, `ink`,
  `positive` and `negative`, the last two still with their glyph. New props draw
  Kanso's variants: `segments` for one segment per item, up to eight; `late` to
  hatch that many after the done ones in `caution`; `size="lg"` for the 8px
  thick meter; `target` for a marker across it; and `caption` for the line under
  it, which also describes the meter. Meter's role is `progressbar`, as Kanso's
  page asks, since screen readers announce the `meter` role unevenly: a test or
  selector that finds it by `getByRole('meter')` must look for `progressbar`.
  Its value text comes from `valueLabel` as before, and a segmented meter
  without one reads as the count, "2/4", rather than as a percentage. A `target`
  reaches a screen reader only in words, so name it in `caption` or
  `valueLabel`.
- **ProgressIndicator's linear line is Kanso's bar** by default: the same 4px
  track and an `accent` bar, with no stop and no gap. Indeterminate, a bar 40%
  of the track slides across it every 1.4s, where two bars swept it every 2s.
  `shape="wavy"` and `buffer` keep Material Design's line, its stop and gaps and
  its two-bar sweep, as the expressive forms, recoloured to `accent` and
  `container`.
- **ProgressIndicator's ring is `accent` on `container`.** An indeterminate ring
  now draws its whole track under the arc, as Kanso's spinner does. The wavy
  ring is 40px, where it was 48, with its wave scaled to fit; a ring of either
  shape is 40px unless `diameter` says otherwise, and Kanso's range is 24 to 40.
- **LoadingIndicator is 40px**, where it was 48, and takes a new `size="sm"` for
  24px. Its shape is `accent`, and a contained one sits on a `container` circle,
  where it was `on-primary-container` on `primary-container`.
- **Under reduced motion** the indeterminate line stands still as the whole
  track with the bar over it at 66% opacity, the wavy one included. Kanso's page
  gives 40%, but that is under 3:1 against the page in the light scheme, under
  the sample product colour and under several demo schemes, and the still bar is
  all a sighted reader sees of the wait. The ring turns once every 2.4s with its
  arc held at a quarter of the circle, and LoadingIndicator stops morphing and
  turns once every 2.4s. Each used to slow down instead.

**`--kui-*` overrides aimed at the family need Kanso's names.** As for the
families above, an override of a Material Design property still reaches every
family that has not moved and silently stops reaching this one. Override the
property on the right for the family:

| No longer reaches the family                                                                          | Override instead                                                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--kui-color-primary`, for the fill, the bar, the arc, the stop and LoadingIndicator's shape          | `--kui-color-accent`                                                                                                                                                                      |
| `--kui-color-secondary-container`, for the track                                                      | `--kui-color-container`                                                                                                                                                                   |
| `--kui-color-primary-container`, `--kui-color-on-primary-container`, for a contained LoadingIndicator | `--kui-color-container`, `--kui-color-accent`                                                                                                                                             |
| `--kui-color-on-surface-variant`, for the label                                                       | `--kui-color-ink-muted`, and `--kui-color-ink` for the value                                                                                                                              |
| `--kui-typography-label-large-*`, for the label and the value                                         | `--kui-typography-t-label-*` for the label, `--kui-typography-font-family-mono` and `--kui-typography-t-body-small-*` for the value, `--kui-typography-t-caption-*` for a meter's caption |
| `--kui-spacing-sm`, between the label and the value and before a meter's glyph                        | `--kui-spacing-kanso-sm`                                                                                                                                                                  |
| `--kui-spacing-xs`, between the label row and the line                                                | Nothing: the 6px above the line is Kanso's own                                                                                                                                            |
| `--kui-radius-pill`, `--kui-radius-circle`, for Kanso's line and LoadingIndicator                     | Nothing for the line, whose 2px corners are Kanso's own; `--kui-radius-kanso-pill` for LoadingIndicator                                                                                   |

The wavy and buffered lines keep Material Design's pill corners, so
`--kui-radius-pill` and `--kui-radius-circle` still reach them.

**Deprecated, and kept working until a later breaking release:**

| Deprecated                           | What it draws now                                  | Use instead     |
| ------------------------------------ | -------------------------------------------------- | --------------- |
| Meter's `tone="primary"`             | The `accent` meter, with a development warning     | `tone="accent"` |
| ProgressIndicator's `tone="primary"` | The `accent` indicator, with a development warning | `tone="accent"` |

#### A field in a Toolbar is compact

A Select, ComboBox, TextField, NumberField, date or time field, or any other
field with a box, placed in a `Toolbar` draws Kanso's compact 40px box in
`t-body-small`, with its label inside the box before the value, "Sort: Newest",
rather than above it. The bar stays 64px rather than growing to about 88px.
Nothing fails to compile, and the label is still the field's accessible name,
without the colon, so a test finding the field by its label still finds it. Keep
a toolbar field's label to a word or two: the value is what is cut short when
the box is narrow, never the label.

**A toolbar field's description is no longer seen.** It is drawn for assistive
technology alone, so an instruction written there, "Use mm/dd/yyyy" or "Up to 3
items", now reaches a screen reader's user and nobody else, and a development
build warns once when a field in a bar is given one. Move the instruction into
the label or out of the bar, or pass `fieldDensity="comfortable"` to the
`Toolbar`, which draws its fields' labels above their boxes and their
descriptions under them.

An error is drawn under the box while the field is invalid, so the bar grows by
that line, below the box, for as long as it lasts. A SearchField keeps its label
out of sight, its magnifier saying what it is for. A field in a popover, menu,
dialog or sheet opened from the bar, ColorPicker's and SearchView's included, is
drawn as anywhere else.

A SearchField in a bar is a 40px pill rather than Kanso's one size, 48px, so it
lines up with the other compact fields and leaves the bar at 64px; Kanso's
SearchField page has no compact size, so this is the library's departure from
it. Pass `fieldDensity="comfortable"` to keep the 48px pill.

A required field's label now ends in a space and an asterisk, `Label *`, where
it ended in `Label*`. The space is a no-break space inside the `aria-hidden`
mark, so the accessible name is still the label alone, but a test reading the
label's whole `textContent` sees `Label\u00A0*`.

### 0.58.0

#### Dialog and Sheet move to Kanso

Dialog and Sheet take Kanso's look, as the families before them did. Every name
and prop still compiles, but this changes what a call site draws:

- **Dialog is Kanso's question**: the `surface` fill with Kanso's 28px corner
  and `shadow-3`, between 280 and 400px wide, where it was 560 at most, with
  16px of room around it over the scrim, where it had 24. It pads 24 all round
  and leaves 16 between the title, the body and the actions, where the actions
  had 24 above them. The title is set in the voice face at 26/32 and weight 300,
  and the body in `ink-muted` at 15/22. It rises 16px as it fades in over 300ms,
  and under reduced motion only fades; it used to scale in. A dialog of the
  default role still fills the window below 600px, in Kanso's colours, with its
  title at 22/28 and `divider` hairlines.
- **Use the library's buttons for the answers.** Kanso's dialog puts Cancel
  first as a `text` button and the action last as the ink `filled` button, or
  `critical` for a destructive one, whose label says what it does. A story or a
  call site that drew both answers as text buttons still renders, in the colours
  it asked for.
- **Sheet is Kanso's task sheet**: the `surface` fill with `shadow-3`. The
  bottom sheet has Kanso's 28px corner on its top corners, 20px at its sides and
  a 36 by 4 handle in `outline` 10px below its top edge, where it had a 32 by 4
  bar between 22px above and below. The side sheet is 360px wide, where it was
  400, never wider than the window less 32px, with the 28px corner on its inner
  corners, where it had 16, and 24px all round. The title row holds the title,
  in the voice face at 22/28 and weight 300, and Close, 8px apart; the parts sit
  16px apart with no hairlines between them; and each action spans the row, so
  Kanso's one main action does, with a second stacked 8px below it rather than
  beside it and 24px under the last. Actions used to start at the leading edge
  of a 72px bar over a hairline.
- **Focus moves into a dialog or a sheet as it opens.** An alert dialog focuses
  Cancel, never a `critical` button; a dialog or a sheet focuses the first
  control in its body, then in its footer. A call site's own `autoFocus` still
  wins. It used to focus the dialog's own element, or wait for every transition
  on the page to end first after a screen reader's click, and then could take
  focus from a menu that had just returned it.
- **A dialog's or a sheet's body keeps Kanso's 16px gaps.** A body whose content
  fits draws its first and last lines 16px from the title and from the actions.
  One that scrolls is clipped 16px from them, where a dialog's was clipped 12px
  under its title, and its lines sit 4px further in, the room a focused
  control's ring needs.
- **A pending Button or IconButton draws Kanso's 24px spinner in every size**,
  where the ring was as tall as the label. It fits the 32px `xs` button with 4px
  to spare above and below.

**`--kui-*` overrides aimed at a dialog or a sheet need Kanso's names.** An
override of a Material Design property still reaches every component that has
not moved and silently stops reaching these two. Override the property on the
right:

| No longer reaches a dialog or a sheet                                                                                 | Override instead                                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--kui-color-surface-container-high` (Dialog), `--kui-color-surface-container-low` (Sheet)                            | `--kui-color-kanso-surface`                                                                                                                       |
| `--kui-color-on-surface`, and `--kui-color-on-surface-variant` for a sheet's title                                    | `--kui-color-ink`                                                                                                                                 |
| `--kui-color-on-surface-variant`, for a dialog's body and a sheet's handle                                            | `--kui-color-ink-muted` for the body, `--kui-color-outline` for the handle                                                                        |
| `--kui-color-outline-variant`, for the full-screen dialog's hairlines and the sheet's                                 | `--kui-color-divider` for the full-screen dialog; a sheet has none                                                                                |
| `--kui-color-secondary`, for the ring on a body that scrolls and on a sheet's handle button                           | `--kui-color-focus-ring`                                                                                                                          |
| `--kui-shadow-elevation3` (Dialog), `--kui-shadow-elevation1` (Sheet)                                                 | `--kui-shadow-kanso-3`                                                                                                                            |
| `--kui-radius-xl` (Dialog and the bottom sheet), `--kui-radius-lg` (the side sheet), `--kui-radius-pill` (the handle) | `--kui-radius-kanso-3xl`; nothing for the handle, whose 2px corners are Kanso's own                                                               |
| `--kui-typography-headline-small-*`, `--kui-typography-title-large-*`, for the titles                                 | `--kui-typography-t-section-font`, `-weight` and `-tracking`; the centred dialog's 26/32 is Kanso's own, the rest take `-size` and `-line-height` |
| `--kui-typography-body-medium-*`, for a dialog's body                                                                 | `--kui-typography-t-body-*`; the 22px line is Kanso's own                                                                                         |
| `--kui-spacing-*`                                                                                                     | `--kui-spacing-kanso-*`                                                                                                                           |
| `--kui-motion-duration-medium1`, for a dialog's entry                                                                 | `--kui-motion-duration-medium2`, Kanso's medium; the curve is still `--kui-motion-easing-emphasized-decelerate`                                   |

Nothing is deprecated: no prop or value of either component changes.

### 0.59.0

0.59.0 moves a family to Kanso and takes a kanso-ui-core release that checks a
product's colours more strictly. Each has its own part below.

#### Snackbar, Tooltip and EmptyState move to Kanso

Snackbar, Tooltip and EmptyState take Kanso's look, as the families before them
did. Every name and prop still compiles, but this changes what a call site draws
and, for a snackbar, how long it stays:

- **Snackbar is Kanso's strip on ink**: the `ink` fill with a 12px corner and
  `shadow-2`, as wide as the window less its margins and at most 560px in a wide
  one, 48px tall on one line, with 6px of padding and 16 at the start. The
  message is in `on-ink` at 14/20. Its action is the library's `text` Button and
  its close button the library's IconButton, both 36px tall with a 48px press
  area, the action in `accent-on-ink` and the close glyph in `on-ink`. Every
  focus ring on the strip is `accent-on-ink`. It rises 16px as it fades in over
  300ms, and under reduced motion only fades, where it used to stop outright.
- **A failure's glyph is `on-ink`**, where it was the inverse error colour. Its
  warning shape, rather than its colour, is what sets it apart from a
  confirmation, and it is 12px from the words, where it was 8.
- **Escape closes a snackbar while focus is inside it.**
- **A snackbar is announced politely, by a status region of its own.**
  `Snackbar` renders a visually hidden `role="status"` where it is mounted,
  before any message arrives, and writes each message's words into it a frame
  after its strip appears. The strip's content no longer has React Aria's
  `role="alert"`, so nothing interrupts a screen reader for a confirmation. A
  test that found a message by the `alert` role finds it by its words in the
  strip, or reads the `status` region; one that matched the words with
  `getByText` now finds two copies, the strip's and the region's.
- **Snackbar timing.** A message alone is shown for 6 seconds, where it was 5,
  and a shorter `timeout` is lengthened to 6 seconds, where 4 was the least. A
  `timeout` given with an action is lengthened to 10 seconds. Either one warns
  once in development. A message with an action and no `timeout` still stays
  until it is taken or closed, as it already did; that is not new. A message
  that stays holds nothing up: the next one added replaces it, closing it.
- **Tooltip is Kanso's label on ink**: the `ink` fill with an 8px corner and
  `shadow-2`, its text in `on-ink` at 12/16 and weight 500, padded 6px by 10px
  and at most 240px wide, where it was 320. It fades in over 150ms and appears
  at once under reduced motion.
- **A tooltip opens below its control by default**, 4px away, where it opened
  above it 8px away, and shows after 500ms of hover, where React Aria's default
  was 1500ms. It still shows at once on focus. Pass `side="top"` and
  `sideOffset={8}` to keep the old placement, and `delay={1500}` to keep the old
  timing. Kanso puts a tooltip on an icon-only control alone: a button whose
  name is written on it needs none.
- **A tooltip is its control's name, and no longer describes it, by default.**
  React Aria described the control by the tooltip while it was open, so a button
  named `Search` with a `Search` tooltip was read as "Search, button, Search".
  The new `purpose` prop says which the label is: `name`, the default, leaves
  the control with no description, so give the control an `aria-label` of the
  same words; `hint` keeps the description, for a shortcut or a word the name
  does not hold. A tooltip a call site relied on to describe its control takes
  `purpose="hint"`.
- **EmptyState's column layouts draw the four status marks** — circle, pill,
  diamond and square, outlined, at their large size — in place of the 64px mark
  holding `icon`. The title is in the voice face at 22/28 and weight 300 in
  `ink`, the line in `ink-muted` at 15/22 and at most 320px wide, the column
  padded 32px above and below and 20 at the sides, its parts 12px apart. The
  button is Kanso's 48px `accent` Button for `first`, where it was `filled`, and
  the `tonal` one for `status`, where it was `outlined`.
- **EmptyState's rows keep their layout in Kanso's colours**: the inline row's
  icon sits in a 40px `container` circle in `ink`, and `done`'s check is `ink`.

**`--kui-*` overrides aimed at these three need Kanso's names.** An override of
a Material Design property still reaches every component that has not moved and
silently stops reaching these. Override the property on the right:

| No longer reaches a snackbar, a tooltip or an empty state                                       | Override instead                                                                                     |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `--kui-color-inverse-surface`                                                                   | `--kui-color-ink`                                                                                    |
| `--kui-color-inverse-on-surface`                                                                | `--kui-color-on-ink`                                                                                 |
| `--kui-color-inverse-primary`, for a snackbar's action                                          | `--kui-color-accent-on-ink`, which also draws the snackbar's focus rings                             |
| `--kui-color-inverse-error`, for a failure's glyph                                              | nothing: the glyph is `on-ink`                                                                       |
| `--kui-color-primary-container`, `--kui-color-on-primary-container`, for an empty state's marks | nothing for the column's marks, which are `ink`; `--kui-color-container` for the row's circle        |
| `--kui-color-surface-container-highest`, for a status's mark                                    | nothing: a status draws the same marks                                                               |
| `--kui-color-primary`, for an empty state's button and `done`'s check                           | `--kui-color-accent` for the `first` button; `--kui-color-ink` for the check                         |
| `--kui-color-on-surface-variant`, for an empty state's line                                     | `--kui-color-ink-muted`                                                                              |
| `--kui-radius-xs`                                                                               | `--kui-radius-kanso-md` for a snackbar, `--kui-radius-kanso-sm` for a tooltip                        |
| `--kui-radius-pill`, for an empty state's marks                                                 | `--kui-radius-kanso-pill` for the row's circle; the status marks' shapes are their own               |
| `--kui-shadow-elevation3` (Snackbar)                                                            | `--kui-shadow-kanso-2`, which a tooltip now casts too                                                |
| `--kui-typography-body-medium-*` (Snackbar), `--kui-typography-body-small-*` (Tooltip)          | `--kui-typography-t-body-small-*` for a snackbar, `--kui-typography-t-caption-*` for a tooltip       |
| `--kui-typography-label-large-*`, for a snackbar's action                                       | the `text` Button's own type                                                                         |
| `--kui-typography-title-large-*`, `--kui-typography-body-medium-*`, for an empty state          | `--kui-typography-t-section-*` for the title, `--kui-typography-t-body-*` for the line               |
| `--kui-sizing-control-sm`, `--kui-sizing-control-md`, for a snackbar's action and close button  | nothing: both are Kanso's 36px                                                                       |
| `--kui-sizing-control-sm`, for an empty state's mark                                            | `--kui-sizing-kanso-control-md` for the row's circle, `--kui-sizing-kanso-control-lg` for the button |
| `--kui-state-layer-opacity-hover`, `-focus` and `-pressed`, for a snackbar's controls           | `--kui-state-layer-opacity-kanso-hover`, `-focus` and `-pressed`, which Button's layers draw         |
| `--kui-spacing-*`                                                                               | `--kui-spacing-kanso-*`                                                                              |
| `--kui-motion-duration-medium1`, for a snackbar's entry                                         | `--kui-motion-duration-medium2`; the curve is still `--kui-motion-easing-emphasized-decelerate`      |

**Deprecated: `icon` on EmptyState's column layouts.** On `first` and `status`
at the default size it still compiles, draws nothing, and warns once in
development; remove it. The inline row, `size="inline"`, still draws its icon.

#### kanso-ui-core 0.8.0: a product's action on ink holds 4.5:1 under its layers

kanso-ui builds on `@kanso-labs/kanso-ui-core` 0.8.0, which holds a product's
`accentOnInk` to more than it did. That is the colour of a snackbar's action on
the `ink` strip, and the action lays it over the strip at 8%, 10% and 12% when
hovered, focused and pressed, which brings the ground nearer the label.

- **`defineProductTheme` throws for a palette it accepted before.** It checks
  `accentOnInk` on `ink` under the 12% pressed layer as well as at rest, in both
  schemes, and throws a `ProductThemeError` whose `failures` hold one with the
  `foreground` `accent-on-ink` and the `ground`
  `accent-on-ink at pressed over ink` for a palette below 4.5:1 there. A theme
  built at module scope, as it should be, throws as the module loads, so build
  it once in a test before taking this release. Move `accentOnInk` further from
  `ink` in the scheme the failure names until it holds.
- **The Neon and Terminal demo schemes' `accent-on-ink` is deeper**, `#a40384`
  and `#046928`, so their snackbar action holds 4.5:1 hovered, focused and
  pressed. A scheme copied from either keeps the old value until it takes the
  new one.

### 0.60.0

0.60.0 moves the navigation family to Kanso.

#### AppBar, Breadcrumbs and Tabs move to Kanso

AppBar, Breadcrumbs and Tabs take Kanso's look, as the families before them did.
Every name and prop still compiles, but this changes what a call site draws,
Tabs' default layout among it:

- **AppBar is Kanso's phone top bar by default**: 56px on `paper` with no
  divider, where it was 64px on `surface`, its slots in `ink`. `md` and `lg` add
  Kanso's page head under it — the kicker as the date line in `t-label` at
  weight 500 and `ink-muted`, the headline in `t-headline` (`md`) or `t-display`
  (`lg`), and the subtitle in `t-body-small` and `ink-muted`, 8px under the top
  bar and 24px above the bar's foot. The bars are 128px and 140px, 150px and
  162px with a subtitle, and a kicker adds 20. `sm` and a collapsed bar set the
  headline in `t-section`, 22/28 in the voice face. Collapsing keeps its motion,
  and `useAppBarScroll` counts on a 56px bar.
- **AppBar's `scrolled` draws a `divider` hairline** under the bar, where it
  filled the bar with `surface-container`. The fill no longer changes.
- **AppBar has a `web` variant**, `variant="web"`: Kanso's 64px web app bar with
  a `divider` below, one row at every `size`, its default inset 24px, with a new
  `search` slot in a `<search>` landmark, the field filling up to 480px in the
  middle of the bar. Narrower than Kanso's 840px, the search shrinks before the
  headline does. The web bar's headline names the product and is plain text, not
  a heading, since the page's title is the page's own `h1`: pass `headingLevel`
  to make it one. A phone bar's headline is still its `h1`.
- **Breadcrumbs sits in a `<nav>` landmark named "Breadcrumbs"**, in the
  reader's language. An `aria-label` or `aria-labelledby` given to the trail
  names the landmark rather than the list; `className`, `style` and `ref` stay
  on the list. A test that found the trail by the `navigation` role and no name
  now finds it by that name.
- **The trail is 14/20 at weight 500 in `ink-muted`**, 6px between its parts,
  its links underlined in `outline` and at least 32px tall, the current page in
  `ink` at weight 600 with no underline, and each chevron 18px.
- **Tabs' default `layout` is `scrollable`**, where it was `fixed`: each tab is
  its label's width, 8px of room either side and 8px apart, so labels are 24px
  apart, in a bar that scrolls sideways and never wraps. A bar that needs equal
  sections passes `layout="fixed"`, which is deprecated.
- **Tabs are Kanso's**: 48px, the label in `t-label-strong` at weight 500 in
  `ink-muted`, and in `ink` at weight 600 when selected, over a `divider`
  hairline, with a 3px `ink` indicator the label's width under it, which still
  slides and stops under reduced motion. Hover, focus and press lay Kanso's 8%,
  10% and 12% layers over a tab and draw its label in `ink`, and the ring is
  Kanso's 2px of `focus-ring` 2px outside. An icon sits before the label at
  20px, 6px from it, on every bar: a tab with an icon is 48px, where it stacked
  the icon over the label at 64px. A badge sits 6px after the label, where it
  sat on a stacked icon. The list is padded 4px for the ring and pulled back out
  by a -4px margin.

**`--kui-*` overrides aimed at these three need Kanso's names.** An override of
a Material Design property still reaches every component that has not moved and
silently stops reaching these. Override the property on the right:

| No longer reaches an app bar, a trail or a tab bar                                  | Override instead                                                                    |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `--kui-color-surface` (AppBar)                                                      | `--kui-color-paper`                                                                 |
| `--kui-color-surface-container`, for a scrolled bar                                 | `--kui-color-divider`, for the hairline a scrolled bar draws                        |
| `--kui-color-on-surface`                                                            | `--kui-color-ink`                                                                   |
| `--kui-color-on-surface-variant`                                                    | `--kui-color-ink-muted` for text; `--kui-color-ink` for an app bar's trailing icons |
| `--kui-color-primary` (Tabs)                                                        | `--kui-color-ink`, for the selected label and the indicator                         |
| `--kui-color-secondary` (Tabs)                                                      | nothing: the secondary bar draws as the one bar                                     |
| `--kui-color-outline-variant` (Tabs)                                                | `--kui-color-divider`, for the hairline                                             |
| `--kui-typography-title-large-*`, for `sm` and a collapsed bar                      | `--kui-typography-t-section-*`                                                      |
| `--kui-typography-headline-medium-*`, `--kui-typography-display-small-*`            | `--kui-typography-t-headline-*` (`md`), `--kui-typography-t-display-*` (`lg`)       |
| `--kui-typography-label-medium-*`, for a kicker                                     | `--kui-typography-t-label-*`                                                        |
| `--kui-typography-title-medium-*`, `--kui-typography-label-large-*`, for a subtitle | `--kui-typography-t-body-small-*`                                                   |
| `--kui-typography-label-large-*` (Breadcrumbs)                                      | `--kui-typography-t-body-small-*`                                                   |
| `--kui-typography-title-small-*` (Tabs)                                             | `--kui-typography-t-label-strong-*`                                                 |
| `--kui-state-layer-opacity-hover`, `-focus` and `-pressed` (Tabs)                   | `--kui-state-layer-opacity-kanso-hover`, `-focus` and `-pressed`                    |
| `--kui-spacing-lg`, for an app bar's default inset                                  | `--kui-spacing-kanso-lg`, and `--kui-spacing-kanso-2xl` for the web bar             |
| `--kui-spacing-xs`, between an app bar's slots and its text                         | `--kui-spacing-kanso-xs`                                                            |
| `--kui-spacing-*` (Breadcrumbs, Tabs)                                               | `--kui-spacing-kanso-*`                                                             |
| `--kui-radius-pill`, for the indicator's corners                                    | nothing: the indicator's 3px corners are its own                                    |

**Deprecated, and warning once in development:**

- **AppBar's `align="center"`.** Kanso's bars start their text at the start. It
  still centres the text; leave `align` out.
- **Tabs' `variant="secondary"`.** Kanso has one tab bar, which a secondary bar
  now draws; leave `variant` out.
- **Tabs' `layout="fixed"`.** It still divides the bar into equal sections;
  leave `layout` out for Kanso's bar, which scrolls.

#### Menu, NavigationBar and NavigationPane move to Kanso

Menu and NavigationBar take Kanso's look, and NavigationPane is new. Every name
and prop still compiles, but this changes what a call site draws, and
NavigationBar loses its wider form:

- **NavigationBar has one form at every width.** From 600px it drew each
  destination as a horizontal pill, icon beside label, centred in the bar; it
  now keeps the phone form everywhere — icon over label in equal columns. Kanso
  puts the same destinations in a `NavigationPane` from 840px, so render the bar
  below that width and the pane from it. No prop selected the wider form, so
  there is nothing to keep it with.
- **NavigationBar is Kanso's**: 72px on `kanso-surface` with a `divider`
  hairline along its top, 8px above the destinations, 12px below and 4px at the
  ends, where it was 64px on `surface-container` with no padding. Each
  destination is a 56 by 32 pill holding the 24px icon, and its label in
  `t-caption` at weight 500, 4px under it, both in `ink-muted`. The current pill
  is `ink` with its icon in `on-ink`, and its label `ink` at weight 700. Hover,
  focus and press lay Kanso's 8%, 10% and 12% layers on the pill, the ring is
  Kanso's 2px of `focus-ring` 2px outside the destination, and the pill still
  fades over 150ms, at once under reduced motion.
- **NavigationBar's bottom padding replaces its 12px**, where a call site's
  padding added to the 64px row. A bar clearing a phone's home indicator passes
  `calc(12px + env(safe-area-inset-bottom))` rather than
  `env(safe-area-inset-bottom)` alone.
- **A destination takes `currentIcon`**, Kanso's filled form of its icon, drawn
  while it is current, in the bar, the pane and the rail alike.
- **NavigationBar sets `--kui-color-ring` to its surface**, so a badge's ring
  reads as a gap in the bar and as a cut in the current destination's ink pill.
- **NavigationPane is new**: Kanso's 248px column of destinations on `paper`,
  with `NavigationPane.Item` and `NavigationPane.Section`. An item is 44px, its
  22px icon and its label in `ink-muted`, and a `trailing` figure in mono; the
  current item is lifted onto `kanso-surface` with `shadow-1` and an `accent`
  selection bar, its label `ink` at weight 600. A count badge sits between the
  icon and the label, and a label the reader has enlarged wraps, growing its
  row. A section heads its items with an `h2`. The pane has no motion.
- **Menu is Kanso's**: `kanso-surface` with a 12px corner and `shadow-2`, at
  least 220px wide and 4px above and below its items, where it was
  `surface-container-low` with a 4px corner, at least 112px and 8px. It fades in
  and out over 300ms, at once under reduced motion, where it grew from its
  corner. An item is 44px, where it was 48px, 16px in at either end with 12px
  between its parts, its label in `t-body` and `ink`, its icon 20px in
  `ink-muted`, and its shortcut in mono at 12/16 and weight 500 in `ink-muted`.
  Hover, focus and press lay Kanso's 8%, 10% and 12% layers, and the ring is
  Kanso's 2px of `focus-ring`, drawn inside the item. A divider has 4px either
  side, and a section's heading is `t-label` in `ink-muted`.
- **`collectionSizes.menuRow` is 44**, where it was 48, since a menu item is
  Kanso's 44px. A virtualized menu laid out on the constant follows it.
- **A chosen menu item keeps the surface**, its check and its label at weight
  600 saying so, where it filled with `tertiary-container`.
- **A menu item takes `isCritical`**, which draws a destructive action's label
  and icon in `critical`, and `keyShortcuts`, which says the keys through
  `aria-keyshortcuts` and hides the drawn shortcut from a screen reader.

**`--kui-*` overrides aimed at these need Kanso's names.** An override of a
Material Design property still reaches every component that has not moved and
silently stops reaching these. Override the property on the right:

| No longer reaches a menu, a navigation bar or a pane                  | Override instead                                                                                                                   |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `--kui-color-surface-container-low` (Menu)                            | `--kui-color-kanso-surface`                                                                                                        |
| `--kui-color-surface-container` (NavigationBar)                       | `--kui-color-kanso-surface`, and `--kui-color-divider` for its hairline                                                            |
| `--kui-color-on-surface`                                              | `--kui-color-ink`                                                                                                                  |
| `--kui-color-on-surface-variant`                                      | `--kui-color-ink-muted`                                                                                                            |
| `--kui-color-tertiary-container`, `--kui-color-on-tertiary-container` | nothing: a chosen menu item draws no container                                                                                     |
| `--kui-color-secondary-container` (NavigationBar)                     | `--kui-color-ink`, for the current pill                                                                                            |
| `--kui-color-on-secondary-container` (NavigationBar)                  | `--kui-color-on-ink`, for the current icon                                                                                         |
| `--kui-color-secondary` (NavigationBar)                               | `--kui-color-ink` for the current label, `--kui-color-focus-ring` for the ring                                                     |
| `--kui-radius-xs` (Menu)                                              | `--kui-radius-kanso-md`                                                                                                            |
| `--kui-radius-pill` (NavigationBar)                                   | nothing for the pill, whose 16px corners are its own; `--kui-radius-kanso-md` for the destination's corner, which the ring follows |
| `--kui-shadow-elevation-2` (Menu)                                     | `--kui-shadow-kanso-2`                                                                                                             |
| `--kui-typography-label-large-*` (Menu)                               | `--kui-typography-t-body-*`                                                                                                        |
| `--kui-typography-title-small-*` (a menu section's heading)           | `--kui-typography-t-label-*`                                                                                                       |
| `--kui-typography-label-medium-*` (NavigationBar)                     | `--kui-typography-t-caption-*`                                                                                                     |
| `--kui-state-layer-opacity-hover`, `-focus` and `-pressed`            | `--kui-state-layer-opacity-kanso-hover`, `-focus` and `-pressed`                                                                   |
| `--kui-spacing-*` (Menu, NavigationBar)                               | `--kui-spacing-kanso-*`                                                                                                            |
| `--kui-motion-duration-short3` (Menu)                                 | `--kui-motion-duration-medium2`, for the fade                                                                                      |

**Deprecated, and warning once in development:**

- **NavigationRail.** Kanso's NavigationPane replaces it. It still draws as
  before; render a `NavigationPane` with the same destinations as
  `NavigationPane.Item`s.
- **NavigationTree.** NavigationPane replaces it too, and nests nothing: a group
  of destinations goes in a `NavigationPane.Section`, and deeper pages take
  `Breadcrumbs`. It still draws as before.

### 0.66.0: the library's words load a locale at a time

The words the package writes itself — a pending ring's name, `CopyField`'s
button, a `ReorderableList`'s announcements and the rest — were one module
holding all 34 locales, which every page loaded whole. Each locale is now a
chunk of its own, fetched when a page first renders in it. English is built in.

`I18nProvider` from this package is now the package's own. It takes React Aria's
props, renders React Aria's provider, and starts loading its locale's words as
it renders. A component whose words have not arrived suspends until they do, so
no label renders empty or in another language.

- **An app rendering only in English** pins it, and then changes nothing:
  `<I18nProvider locale="en-US">` around the app. English is built in, so it
  never waits.
- **With no `I18nProvider`, or one with no `locale`**, the locale is the
  browser's language, which React Aria reads once the page has hydrated, so a
  reader whose browser is not in English fetches that locale's words after
  hydration. With no `I18nProvider` at all, nothing defers that switch, so the
  page shows its nearest `Suspense` fallback while the words load. Pin a locale
  with this package's `I18nProvider`, or
  `await loadMessages(navigator.language)` before hydrating. An empty `locale`
  counts as none, as it does for React Aria.
- **Streaming server rendering and prerendering** (`renderToReadableStream`,
  `renderToPipeableStream`, `prerender`) wait for the words in the stream, so
  the HTML carries them. Nothing changes, but to hydrate without waiting,
  `await loadMessages(locale)` before `hydrateRoot`.
- **`renderToString`** cannot wait for anything, so a page in a locale whose
  words have not loaded fails to render. Call `await loadMessages(locale)`
  before it.
- **Switching locale at runtime** keeps the screen as it was until the new
  locale's words arrive, then switches. `await loadMessages(locale)` before the
  switch to make it immediate.
- **A client-only app in a locale other than English** renders after that
  locale's chunk arrives, with nothing of the components before it. Await
  `loadMessages(locale)` before the first render, or put a `Suspense` boundary
  where a fallback belongs.
- **An app importing `I18nProvider` from `react-aria-components`** rather than
  from this package loses the early load and the kept screen on a switch. Import
  it from `@kanso-labs/kanso-ui`, which the README already asks.
- **A locale's chunk can fail to load**, as any chunk can offline. A component
  whose words failed throws the failure to the nearest error boundary, once, and
  nothing tries again on its own; on the server the nearest `Suspense` boundary
  hands that part to the client. Put an error boundary around the localised
  tree, and retry by awaiting `loadMessages(locale)` and then resetting the
  boundary, from its "try again" or from an `online` listener. The words never
  fall back to English in their place.
- **Tests** that render a component in a locale other than English:
  `await loadMessages(locale)` in a `beforeAll`, so the component renders at
  once.

### 0.68.0: Tag's dashed variant takes the neutral tone alone

`TagVariant` gains `'dashed'`, and a dashed tag takes the `neutral` tone alone,
so `TagProps` is a union of a dashed tag and a filled one. Two call shapes that
compiled before no longer do:

- **A variable typed `TagVariant`, forwarded beside a tone.** Type it as
  `Exclude<TagVariant, 'dashed'>`, which is what a tag with a tone takes.
- **`TagProps` spread, then `tone` overridden.** Narrow the props first, with
  `props.variant !== 'dashed'`, or drop the `tone` and let the spread decide it.

Calls that pass a literal `variant`, or no `variant`, are unaffected.

### Changes that shipped without a breaking mark

Each of these is narrower than the ones above, but a call site written against
the earlier type stops compiling.

| Version      | What changed                                                                                                    | The edit                                                                                  |
| ------------ | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 0.28.5       | Chip's `children` is a node, where it could be a function                                                       | Pass a node.                                                                              |
| 0.30.4       | `Menu.Content`'s `className` and `style` land on the popover surface rather than on the list inside it          | Recheck styles aimed at the list, and write a function form against `PopoverRenderProps`. |
| 0.34.2       | `MenuSubmenuProps['children']` is a `[trigger, content]` tuple, where it was any array of elements              | Type a stored value as the tuple. Children written inline in JSX are unaffected.          |
| 0.36.0       | `NavigationTreeHeaderProps` and `TreeHeaderProps` are no longer exported; both described parts that are private | Drop the imports.                                                                         |
| After 0.40.9 | AppBar's `headingLevel` takes `1` to `6`, where it took any number                                              | Pass one of the six, narrowing a `number` held in a variable first.                       |
| After 0.43.7 | `SegmentedControl.Segment` requires an `id`, where it could be left out                                         | Give each segment an `id`. One without it was never part of the set's selection.          |

## Removed custom properties

An override of a property that no longer exists raises nothing and silently
stops applying, so search a stylesheet for each name here.

| Removed             | In     | Override instead                                                                                   |
| ------------------- | ------ | -------------------------------------------------------------------------------------------------- |
| `--kui-radius-full` | 0.29.0 | `--kui-radius-pill` for pill shapes, `--kui-radius-circle` for circles, or both. Each is `9999px`. |

Pills are the fully rounded ends of buttons, chips, toolbars, search fields, the
tabs' indicator and the slider and switch tracks; circles are what is round all
the way, such as Avatar, a radio button and a switch's handle. An override that
restyled every fully rounded shape sets both.

Two values changed without a rename. 0.14.0 lowered the focus and pressed
state-layer opacities, `--kui-state-layer-opacity-focus` and
`--kui-state-layer-opacity-pressed`, from 0.12 to 0.1. And since 0.36.0 the
typography roles are built on `--kui-typography-font-family-brand`,
`--kui-typography-font-family-plain` and `--kui-typography-weight-regular`, so
overriding one of those restyles every role built on it; a role's own property
still wins.

## Behaviour changes

Nothing here fails to compile. A test that finds a control by its name or its
text, or a layout that relied on a timing, may need updating.

### Snackbar durations (0.34.10)

A message alone stays for 5 seconds, where it stayed for 1.5. A message with an
action stays until the action is taken or the snackbar is closed, where it went
after 2.75 seconds. An explicit `timeout` is honoured as before, so pass one to
keep a timer on a snackbar with an action, and give a snackbar with no action
and no timer `showCloseButton` so it can be closed.

### Accessible names in the reader's language (0.36.0)

The names the library gave in English now come from React Aria's localised
strings, so they follow `I18nProvider`. In English five of them read
differently:

| Control                             | Before                        | After              |
| ----------------------------------- | ----------------------------- | ------------------ |
| SearchField's clear button          | "Clear"                       | "Clear search"     |
| Table's select-all checkbox         | "Select all"                  | "Select All"       |
| Table's column resizer              | "Resize column ‹label›"       | "Resizer ‹label›"  |
| DatePicker's trigger and its dialog | "Choose a date ‹label›"       | "Calendar ‹label›" |
| DateRangePicker's trigger           | "Choose a date range ‹label›" | "Calendar ‹label›" |

Each one still takes a prop that names it otherwise — `clearLabel`,
`selectAllLabel`, `resizeLabel` and `triggerLabel` — and passing the old words
there brings the old name back. The words the library writes itself, such as
"Loading" and "Copy", are localised the same way and read the same in English.

Two more changes reach a test by text. Currency and Avatar's initials follow
`I18nProvider`'s locale where they followed the runtime's; pass `locale` to
Currency to pin it. And a required field's label ends in an asterisk hidden from
screen readers, which changes the label's `textContent`.

### The cascade layer is kanso (0.35.0)

The compiled stylesheet's layers are `kanso.priority1` to `kanso.priority9`,
where they were `priority1` to `priority9`. An app that orders layers names
`kanso` in its order instead:

```css
@layer theme, base, kanso, components, utilities;
```

An unlayered stylesheet of the app's own still beats the library. So does an
unlayered reset, which is rarely what is meant: put the reset in a layer ahead
of `kanso`, as the README's "Ordering the library's rules" shows.

### Numbers are grouped (0.36.0)

A field's character counter and its limit are written with the locale's digits
and grouping: `12/1,200` where it was `12/1200`, and "Up to 1,200 characters"
where it was "Up to 1200 characters". `characterLimitLabel` takes a sentence of
your own.

### A single-select SegmentedControl keeps its choice (after 0.40.8)

Pressing the chosen segment of a `SegmentedControl` no longer clears it, so a
set announced as a radio group always holds a choice. Pass
`disallowEmptySelection={false}` to let a press clear it again. The arrow keys
now choose the segment they move to and wrap at either end, and Home and End
choose the first and last segment, so a test that presses an arrow finds the
choice on the segment focus moved to. `selectionMode="multiple"` is unchanged.

### A newer snackbar closes the one it replaces (after 0.40.8)

`SnackbarQueue.add` closes the snackbar on screen before showing the new one, so
its `onClose` runs and it does not come back. Messages used to wait behind the
newest and reappear one by one as it closed, which could bring back an Undo long
after its moment. `clear` now runs `onClose` too, where it closed the snackbar
silently. A call site that relied on several messages showing in turn now
combines them into one, or adds the next from the previous one's `onClose`.

### A pinned scheme paints its surface (after 0.40.8)

A `ThemeScope` with `scheme` set, and an element carrying a `colorScheme` class,
now paints its own background in that scheme's surface and its text in on
surface, and sets `color-scheme`, so native inputs and scrollbars inside follow
it. They painted nothing before, which left a dark scope's text close to
invisible on a light page. A scope with no `scheme`, and the `themeScope` class,
still paint nothing. Your own stylesheet still wins over the paint, since the
library's rules sit in a cascade layer; a `colorScheme` class on `<html>` now
gives the page its background and text colour unless you set them.

### A snackbar's timer runs at least four seconds (after 0.43.7)

`SnackbarQueue.add` lengthens a `timeout` between 0 and 4000 to 4000, the least
Material Design allows, since a message gone sooner cannot be read. `0` still
keeps the snackbar until something closes it, and a longer `timeout` is
unchanged. A test that waits for a short-lived snackbar to go now waits four
seconds, or closes it.

### A closed snackbar fades out (after 0.43.7)

A snackbar closed by its timer, its action, its close button, `close` or `clear`
now stays in the document for 150ms while it fades, where it was removed at
once. Its `onClose` still runs at the moment it is closed. A test that expects
the snackbar gone straight after closing it waits for it, or advances fake
timers by 150ms. A newer message added with `add` still replaces the one on
screen at once.

### A badge's ring follows its container (0.61.0)

A badge's 2px ring is `--kui-color-ring`, which kanso-ui-core now declares as a
colour role of its own, `paper` in both schemes. The containers that can hold a
badge set it to their own fill: Card to `kanso-surface` (`surface-sunken` for
the deprecated filled card), a selected List or Table row to `accent-soft`,
SpotlightCard to `spotlight`, Dialog, Sheet and the Menu, Select and ComboBox
surfaces to `kanso-surface`, SearchView and the date pickers' surface to
`surface-container-high`, Popover and the other anchored surfaces to
`surface-container`, and Toolbar to its `surface-container`, or
`primary-container` when vibrant. NavigationBar and NavigationPane already did.
A badge in one of those now rings itself in that fill, where it wore a `paper`
halo.

On a SpotlightCard the mark itself inverts: `on-spotlight`, with its count in
`spotlight`, the pair the card's own text is drawn in. The `ink` mark sank into
the spotlight, which is `ink` in the light scheme. The mark's fill and its
count's colour are two new custom properties, `--badge-mark-color` and
`--badge-count-color`, `ink` and `on-ink` unless something sets them. They are
the badge's own properties, set in CSS on an element around it, not colour
roles: kanso-ui-core has no such tokens, and a `ThemeScope` theme does not pass
them. The card sets them, and every surface that sets the ring to a fill of its
own sets them back to `initial`: Card, a selected List or Table row, Toolbar,
Dialog, Sheet, SearchView and every anchored surface. A badge on any of those
draws the `ink` mark again on its fill, wherever the surface renders, so an
overlay opened from the card keeps it whether it is portalled to the page or
into a `ThemeScope` inside the card. On a ground of your own that an `ink` mark
sinks into, set both beside `--kui-color-ring`.

**A theme that redeclares `--kui-color-paper` by hand no longer moves the
ring.** The badge fell back to `paper` when `--kui-color-ring` was not set, so a
page or `ThemeScope` theme moving `paper` moved the ring with it.
`--kui-color-ring` is now always set, to the default `paper`, so such a theme
draws the ring in the old `paper`, a halo on the new one. Set `--kui-color-ring`
beside `--kui-color-paper`, to the same value. A product theme from
`defineProductTheme` needs nothing: `paper` is not one of its roles, and a
product that sets `ring` sets it on purpose.

### A pinned page head follows the scroll (after 0.70.2)

A `pinned` `AppBar` at `md` or `lg` with no `collapsed` moves with the page it
sits in until its 56px top bar is what is left. It stayed at its full height
before. Pass `collapsed={false}` to keep that. A bar given `collapsed` as `true`
or `false` is unchanged.

- **Take the wiring out** of a pinned bar inside its scroller: `collapsed`,
  `scrolled`, the scroll handler, and the scroller's `overflow-anchor: none`.
  Add `scroll-padding-block-start: 56px` to the scroller. That is the top bar's
  height, so add any padding of the bar's own, and raise it with the text.
- **CSS of your own on the bar** must not set `inset-block-start` or `position`,
  and a wrapper only as tall as the bar holds it open.
- **`useAppBarScroll`** needs no change. A bar `pinned` inside its scroller,
  given the hook's `ref`, follows the scroll as well: there `collapsed` stays
  `false` and `collapseAfter` has no effect. A bar beside its scroller collapses
  as it did. With the hook's `ref`, `collapsed={false}` does not hold the bar
  open either, so an app that wants that gives the bar a `ref` of its own.
- **At larger text sizes the bar is taller at rest.** Its top bar keeps room for
  the headline and the subtitle it shows once collapsed: at 200% an `md` bar
  with a subtitle is 252px, where it was 210px.
- **A half-transparent colour of your own on the bar** looks denser, and
  unevenly so, even before the page scrolls: the bar is painted in it more than
  once, to cover the headline leaving under its top 56px. Give the bar an opaque
  colour.
- **Something sticky under the bar** sticks at the top bar's height, 56px, not
  at the bar's full height, which would leave a gap.
- **The headline and the subtitle are in the document twice**, the second time
  in the top bar, `inert` and hidden from a screen reader. A test that finds one
  by its text finds both, so find the headline by its `heading` role. An element
  passed as either is mounted twice, so keep state, a `ref` and an `id` off it.
- **A headline hyphenates only words longer than a phone's line**, at every
  size, and none where the browser does not support `hyphenate-limit-chars`. A
  word too wide for its line there breaks without a hyphen.

### A pinned page head's headline travels into the top bar (after 0.73.0)

The headline of a `pinned` `AppBar` at `md` or `lg` that follows its page now
shrinks and slides into the place of the top bar's title as the page scrolls,
and the title takes over there. The two faded across, each in its own place. No
prop changes, and nothing has to be done for it.

It still fades across, as before, where the bar has a `collapsedHeadline` or is
`align="center"`, for a reader who has asked for less motion, and in a browser
without scroll-driven animations. A bar held by `collapsed` is unchanged.

- **A test that reads opacities** may need a change. The two titles change over
  later, once the headline is in the title's place, and in a step where they are
  the same words there: from that offset on the title is whole and the headline
  is not drawn. Where the title has fewer of the words, as of a headline of
  several lines, they cross over the next 16px. The two opacities add up to one
  at every offset, as before; in 0.74.0 they did not, since both titles were
  whole for a few pixels.
- **A test that reads where the heading is** finds it transformed: from the
  first pixel of scroll `getBoundingClientRect` gives the box it is drawn in,
  smaller than the one it is laid out in. The heading takes no pointer once it
  has gone.
- **The headline is in the document twice**, as before, the second time `inert`
  and hidden from a screen reader. Find it by its `heading` role.
- **CSS of your own on the heading** must not set `transform`, `translate`,
  `transform-origin`, `clip-path`, `position`, `z-index` or a background, nor
  style its `::after`, which the bar draws.
- **The heading is `position: relative`**, so something absolutely placed inside
  the headline is placed from the heading, where it was placed from the bar.
- **No element is added to the bar's row or taken from it**, and the page head
  clips nothing: a menu or a focus ring that hangs out of it shows as before.
  The heading itself is clipped to its first line, and only once it has gone,
  where it had several.
- **A headline wider than the room between the slots** fades at the end of that
  room as it shrinks, and the title that takes over ends in an ellipsis as
  before. A page that stops half way rests on the faded one. In a bar whose own
  colour is half transparent such a headline still fades across in place, since
  a colour one sees through cannot hide the words that do not fit. So does one
  that would end past the edge of the page beside a very wide slot, and one of
  several lines in type sizes of your own that leave its later lines no time to
  go.
- **The heading's box is as wide as its words** beside a very wide slot, where
  the full width would scroll the page sideways as it moves. An outline or a
  focus ring on it is then that wide, and `text-align` moves nothing in it.
  Anywhere else the box is as wide as before.
- **The page's subtitle goes later**: as the top bar covers it, where it went
  with the headline before that. The top bar's comes in where it does, once the
  headline is clear of its place, rather than with the title. Under one line it
  is there with the title, and under several lines some way after it. Beside a
  slot taller than the top bar the two hand over later, with neither in sight
  for up to 19px.
- **A short page that ends as one subtitle hands over to the other**, with the
  page's own part covered and the headline still in the way of the top bar's,
  has its headline fade across in place. That is 18px of page length at `md` and
  15px at `lg`, up to 30px beside a tall slot, under a headline of one line with
  a subtitle. Where the page changes length while it rests on the way, it
  changes from one to the other at the top of the page, once the bar has gone
  by, or at the end of the page.
- **At rest the headline is drawn where it was.** In Firefox, on a screen of
  scale 1.5 or 2, one whose top is between two pixels may be up to one device
  pixel lower.
- **In Chromium the titles change with the scroll again (after 0.74.1).** In
  0.74.1 that change ran on the main thread and came one frame late: scrolling
  up, the title stood one frame longer. While the main thread was busy it did
  not come at all. It runs on the compositor now, as the rest of the travel
  does.
- **In a column that starts between two pixels**, as a centred one of an odd
  width, the headline starts to move one frame late in Chromium, each time a
  scroll starts from the top. It is drawn there without its travel, at its full
  size. While the main thread is busy as the scroll starts, that lasts until it
  is free. Where that first frame is already past the end of the shrinking, as
  after a jump, the headline is a few frames late on the next way up as well,
  and after a jump past the change of titles the title stands one frame longer.
  A way back up with no jump before it has none of that. A column on a whole
  pixel has none of this at all, unless the page or the window changed size on
  the way, or reduced motion went off there: a way back up is then late for as
  long as the main thread is busy, as it was in 0.74.0.
- **A column in the middle moves by half of what the page beside it gains or
  loses**: a scrollbar that takes room, a panel after the column that opens or
  closes, a margin or a padding of what holds it. From 0.74.0 to 0.74.3 the
  headline could then rest half a pixel to the side in Chromium and Firefox,
  until the page was scrolled or the window resized. 0.74.4 measures the bar
  again a frame after a scrollbar of what scrolls it has come or gone. The
  releases after 0.74.4 look at where the bar is once anything it is in is wider
  or narrower, has another `class` or `style`, or is at the end of a transition
  or an animation. They measure it once it has stood in one place for two frames
  with no animation around it that may move it, or for half a second whatever
  runs there, and again as a transition or an animation of what it is in ends,
  is cancelled or gives way to another. The end of an animation that runs on the
  scroll does so too, but not once that scroll has measured a page that has
  grown or shrunk. Until then the bar keeps the state it had. A change of width
  is answered within two seconds, wherever the bar is by then, so under an
  animation that never ends it comes that much later than in 0.74.4. Anything
  else that moves it for longer leaves it as it was until a transition or an
  animation of what it is in ends, or a style written by script is left alone. A
  column that moves while all of that stays as it was keeps its state until the
  bar is measured again, and so does one in a shadow root for anything outside
  that root but the width of the page.
- **A column that is brought back with nothing to tell of it** is right at rest
  in 0.74.4 and not in the releases after it. 0.74.4 answers a scrollbar and
  nothing else that moves the column, so it is wrong while the column is away
  and right once it is back. The releases after it measure the bar where it was
  taken, are right there, and keep those numbers if it comes back with no end of
  a transition or an animation, no change of width and no `class`, `style` or
  `dir` written around it: an attribute of your own that is taken away, a rule
  of the page that goes, or an animation that is paused and set back by its
  `currentTime`. The headline then gives way to the title too early or too late
  until the bar is measured again. Write a `class` as you bring it back, or move
  it by a transition. A column or a bar that you move on the scroll itself may
  be measured on the way as well, and keep those numbers at the top of the page.
  In Chromium its headline may then rest a fraction of a pixel to the side.
- **`scrollbar-gutter: stable`** on what scrolls keeps the room of its scrollbar
  free in Chromium and Firefox, so the column does not move at all there. In
  WebKit a scrollbar styled with `::-webkit-scrollbar` still took its room as it
  came, and moved the column.
- **The top bar's text fades by the line**, where the block around the two lines
  did. A test that reads the opacity of the block finds it at 1, or at 0 at the
  top of the page in a bar whose button gives up its label.
- **In Safari 26.0 to 26.3** the headline may be a frame behind the page. Those
  versions run scroll-driven animations on the main thread, and Safari 26.4 does
  not.
