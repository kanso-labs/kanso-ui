# Kanso UI

[![npm version][npm-version-shield]][npm]
[![npm downloads][npm-downloads-shield]][npm]
[![License][license-shield]][license] [![Build][build-shield]][build-workflow]
[![Test][test-shield]][test-workflow] [![Coverage][coverage-shield]][codecov]

A React component library built on [StyleX](https://stylexjs.com) and
[React Aria Components](https://react-aria.adobe.com), with design tokens
sourced from a single
[W3C Design Tokens (DTCG)](https://design-tokens.github.io/community-group/format/)
file and compiled via [Style Dictionary](https://styledictionary.com).

Every component is documented in Storybook, published from the latest release at
**[kanso-ui.kansolabs.org](https://kanso-ui.kansolabs.org/)**, under the design
system's groups: Actions, Selection, Inputs, Content, Status, Feedback,
Navigation and Layout.

## Installation

```bash
npm install @kanso-labs/kanso-ui
```

Coming from an earlier 0.x release? [`UPGRADING.md`](UPGRADING.md) lists every
breaking change on the way to 1.0, with the edit each one asks for.

## Usage

```tsx
import { Button } from '@kanso-labs/kanso-ui'

function Example() {
  return <Button>Click me</Button>
}
```

Components render correctly with no further setup. Importing from the package
pulls in the stylesheet the library compiles, every design token has a built-in
default, in both light and dark (following the OS unless the app pins a scheme),
and every component sizes itself with `box-sizing: border-box` rather than
leaving that to a reset you supply.

A bundler is what resolves that stylesheet, so the package always loads through
one. The main entry imports `./styles.css` itself and Node has no loader for
CSS, so in plain Node an `import` or a `require()` of `@kanso-labs/kanso-ui`
throws `ERR_UNKNOWN_FILE_EXTENSION`; `@kanso-labs/kanso-ui/date` is the one
entry plain Node can load. A server renderer or a test runner that leaves
dependencies to Node takes one setting to hand this package to its bundler
instead, and [Server rendering and tests](#server-rendering-and-tests) gives it
for Vite, Vitest and Jest.

The same stylesheet is published on its own, as
`@kanso-labs/kanso-ui/styles.css`, for CSS that loads it apart from the
JavaScript: an `@import` in a stylesheet of your own, or a `<link>`. It adds the
rules and nothing else, so it is not a way round the main entry's own import.

`className` and `style` reach the element a component renders, so a component is
positioned from the call site like any other element:

```tsx
<Card className="col-span-2" style={{ marginBlockStart: '2rem' }} />
```

### Ordering the library's rules

StyleX compiles the library's own rules into one CSS cascade layer, named
`kanso`. A stylesheet of your own that is not layered beats every rule in it
wherever the two meet — no specificity contest, and no `!important`.

CSS that is layered takes its place from the order its layers are named in, so
an app whose CSS is layered names the order. Tailwind v4 writes its preflight
into `base` and its utilities into `utilities`; put `kanso` between them, so a
utility on the call site wins and the preflight does not empty a button:

```css
@layer theme, base, kanso, components, utilities;
@import 'tailwindcss';
```

A reset that is not layered — Tailwind v3's preflight, or a normalize sheet —
beats every layered rule, the library's included, and turns a filled button
transparent. Give it a layer ordered before `kanso`:

```css
@layer reset, kanso;
@import 'modern-normalize.css' layer(reset);
```

A layer's place is fixed where it is first named, so the statement goes at the
top of the stylesheet your app loads first, ahead of the library's.

### React Aria utilities

The components are built on
[React Aria Components](https://react-aria.adobe.com), and the utilities an app
needs around them come from this package too: `I18nProvider` and
`RouterProvider`, `Collection`, `VisuallyHidden`, `Focusable` and `Pressable`,
`SharedElement` and `SharedElementTransition`, `Virtualizer` with its layouts,
the `useFilter`, `useListData`, `useTreeData` and `useAsyncList` hooks,
`useDragAndDrop` with `useDrag`, `useDrop`, the drop item guards and
`DIRECTORY_DRAG_TYPE`, `useLocale`, `parseColor` and `getColorChannels`,
`TokenFieldValue`, and the `Key`, `Selection`, `SortDescriptor`, `PressEvent`,
`HoverEvent`, `KeyboardEvent` and `FocusableElement` types.

`KeyboardEvent` is React Aria's, which is React's with `continuePropagation()`
added. It is what `onKeyDown` and `onKeyUp` take on the fields and controls
React Aria handles the keyboard for: `TextField`, `Select`, `Checkbox`,
`Switch`, `Chip` and the rest. `Button`, `IconButton`, `Fab` and `Link` hand
those handlers React's own, as does a component that renders a plain element,
such as `Card`. `onHoverStart` and `onHoverEnd` take `HoverEvent` wherever a
component has them.

A virtualized collection needs to be told how tall its rows are, and
`collectionSizes` is what the collections here measure — `listRow`, `menuRow`,
`tableRow` and the rest — so a `Virtualizer`'s `layoutOptions` take a number the
components agree with rather than one guessed at the call site.

The collection inside a `Virtualizer` is its own scroll container, so give the
`List` itself its height and `overflow-y: auto`, through `className` or `style`.
React Aria sizes a page of Page Up and Page Down from the collection's own box,
so one left to grow to its full height inside a scrolling wrapper is one page
long, and the keys jump from one end of it to the other.

```tsx
import { I18nProvider, useListData } from '@kanso-labs/kanso-ui'
```

**Do not install `react-aria-components` alongside this package.** A second copy
of the library carries a second set of contexts, and the two never meet: a
`Button` placed inside a `Sheet` from this package opens nothing when the
trigger context it looks for belongs to your copy. Everything above is the same
object the components use, which is what keeps them talking to each other.

### Date values

The date components — `DatePicker`, `DateField`, `Calendar`, `RangeCalendar`,
`DateRangePicker` and `TimeField` — take the values
[`@internationalized/date`](https://react-spectrum.adobe.com/internationalized/date/)
builds, and this package publishes them at its own `./date` subpath:

```ts
import {
  CalendarDate,
  getLocalTimeZone,
  today,
} from '@kanso-labs/kanso-ui/date'
```

**Do not install `@internationalized/date` alongside this package.** A
`CalendarDate` built from a second copy is a different class, and a `Calendar`'s
`value` rejects it. The subpath is what makes installing it unnecessary, and it
is a subpath rather than part of the main entry so an app with no date component
pays nothing for it.

### Localisation

Wrap the app in `I18nProvider`, which this package re-exports, and every word
the components write follows its locale. React Aria names most of the controls
they draw, in some thirty languages: an overlay's dismiss button, a field's
clear button and steppers, a snackbar's close, a chip's remove, a row's
selection box, a column's resize handle, a picker's trigger and a colour
picker's strips.

Some strings have no word in React Aria, so this package carries them in the
same locales React Aria ships, among them:

- the ring a pending `Button` or `IconButton` shows,
- a collection's loading-more row,
- `CopyField`'s button and what it announces once it has copied,
- a `ReorderableList`'s handle, arrows and instructions, a row's place, and what
  it says as a row moves,
- and a field's character limit.

These translations are the package's own, and a wrong one is worth an issue.
Every string sits behind a prop for the call site's own words: `pendingLabel`, a
`LoadMore`'s `label`, `copyLabel`, `copiedLabel`, a `ReorderableList`'s
`instructions` and `labels`, and `characterLimitLabel`. The names React Aria
gives sit behind `clearLabel`, `closeLabel` and the rest.

Numbers follow the provider too: `Currency` writes its amount, and a field its
character count, in the locale's digits and grouping.

A bundler includes every language React Aria ships unless told which ones the
app supports.
[`@react-aria/optimize-locales-plugin`](https://www.npmjs.com/package/@react-aria/optimize-locales-plugin)
is how an app says so. Install it as a development dependency and give it the
locales the app hands `I18nProvider`. Under Next.js with Turbopack, which needs
Next.js 15.4 or newer, its rules spread into `turbopack.rules`:

```ts
// next.config.ts
import optimizeLocales from '@react-aria/optimize-locales-plugin'

const locales = optimizeLocales.turbopack({ locales: ['en-US', 'de-DE'] })

export default {
  turbopack: { rules: { ...locales.rules } },
}
```

The object is left untyped because the plugin types `locales` as a read-only
array, which `NextConfig` does not accept, so `const config: NextConfig` fails
Next.js's type check over the same rules. Under Vite it is a plugin:

```ts
// vite.config.ts
import optimizeLocales from '@react-aria/optimize-locales-plugin'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [optimizeLocales.vite({ locales: ['en-US', 'de-DE'] })],
})
```

React Aria's strings for every other locale then build to nothing. The plugin's
own README covers webpack, Rollup and esbuild. It reaches React Aria's tables
alone, and this package's own need nothing of the kind: English is built in, and
every other locale is a chunk of its own, which a page fetches only when it
renders in that locale.

A component whose words have not arrived suspends until they do, rather than
render a label empty or in another language, and `I18nProvider` starts loading
its locale's words as it renders. `loadMessages` loads them ahead, so nothing
waits:

```ts
import { loadMessages } from '@kanso-labs/kanso-ui'

// Before hydrating, and before switching the provider to another locale.
await loadMessages(locale)
```

Streaming server rendering waits for them in the stream, so the HTML carries
them; `renderToString` cannot wait, so await `loadMessages` before it. A switch
of `I18nProvider`'s `locale` to one not loaded keeps the screen it had until the
words arrive. An app rendering only in English pins it with
`<I18nProvider locale="en-US">`: with no `locale`, the browser's language
applies once the page has hydrated, and its words load then. A test that renders
in another locale awaits `loadMessages` first, in a `beforeAll`.

A locale's chunk can fail to load, as any chunk can offline. A component whose
words failed throws the failure, once, to the nearest error boundary, and
nothing tries again on its own. Retrying is the app's: await `loadMessages` and
then reset the boundary.

```tsx
function retry(reset: () => void) {
  window.addEventListener(
    'online',
    () => void loadMessages(locale).then(reset),
    { once: true },
  )
}
```

### Layout

`Container` centres content at a measure, and `Stack` puts one gap from the
spacing scale between a row or a column of children. Between them they cover
page measure, section rhythm, and the ordinary rows and columns that would
otherwise be bespoke CSS in every consuming app:

```tsx
<Container>
  <Stack gap="xl">
    <Stack align="center" direction="row" gap="sm" justify="between" wrap>
      <Text variant="titleLarge">Headline</Text>
      <Button>Save changes</Button>
    </Stack>
    <Feed minItemWidth="260px">{items}</Feed>
  </Stack>
</Container>
```

Both are layout only: they paint no surface and wrap no child. `Stack` is why no
component here carries a margin of its own, since the space between two things
belongs to whatever holds both of them. For the page-level layouts — a list
beside a detail pane, a main pane with a companion — reach for `ListDetail` and
`SupportingPane` instead.

An `AppBar` that paints edge to edge can still line its contents up with the
page beneath it. Give it the page's measure and the page's gutter:

```tsx
<AppBar contentInset="24px" contentMaxInlineSize="960px" headline="Headline" />
<Container maxInlineSize="960px">{page}</Container>
```

A `pinned` `md` or `lg` `AppBar` follows the page it sits in, with nothing to
wire: the headline shrinks into the small bar as the page scrolls, and comes
back as the page returns to its top. The bar goes inside whatever scrolls, the
window or an element of your own:

```tsx
<div style={{ overflowY: 'auto', scrollPaddingBlockStart: '56px' }}>
  <AppBar contentMaxInlineSize="960px" headline="Headline" pinned size="lg" />
  {page}
</div>
```

`scroll-padding-block-start` is the height of the bar once it has collapsed. It
covers that much of what scrolls, so without the padding an anchor lands under
it, and so does focus moving back up the page. The bar's row grows with its
text, so a page read at a larger size needs more. The bar has to be free to
leave its parent as the page scrolls, so a wrapper only as tall as the bar holds
it open.

The headline travels to the place of the small bar's title, which takes over
there. How far it is depends on the page's scroll alone, so it stops where the
page does. It fades into the small bar without moving instead where the bar has
a `collapsedHeadline` or is `align="center"`, where the reader has asked for
less motion, and in a browser without
[scroll-driven animations](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations).
Safari 26.0 to 26.3 runs those on the main thread, so there the headline may be
a frame behind the page.

Words that do not fit between the slots fade out at the end of that room as the
headline shrinks. That takes an opaque bar: with a half-transparent
`background-color` of your own, a headline too wide for the room fades across in
place too.

The collapsed bar has one line for the headline and cuts a longer one at its
end. Where the part worth keeping is there, such as a figure, give the bar a
`collapsedHeadline` to show instead. A screen reader still finds one heading,
with the whole headline as its name:

```tsx
<AppBar
  collapsedHeadline="$1,245.32"
  headline="A headline that holds $1,245.32 overall"
  pinned
  size="lg"
/>
```

It is set smaller where the room between the slots is too narrow for it, down to
11px. Where it does not fit even then, the bar shows the headline instead, cut
at its end, until there is room again.

A labelled button in `trailing` takes that room. Give it `collapsesLabel` and it
is its `icon` alone while the bar is collapsed, with its label back at the top.
It stays one button with one name, which a tooltip shows while the label is
gone:

```tsx
<AppBar
  headline="Headline"
  pinned
  size="lg"
  trailing={
    <Button collapsesLabel icon={<PlusIcon />}>
      Add item
    </Button>
  }
/>
```

`collapsed` holds the bar in one state instead, for a bar beside the element
that scrolls rather than inside it. `useAppBarScroll` derives it from that
element's scroll. Leave it out of a pinned bar inside its scroller, whose page
would change length with every collapse.

A `Timeline` takes its width from its container, and where its width comes from
its content — a flex row, a centred column, an inline-block — it is five time
columns wide, 360px at the default size, and no wider than its container. A
`max-content` grid track is the exception: it asks not to be constrained, so it
gets the five columns whatever its parent's width. The narrowest a timeline
takes is one time column for the title plus the stacked layout's mark column,
gaps and padding, 144px at the default size and 216px at twice it, which is what
a `min-content` track gets; a parent narrower than that is overflowed.

### Rendering as a different element

`Text` renders a `<span>`, which is right for a run of text inside a line and
wrong for a paragraph. `block` renders a `<p>` instead, so multi-sentence copy
needs no element named at the call site:

```tsx
<Text block>First sentence of the copy.</Text>
```

It carries no margin, the same as every other `Text`, so the space between two
paragraphs is a decision the container makes rather than one the browser makes
for it.

`render` swaps the element a component produces, keeping its styling:

```tsx
<Text render={<h2 />}>Headline</Text>
<Card render={<a href="/items/1" />}>First item</Card>
```

`Button` and `IconButton` take `href` instead: given one, they render an `<a>`
with the same styles and ripple, announced as the link it is.

```tsx
<Button href="/items/1">Label</Button>
```

The overlays — `Sheet`, `Dialog` and `Popover` — are opened by a `Button` or
`IconButton` placed directly inside them, and closed by any button inside their
content given `slot="close"`:

```tsx
<Sheet>
  <Button>Open</Button>
  <Sheet.Content>
    <Sheet.Header>
      <Sheet.Title>Headline</Sheet.Title>
      <IconButton aria-label="Close" slot="close">
        <CloseIcon />
      </IconButton>
    </Sheet.Header>
  </Sheet.Content>
</Sheet>
```

A sheet or dialog nothing on the page opens, such as one a route shows or a menu
item raises, has no trigger. It is then `Sheet.Content` or `Dialog.Content` on
its own, holding the open state through `isOpen` and `onOpenChange`; a
`slot="close"` button, Escape and the scrim report through `onOpenChange` as
they would to the trigger. Wrapped in `Sheet` or `Dialog` with no button inside,
React Aria warns that its press responder found nothing to press.

```tsx
<Sheet.Content isOpen={isOpen} onOpenChange={setOpen}>
  <Sheet.Header>
    <Sheet.Title>Headline</Sheet.Title>
  </Sheet.Header>
</Sheet.Content>
```

An open overlay carries a visually hidden dismiss button for screen readers,
named in the reader's language like every other control here; see
[Localisation](#localisation).

### Icons

The package ships no glyph icons, so every icon comes from the app — an icon
set, or an inline SVG of its own. Three things are asked of it:

- **`aria-hidden`**, since the control around it carries the name. An
  `IconButton` takes its name from `aria-label`, and a field's icon is
  decoration beside a label that already says what the field is for.
- **`currentColor`** for `fill` or `stroke`, so the icon takes the colour the
  slot sets — muted in a field, the on-container role inside a filled button,
  and the disabled fade in either.
- **`1em` square**, which is what makes one icon serve every size.

```tsx
function StarIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="currentColor"
      height="1em"
      viewBox="0 0 24 24"
      width="1em"
    >
      <path d="m12 3 2.6 5.6 6.1.8-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.4l6.1-.8z" />
    </svg>
  )
}
```

`1em` works because the slots that own an icon's size set it as a font size, and
the icon inherits it:

| Slot                                        | Size an `em` icon takes             |
| ------------------------------------------- | ----------------------------------- |
| `Button`'s `icon`                           | 20px at `xs` and `md`, 24px at `lg` |
| `Chip`'s and `ChipGroup.Chip`'s `icon`      | 18px                                |
| `Fab`'s children, with or without a `label` | 24px                                |
| `FabMenu`'s `icon`                          | 24px                                |
| `FabMenu.Item`'s `icon`                     | 24px                                |
| `IconButton`                                | 20px at `xs`, 24px at `md` and `lg` |
| A field's `leadingIcon` and `trailingIcon`  | 24px                                |
| `SegmentedControl.Segment`'s `icon`         | 18px                                |
| `Switch`'s `icon` and `unselectedIcon`      | 16px                                |
| `Tabs.Tab`'s `icon`                         | 24px                                |

**The `leading` and `trailing` slots on a row are different.** A list item, a
menu item, a tree item and an app bar set no icon size, so an icon there takes
the size of the text beside it — 16px in a list row. Give an icon in one of
those a size of its own:

```tsx
<ListItem leading={<StarIcon height="24" width="24" />}>Headline</ListItem>
```

An SVG with a `viewBox` and no size at all has no size to shrink from, so what
it does next belongs to the slot rather than to the icon. In an `IconButton` it
fills the button edge to edge; in a field's icon slot or a `Button`'s it
collapses and draws nothing. Sizing it is what avoids both.

**A standard `IconButton` toggle needs a second glyph for its selected state.**
It has no container, so while it is on only its icon's colour changes, from
`ink-muted` to `ink`, which is under 3:1. Pass a filled icon while it is
selected and an outlined one while it is not, which every toggle benefits from
and a standard one depends on:

```tsx
<IconButton
  aria-label="Star"
  isSelected={starred}
  onChange={setStarred}
  variant="standard"
>
  {starred ? <StarFilledIcon /> : <StarIcon />}
</IconButton>
```

### Server components

Every component is a client module, so a server component — a page or a layout
in the Next.js App Router — imports and renders one directly:

```tsx
// app/page.tsx
import { Button } from '@kanso-labs/kanso-ui'

export default function Page() {
  return <Button href="/start">Start</Button>
}
```

Four things follow from where that boundary falls.

- **Only serialisable props cross it.** A string, a number or a plain object
  reaches the component from a server component; a function does not, so
  `onPress` and a `render` callback belong in a client component of your own.
  Neither does a class instance, so a `CalendarDate` for a date component is
  built on the client side too.
- **A sub-part is rendered by its own name**, as in `DialogTitle` or `MenuItem`.
  A server component cannot reach into a client module through a property, so
  `<Dialog.Title>` works only from a client component, while every part is also
  exported as its component's name followed by the part's: `SheetContent`,
  `TableRow`, `NavigationTreeItem`. `List.Item` is `ListRow`, since the
  standalone `ListItem` already has that name:

  ```tsx
  // app/settings/page.tsx
  import { Button, Sheet, SheetContent, SheetTitle } from '@kanso-labs/kanso-ui'

  export default function Page() {
    return (
      <Sheet>
        <Button>Open</Button>
        <SheetContent>
          <SheetTitle>Headline</SheetTitle>
        </SheetContent>
      </Sheet>
    )
  }
  ```

- **The React Aria utilities the package re-exports are client-only** —
  `I18nProvider`, `useListData`, `parseColor` and the rest. `collectionSizes`,
  `colorScheme` and `themeScope` are plain values, and `defineProductTheme` and
  `productThemeStyle` plain functions, so they work on either side.
- **A server-rendered app wraps its tree in `I18nProvider`** with the request's
  locale. React Aria reads the browser's locale on the client and has none on
  the server, so without it a date or a number can render differently on the two
  and fail hydration.

### Server rendering and tests

The main entry imports its own stylesheet, so the package has to reach a bundler
wherever it runs. Three tools hand dependencies to Node by default, and each has
a setting that sends this package through its bundler instead.

**Vite's server rendering** leaves dependencies to Node, in `vite dev` and in a
built server alike, so the server of a Vite-based framework — React Router's
framework mode, TanStack Start, Astro, Vike — throws
`ERR_UNKNOWN_FILE_EXTENSION` for `dist/styles.css` as it starts. Name the
package in `ssr.noExternal`, wherever the framework takes its Vite settings
(Astro's sit under `vite` in `astro.config.mjs`):

```ts
// vite.config.ts
import { defineConfig } from 'vite'

export default defineConfig({
  ssr: { noExternal: ['@kanso-labs/kanso-ui'] },
})
```

**Vitest** leaves dependencies to Node too, so the first test that imports a
component fails with `Unknown file extension ".css"`. Inline the package:

```ts
// vitest.config.ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { server: { deps: { inline: ['@kanso-labs/kanso-ui'] } } },
})
```

**Jest** wants a stand-in for the stylesheet, since it has no loader for CSS,
and a transform for the package, since the package is ES modules:

```js
// jest.config.cjs
module.exports = {
  moduleNameMapper: { '\\.css$': '<rootDir>/style-stub.cjs' },
  transformIgnorePatterns: [
    '^(?!.*/node_modules/@kanso-labs/kanso-ui/).*/node_modules/',
  ],
}
```

`style-stub.cjs` is `module.exports = {}`, and the transform needs a Babel
config that compiles modules to CommonJS, such as `@babel/preset-env`. The
pattern is written to let in everything under the package, its own
`dist/node_modules` included, which carries StyleX's runtime: the shorter
`/node_modules/(?!@kanso-labs/kanso-ui/)` matches again at that second
`node_modules` and leaves the runtime untransformed. On Node 24.9 or newer, Jest
30 can load the package as ES modules instead, under
`NODE_OPTIONS=--experimental-vm-modules`, and then needs the `moduleNameMapper`
alone.

## Theming

Every design token — color, spacing, radii, sizing, shadows, typography,
state-layer opacity — is backed by a CSS custom property under the `--kui-*`
namespace. Override any of them in your own stylesheet to retheme the components
that read it, independent of your app's build tooling.

The components move to Kanso's look family by family, and a family that has
moved reads Kanso's roles and steps rather than Material Design's. The actions
family — Button, ButtonGroup, IconButton, SplitButton, Fab, FabMenu and Link —
and the selection family — Checkbox, CheckboxGroup, RadioGroup, Switch, Chip,
ChipGroup, SegmentedControl and Slider — have moved, so an override aimed at
them names Kanso's properties, and one aimed at the rest of the library names
Material Design's. To recolour both, set both:

```css
:root {
  /* The moved families: the strong action, a selection, and the highlight. */
  --kui-color-ink: #3e2723;
  --kui-color-on-ink: #ffffff;
  --kui-color-accent: #ff5722;
  --kui-color-on-accent: #ffffff;
  /* Every family that has not moved yet. */
  --kui-color-primary: #ff5722;
  --kui-color-on-primary: #ffffff;
}

@media (prefers-color-scheme: dark) {
  :root {
    --kui-color-ink: #efebe9;
    --kui-color-on-ink: #3e2723;
    --kui-color-accent: #ffab91;
    --kui-color-on-accent: #3e0800;
    --kui-color-primary: #ffab91;
    --kui-color-on-primary: #3e0800;
  }
}
```

A selected or checked control in the selection family is `ink` in every product,
and only a slider's filled track takes `accent`; see [UPGRADING](./UPGRADING.md)
for the properties that stopped reaching the selection family. The actions
family's properties, and the Material Design ones that no longer reach it — an
override of one of those still applies to every family that has not moved, and
silently stops applying to this one:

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

Overrides on `:root` reach the whole page. To theme part of one, declare them on
a `ThemeScope` instead — see [Theming part of a page](#theming-part-of-a-page).

`@kanso-labs/kanso-ui/tokens.css` is the canonical, generated reference for
every available variable and its current default value — useful for discovering
names, not required at runtime (components already carry their defaults inline):

```ts
import '@kanso-labs/kanso-ui/tokens.css'
```

Loading it at runtime does more than document, though: it declares every
`--kui-color-*` and `--kui-shadow-*` on `:root` under `prefers-color-scheme`,
and a declared property is an override. On a page that loads it, the colours and
shadows follow the OS whatever `colorScheme` or `ThemeScope` pins, so a page
with a scheme switch or a product's colours leaves it out. A later kanso-ui-core
is to write those colours as `light-dark()`, which pins reach, and this changes
then.

The tokens themselves, as the
[W3C Design Tokens (DTCG)](https://design-tokens.github.io/community-group/format/)
source they are built from, are published as `@kanso-labs/kanso-ui/tokens.json`,
for a library or tool that builds its own output from the same values.

### A scheme from Material Theme Builder

The colour roles are Material Design's, so a whole scheme can come from
[Material Theme Builder](https://material-foundation.github.io/material-theme-builder/)
rather than being written out one role at a time. Pick a source colour there, or
one each for primary, secondary and tertiary, and export the theme as JSON. The
file, `material-theme.json`, keeps its schemes under `schemes`, and the `light`
and `dark` ones each name 49 roles in camel case. Every one of them is a role
here under the same name, `onPrimaryContainer` being
`--kui-color-on-primary-container`, so this script turns the two into the
overrides above:

```js
// node theme.mjs material-theme.json > theme.css
import { readFileSync } from 'node:fs'

const { schemes } = JSON.parse(readFileSync(process.argv[2], 'utf8'))

// onPrimaryContainer becomes --kui-color-on-primary-container.
const block = (scheme, indent) =>
  Object.entries(scheme)
    .map(([role, value]) => {
      const name = role.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
      return `${indent}--kui-color-${name}: ${value};`
    })
    .join('\n')

console.log(`:root {
${block(schemes.light, '  ')}
}

@media (prefers-color-scheme: dark) {
  :root {
${block(schemes.dark, '    ')}
  }
}`)
```

`schemes` holds a medium-contrast and a high-contrast version of each scheme as
well, `light-medium-contrast` and the rest; read those in place of `light` and
`dark` for an app that offers more contrast. An app that pins light or dark keys
the two blocks on its own switch rather than on the media query, as
[Pinning light or dark](#pinning-light-or-dark) describes.

That leaves `positive` and `negative`, the two roles here that Material Design
does not have. They are the `positive` and `negative` tones on `Avatar`,
`Currency`, `Meter`, `ProductIcon`, `Tag` and `Text`, the pair `Currency`'s
`auto` tone picks between by a value's sign, and they are kept apart from
`error` so that a negative amount does not read as a failed field. The export
has no role for them, so they keep the library's own green and rust unless you
set them as well. To match them to a brand, add each as a custom colour in Theme
Builder. It draws a custom colour at the tones Material Design draws `error` at,
40, 100, 90 and 10 in light and 80, 20, 30 and 90 in dark, which is how the
library's own two are drawn, and its four roles in each scheme map onto four
here:

| Custom colour role  | Here                                |
| ------------------- | ----------------------------------- |
| Colour              | `--kui-color-positive`              |
| On colour           | `--kui-color-on-positive`           |
| Colour container    | `--kui-color-positive-container`    |
| On colour container | `--kui-color-on-positive-container` |

`negative` takes its four the same way. With the 49 from the script, that is
every colour role `tokens.css` lists.

### Theming part of a page

The tokens resolve once, on `:root`, and every component inherits them already
resolved, so a `--kui-*` property redeclared on a smaller element — a wrapping
`<div>` — reaches nothing on its own. `ThemeScope` resolves them again on an
element of its own. An override handed to the scope's `theme`, or declared on it
through `className` or `style`, or on any element around it, reaches every
component inside, and the rest of the page keeps its own tokens:

```tsx
import { type KuiTheme, Select, ThemeScope } from '@kanso-labs/kanso-ui'

const accent: KuiTheme = {
  '--kui-color-on-primary': '#ffffff',
  '--kui-color-primary': '#7d5260',
}

function Section() {
  return (
    <ThemeScope theme={accent}>
      <Select label="Label">…</Select>
    </ThemeScope>
  )
}
```

`KuiTheme` is the list `tokens.css` declares, as a type: every property is
optional, takes a value in CSS syntax, and shows its default in an editor. A
class carrying the same declarations does the same job, for an app that would
rather keep them in a stylesheet. `theme` holds one value per property for both
schemes, so a theme with a light and a dark value is two maps, the scope handed
the one for the scheme in use.

`scheme` pins the scope to `'light'` or `'dark'`, whatever the OS asks for. Left
unset, the scope keeps the scheme around it, so a scope inside a dark page stays
dark.

Overlays come along. React Aria portals a popover, a sheet, a tooltip or a
snackbar to the end of `<body>`, outside any wrapper; one opened inside a
`ThemeScope` portals into the scope instead, and takes its tokens with it. The
cost is that an ancestor confining its descendants confines those overlays too —
a `transform` or a `filter` makes a sheet's scrim cover that ancestor rather
than the viewport, and `overflow: hidden` clips a popover — so put the scope
around such an element rather than inside it.

The overlays' container is one more child of the scope's element, after
everything the scope renders. It takes up no room, but selectors that count
children count it: inside the scope, the last element you render is not
`:last-child` and is counted wrong by `:nth-last-child()`, a lone child is not
`:only-child`, and an empty scope is not `:empty`. Key a rule like that on a
class of your own, or put the scope around the element whose children it counts.

`themeScope` is the same thing as a class name, for an element you render
yourself. Overlays opened under it still portal to the body and keep the page's
tokens, since nothing tells them otherwise.

### Pinning light or dark

The library follows the reader's OS unless the app says otherwise. Every colour
is `light-dark()`, so it takes the `color-scheme` of the element it is drawn on,
and the stylesheet sets `color-scheme: light dark` on `:root`, in the library's
own cascade layer. An app with a theme switch of its own pins a scheme with
`colorScheme`: put `colorScheme.light` or `colorScheme.dark` on the `<html>`
element, and remove it to follow the OS again. The `<html>` element is the place
for it, since overlays are portalled to the body and still sit inside it. Either
also works on a smaller element, as a `themeScope` that pins.

Each is several class names separated by spaces, so set it through `className`,
or spread `name.split(' ')` into `classList.add`. A provider that adds one class
per scheme throws on it — next-themes' `value` option is one. With a provider of
that kind, render a `ThemeScope` around the app instead and hand it the
provider's scheme:

```tsx
'use client'

import { ThemeProvider, useTheme } from 'next-themes'
import { useEffect, useState } from 'react'
import { ThemeScope } from '@kanso-labs/kanso-ui'

function Scheme({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const scheme =
    mounted && (resolvedTheme === 'dark' || resolvedTheme === 'light')
      ? resolvedTheme
      : undefined

  return <ThemeScope scheme={scheme}>{children}</ThemeScope>
}

function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="data-theme">
      <Scheme>{children}</Scheme>
    </ThemeProvider>
  )
}
```

The server cannot know the stored choice, so the scope takes it only once the
page has mounted, which keeps the first client render matching the server's. The
first paint follows the OS until then.

A pin is `color-scheme` and the scheme's shadows, since Kanso draws them deeper
in dark: it names no colour. So an app that sets `color-scheme` itself on
`<html>` already has the library's colours follow it; only the shadows need the
class. Below `<html>`, pin with the class or `ThemeScope`, which also declare
the colours again on their element. Pins nest either way round, and each holds
for everything inside it.

Set your own `color-scheme` unlayered, or in a cascade layer ordered after
`kanso`. The stylesheet's `color-scheme: light dark` on `:root` sits in
`kanso.root`, so one set in an earlier layer, such as Tailwind's `base`, loses
to it, and a light-only page turns dark on a dark OS.

This holds whatever your bundler does with `light-dark()`. Vite's production
build lowers it for its default targets, and the library declares its colours
again on every pin and scope so that a lowered colour still resolves on the
pinned element; you do not need to keep `light-dark()` as written. The one case
that does is an override of your own written as `light-dark()` and declared on
`:root`: lowered, it resolves there, so it follows a pin on `<html>` but not one
below it. Declare it on the pinned element, or through `ThemeScope`'s `theme`,
to have it follow a pin there. A lowered build also keys its colours on the
`color-scheme` its stylesheets declare, so one set inline or from script, as
next-themes does on `<html>`, does not reach them: pin with the class or
`ThemeScope` instead.

A `--kui-color-*` override on `:root` still applies under a pinned scheme. To
give one scheme a value of its own, write it as `light-dark(<light>, <dark>)`,
which follows the pin as the library's own colours do. Pair it with a fallback
for browsers without `light-dark()`, before Chrome 123, Safari 17.5 and Firefox
120: there the override is invalid where it is read, and the role drops to the
inherited or initial colour rather than to the library's default.

```css
:root {
  --kui-color-primary: light-dark(#7d5260, #ffb1c8);
}

@supports not (color: light-dark(#000, #fff)) {
  :root {
    --kui-color-primary: #7d5260;
  }

  @media (prefers-color-scheme: dark) {
    :root {
      --kui-color-primary: #ffb1c8;
    }
  }
}
```

The fallback follows the OS, as the library's own colours do in those browsers.

Pins do not apply on a page that loads `tokens.css`, which overrides every
colour and shadow under `prefers-color-scheme`; see [Theming](#theming).

In a browser without `light-dark()`, before Chrome 123, Safari 17.5 and Firefox
120, the colours follow the OS whatever is pinned, and the shadows follow the
pin.

### A product's colours

The base draws in ink on paper, with no colour of its own. A product brings one,
which takes the accent and every role that follows it — `primary`, the focus
ring, the containers and the spotlight. It sets the product roles in light and
in dark, as plain data: eleven it must and two it may, `spotlightTonal`, which
is worked out from the others when left out, and `ring`, a badge's ring, which
is `paper` until a container sets it. `defineProductTheme` turns them into a
`ProductTheme`, holding every pair to Kanso's contrast targets and throwing a
`ProductThemeError` that names any it misses:

```tsx
import { defineProductTheme, ThemeScope } from '@kanso-labs/kanso-ui'

// Once, at module scope: the library keeps what it makes of each theme object.
const productTheme = defineProductTheme({
  dark: { accent: '#cdb0f5', onAccent: '#2a0d4a' /* …the other roles */ },
  light: { accent: '#6b3fa0', onAccent: '#ffffff' /* … */ },
})

<ThemeScope productTheme={productTheme}>{app}</ThemeScope>
```

`productRoles` lists the roles, and `ProductPalette` is the palette's type.
`ThemeScope`'s `productTheme` works with or without `scheme`: a product scope
follows the scheme pinned around it, and a scheme pinned inside it keeps the
product, so a product scope around an app pinned with a provider like
next-themes is all it needs. A scope inside keeps the product around it unless
it is given another.

For a page that themes `<html>` itself rather than rendering `ThemeScope`,
`productThemeStyle` returns the same declarations as a style object. Each colour
is a `light-dark()` of the product's two values, so it goes beside a
`colorScheme` class, or alone to follow the OS, and takes whichever scheme is
pinned on its element, around it or inside it:

```tsx
import { colorScheme, productThemeStyle } from '@kanso-labs/kanso-ui'

<html className={colorScheme.dark} style={productThemeStyle(productTheme)}>
```

Without React, set each property with `style.setProperty`. On an element other
than `<html>`, add the `themeScope` class too, or use `ThemeScope`.

The declarations are `--kui-*` overrides, so `theme` and `style` on the same
scope still win over them, as does a property set nearer the component. In a
browser without `light-dark()` a colour the product gives a value per scheme
draws nothing; set those from the theme's `light` or `dark` map there.

A `Link` draws in the accent, and keeps its underline at rest, on hover, on
focus and when disabled, so it is marked by more than its colour, as WCAG 1.4.1
asks. Under the base the accent is ink, the colour of the text around it, and
the underline alone tells the link apart; a product's colour adds the accent as
a second cue, as Kanso's Link page says.

### For StyleX consumers

An app that also uses StyleX themes the same way, through the `--kui-*`
properties and `ThemeScope`. The token objects
[`stylex.createTheme()`](https://stylexjs.com/docs/learn/theming/) would take
(`colors`, `typography`, `spacing`, `radii`, `sizing`, `shadows`,
`stateLayerOpacity` and `motion`) aren't part of the public API yet; open an
issue if you need them exported.

## Development

Fork, then clone the repository:

```shell
git clone https://github.com/your-username/kanso-ui.git
```

Install with the Node version in [`.tool-versions`](.tool-versions). CI resolves
it from that file, and an older npm rewrites `package-lock.json` as it installs.
If `node --version` disagrees:

```shell
mise exec node@"$(awk '/^nodejs/{print $2}' .tool-versions)" -- npm install
```

`npm install` also fetches the Playwright browsers the tests run in, through the
`prepare` script.

### The commands CI runs

Between them these are the whole gate:

```shell
npm run lint   # oxlint, then oxfmt --check
npm run build  # tsc -b, then tsdown into dist/
npm test       # Storybook story tests, vitest in headless Chromium
```

`npm run package:check` runs publint over `dist/`, so it needs a build first.

**oxfmt formats this repository, not Prettier**, and it covers Markdown, JSON
and YAML as well as TypeScript. `npm run lint -- --fix` will not reformat
anything — reach for `npm run format`.

### Everything else

| Command                                   | What it does                                                                      |
| ----------------------------------------- | --------------------------------------------------------------------------------- |
| `npm run storybook`                       | the component playground (`npm run dev` is an alias)                              |
| `npm run build-storybook`                 | that playground as a static site, as CI publishes it                              |
| `npm run test:coverage`                   | the suite with v8 coverage, written to `coverage/`                                |
| `npm run tokens:build`                    | generate the StyleX tokens from kanso-ui-core's JSON                              |
| `npm run component:new -- <name> <group>` | scaffold `src/components/<name>` and its entries, its story filed under `<group>` |

[`AGENTS.md`](AGENTS.md) carries the conventions every component follows, the
reasoning behind them, and the traps. It is written for coding agents and is
equally the fullest thing a human contributor can read.

Contribution guidelines for the organization are in
[`kanso-labs/.github`](https://github.com/kanso-labs/.github).

## License

MIT

[build-shield]:
  https://img.shields.io/github/actions/workflow/status/kanso-labs/kanso-ui/build.yaml?branch=main&label=Build
[build-workflow]:
  https://github.com/kanso-labs/kanso-ui/actions/workflows/build.yaml
[codecov]: https://codecov.io/gh/kanso-labs/kanso-ui
[coverage-shield]:
  https://img.shields.io/codecov/c/github/kanso-labs/kanso-ui?label=Coverage
[license]: ./LICENSE.md
[license-shield]: https://img.shields.io/github/license/kanso-labs/kanso-ui
[npm]: https://www.npmjs.com/package/@kanso-labs/kanso-ui
[npm-downloads-shield]: https://img.shields.io/npm/dm/@kanso-labs/kanso-ui
[npm-version-shield]: https://img.shields.io/npm/v/@kanso-labs/kanso-ui
[test-shield]:
  https://img.shields.io/github/actions/workflow/status/kanso-labs/kanso-ui/test.yaml?branch=main&label=Test
[test-workflow]:
  https://github.com/kanso-labs/kanso-ui/actions/workflows/test.yaml
