// The groups the Storybook sidebar files components under, which are the
// design system site's groups, in its order. Storybook material rather than
// library API: nothing under `src/index.ts` reaches this module, and nothing
// in it reaches `dist`.
//
// A component story's title is `<group>/<Component>`, with the group at the
// top level of the sidebar, and `STORY_SECTIONS` is the order every top-level
// entry takes there. Both are spelled out again where they cannot be imported
// from here — a story's `title` has to be a literal for Storybook's indexer,
// and `storySort` in `.storybook/preview.tsx` is eval()d with nothing in
// scope — so `src/story-groups.test.ts` holds each copy to this one.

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

export type { ComponentGroup }

export { COMPONENT_GROUP, COMPONENT_GROUPS, STORY_SECTIONS }
