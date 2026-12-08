// The groups the Storybook sidebar files components under, which are the
// design system site's groups, in its order. Storybook material rather than
// library API: nothing under `src/index.ts` reaches this module, and nothing
// in it reaches `dist`.
//
// A component story's title is `<group>/<Component>`, with the group at the
// top level of the sidebar, and `STORY_SECTIONS` is the order every top-level
// entry takes there, through `sortStories`, which `.storybook/main.ts` hands
// Storybook as its `storySorts`. A story's `title` spells its group out again,
// since Storybook's indexer needs it as a literal, so `src/story-groups.test.ts`
// holds each title to this list.

/** The groups a component can belong to, in the sidebar's order. */
const COMPONENT_GROUPS = [
  'Actions',
  'Selection',
  'Inputs',
  'Content',
  'Status',
  'Feedback',
  'Navigation',
  'Layout',
] as const

type ComponentGroup = (typeof COMPONENT_GROUPS)[number]

/**
 * Every top-level entry of the sidebar, in order: the pages that are not about
 * one component around the component groups.
 */
const STORY_SECTIONS = [
  'Getting started',
  'Foundations',
  ...COMPONENT_GROUPS,
  'Theming',
  'Privacy',
] as const

/**
 * The group of every component, keyed by the name its story title and its
 * showcase section carry — the PascalCase of its directory under
 * `src/components`. A new component takes an entry here, and its story the
 * title `<group>/<Component>`.
 */
const COMPONENT_GROUP: Readonly<Partial<Record<string, ComponentGroup>>> = {
  AppBar: 'Navigation',
  Autocomplete: 'Inputs',
  Avatar: 'Content',
  Badge: 'Content',
  BarChart: 'Content',
  Breadcrumbs: 'Navigation',
  Button: 'Actions',
  ButtonGroup: 'Actions',
  Calendar: 'Inputs',
  Card: 'Content',
  Carousel: 'Content',
  Checkbox: 'Selection',
  CheckboxGroup: 'Selection',
  Chip: 'Selection',
  ChipGroup: 'Selection',
  Code: 'Content',
  ColorArea: 'Inputs',
  ColorField: 'Inputs',
  ColorPicker: 'Inputs',
  ColorSlider: 'Inputs',
  ColorSwatch: 'Content',
  ColorSwatchPicker: 'Selection',
  ColorWheel: 'Inputs',
  ComboBox: 'Inputs',
  Container: 'Layout',
  CopyField: 'Inputs',
  Currency: 'Content',
  DateField: 'Inputs',
  DatePicker: 'Inputs',
  DateRangePicker: 'Inputs',
  Dialog: 'Feedback',
  Disclosure: 'Content',
  DisclosureGroup: 'Content',
  Divider: 'Content',
  DropZone: 'Inputs',
  EmptyState: 'Feedback',
  Fab: 'Actions',
  FabMenu: 'Actions',
  Feed: 'Content',
  Figure: 'Content',
  Form: 'Inputs',
  GlyphPicker: 'Selection',
  Highlight: 'Content',
  IconButton: 'Actions',
  InlineAlert: 'Status',
  Keycap: 'Content',
  KeyValueList: 'Content',
  Link: 'Actions',
  List: 'Content',
  ListBox: 'Selection',
  ListDetail: 'Layout',
  ListItem: 'Content',
  LoadingIndicator: 'Status',
  Menu: 'Navigation',
  Meter: 'Status',
  NavigationBar: 'Navigation',
  NavigationPane: 'Navigation',
  NavigationRail: 'Navigation',
  NavigationTree: 'Navigation',
  NumberField: 'Inputs',
  Popover: 'Feedback',
  ProductIcon: 'Content',
  ProgressIndicator: 'Status',
  ProgressRing: 'Status',
  RadioGroup: 'Selection',
  RangeCalendar: 'Inputs',
  ReorderableList: 'Content',
  SearchField: 'Inputs',
  SearchView: 'Inputs',
  SegmentedControl: 'Selection',
  Select: 'Inputs',
  Sheet: 'Feedback',
  Skeleton: 'Status',
  Slider: 'Selection',
  Snackbar: 'Feedback',
  SplitButton: 'Actions',
  SpotlightCard: 'Content',
  Stack: 'Layout',
  StatusMark: 'Status',
  StepList: 'Content',
  SupportingPane: 'Layout',
  Switch: 'Selection',
  Table: 'Content',
  Tabs: 'Navigation',
  Tag: 'Content',
  Text: 'Content',
  TextArea: 'Inputs',
  TextField: 'Inputs',
  TimeField: 'Inputs',
  Timeline: 'Content',
  TimePicker: 'Inputs',
  TokenField: 'Inputs',
  Toolbar: 'Actions',
  Tooltip: 'Feedback',
  Tree: 'Content',
}

/** What `sortStories` reads of a story index entry. */
type StoryEntry = { name: string; title: string }

function rank(title: string) {
  const at = (STORY_SECTIONS as readonly string[]).indexOf(
    title.split('/')[0] ?? '',
  )
  return at === -1 ? STORY_SECTIONS.length : at
}

/**
 * The sidebar's order: by section, in `STORY_SECTIONS`' order, then by title,
 * so components sit by name inside their group — Button before ButtonGroup,
 * which glob order would reverse, since a directory's `-` sorts before the `/`
 * after its base name. Code-unit order, as the showcase lists its sections.
 *
 * Inside a component its Overview page leads, then its Default story, and the
 * rest stay where they are: the default order is the order the stories are
 * exported in, which lint already sorts. The Overview page is Storybook's Docs
 * page, under the name `docs.defaultName` in `.storybook/main.ts` gives it.
 * Default leads the stories because the Overview page opens on the first of
 * them, drawn with its Controls beside it, and Default is the story built on
 * the meta's args, which is what those Controls drive.
 *
 * Without the section order every group would land where its first file is
 * found, and the glob walks src/components and src/tokens before the files at
 * the root of src, so Getting started, the one page meant to be read first,
 * would sit at the bottom of the sidebar.
 */
function sortStories(a: StoryEntry, b: StoryEntry) {
  if (a.title !== b.title) {
    return rank(a.title) - rank(b.title) || (a.title < b.title ? -1 : 1)
  }
  for (const name of ['Overview', 'Default']) {
    if (a.name === name) return -1
    if (b.name === name) return 1
  }
  return 0
}

export type { ComponentGroup, StoryEntry }

export { COMPONENT_GROUP, COMPONENT_GROUPS, sortStories, STORY_SECTIONS }
