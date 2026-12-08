import { createElement } from 'react'
import { describe, expect, it } from 'vitest'

// Taken from the barrel rather than from each component's own module, which is
// what makes these cases pin the re-export: a type imported from its own module
// still resolves when the barrel has dropped the name, so the same case written
// against './button' passes whether or not the barrel still exports it.
import type {
  AppBarProps,
  AppBarScroll,
  AppBarScrollOptions,
  AutocompleteFilter,
  AutocompleteProps,
  AvatarProps,
  AvatarTone,
  BarChartGoal,
  BarChartItem,
  BarChartProps,
  BreadcrumbsItemProps,
  BreadcrumbsProps,
  ButtonProps,
  ButtonSize,
  ButtonVariant,
  CalendarMarker,
  CalendarMarkerKind,
  CalendarMarkerShape,
  CalendarMarkerTone,
  CalendarProps,
  CardProps,
  CardVariant,
  CheckboxGroupProps,
  CheckboxProps,
  ChipActionProps,
  ChipDropdownProps,
  ChipFilterProps,
  ChipGroupChipProps,
  ChipGroupProps,
  ChipProps,
  ChipVariant,
  CodeBlockProps,
  CodeInlineProps,
  CodeProps,
  ColorAreaProps,
  ColorFieldProps,
  ColorPickerProps,
  ColorSliderProps,
  ColorSwatchPickerItemProps,
  ColorSwatchPickerProps,
  ColorSwatchProps,
  ColorWheelProps,
  ComboBoxProps,
  ComboBoxSelectionMode,
  ContainerProps,
  CopyFieldProps,
  CurrencyDisplay,
  CurrencyNotation,
  CurrencyProps,
  CurrencySignDisplay,
  CurrencyTone,
  DateFieldProps,
  DatePickerProps,
  DateRangePickerProps,
  DialogContentProps,
  DialogProps,
  DialogTitleProps,
  DisclosureGroupProps,
  DisclosureHeaderProps,
  DisclosurePanelProps,
  DisclosureProps,
  DividerInset,
  DividerProps,
  FeedProps,
  FieldVariant,
  FormProps,
  HighlightProps,
  IconButtonProps,
  IconButtonSize,
  IconButtonVariant,
  KeycapProps,
  LinkProps,
  LinkTone,
  LinkUnderline,
  ListBoxItemProps,
  ListBoxLoadMoreProps,
  ListBoxProps,
  ListBoxSectionProps,
  ListDensity,
  ListDetailProps,
  ListItemDensity,
  ListItemProps,
  ListLoadMoreProps,
  ListProps,
  ListRowProps,
  ListSectionProps,
  MenuAlign,
  MenuContentProps,
  MenuDividerProps,
  MenuItemProps,
  MenuLoadMoreProps,
  MenuProps,
  MenuSectionProps,
  MenuSide,
  MenuSubmenuProps,
  MeterProps,
  MeterSize,
  MeterTone,
  NavigationTreeProps,
  NumberFieldProps,
  PopoverAlign,
  PopoverContentProps,
  PopoverDescriptionProps,
  PopoverProps,
  PopoverSide,
  PopoverSize,
  PopoverTitleProps,
  PopoverTrigger,
  ProductIconProps,
  ProgressIndicatorProps,
  ProgressIndicatorShape,
  ProgressIndicatorTone,
  ProgressIndicatorVariant,
  ProgressRingKind,
  ProgressRingProps,
  ProgressRingSize,
  ProgressRingStatus,
  RadioGroupProps,
  RadioProps,
  RangeCalendarProps,
  SearchFieldProps,
  SegmentedControlProps,
  SegmentedControlSegmentProps,
  SelectProps,
  SheetContentProps,
  SheetProps,
  SheetTitleProps,
  SliderProps,
  SliderSize,
  SnackbarAction,
  SnackbarMessage,
  SnackbarOptions,
  SnackbarProps,
  SnackbarQueue,
  SnackbarRegionRenderProps,
  SnackbarTone,
  StackProps,
  SupportingPaneProps,
  SwitchProps,
  TableAlign,
  TableLoadMoreProps,
  TabsLayout,
  TabsListProps,
  TabsPanelProps,
  TabsPanelsProps,
  TabsProps,
  TabsTabProps,
  TabsVariant,
  TagProps,
  TagTone,
  TagVariant,
  TextAreaProps,
  TextFieldProps,
  TextProps,
  TimeFieldProps,
  TokenFieldProps,
  TokenSegment,
  ToolbarFieldDensity,
  ToolbarProps,
  ToolbarTone,
  TooltipAlign,
  TooltipProps,
  TooltipPurpose,
  TooltipSide,
  TreeProps,
} from '.'
import type { BadgeProps } from './badge'
import type { ButtonGroupProps } from './button-group'
import type {
  CarouselItemProps,
  CarouselItemRenderProps,
  CarouselLayout,
  CarouselProps,
} from './carousel'
import type {
  EmptyStateAction,
  EmptyStateKind,
  EmptyStateProps,
  EmptyStateSize,
} from './empty-state'
import type { FabProps } from './fab'
import type { FabMenuItemProps, FabMenuProps } from './fab-menu'
import type { FigureProps, FigureTone, FigureVariant } from './figure'
import type { GlyphPickerItemProps, GlyphPickerProps } from './glyph-picker'
import type {
  InlineAlertAction,
  InlineAlertProps,
  InlineAlertTone,
} from './inline-alert'
import type { KeyValueListItem, KeyValueListProps } from './key-value-list'
import type {
  LoadingIndicatorProps,
  LoadingIndicatorSize,
} from './loading-indicator'
import type { NavigationBarProps } from './navigation-bar'
import type {
  NavigationPaneItemProps,
  NavigationPaneProps,
  NavigationPaneSectionProps,
} from './navigation-pane'
import type {
  NavigationRailFabProps,
  NavigationRailProps,
} from './navigation-rail'
import type {
  ReorderableListItem,
  ReorderableListLabels,
  ReorderableListMove,
  ReorderableListProps,
} from './reorderable-list'
import type { SearchViewContentProps, SearchViewProps } from './search-view'
import type {
  SkeletonBarProps,
  SkeletonBarSize,
  SkeletonCircleProps,
  SkeletonProps,
  SkeletonRowProps,
} from './skeleton'
import type {
  SplitButtonActionProps,
  SplitButtonMenuProps,
  SplitButtonProps,
} from './split-button'
import type {
  SpotlightCardActionProps,
  SpotlightCardActionVariant,
  SpotlightCardProps,
} from './spotlight-card'
import type {
  StatusMarkProps,
  StatusMarkShape,
  StatusMarkSize,
  StatusMarkState,
} from './status-mark'
import type { StepListItemProps, StepListProps } from './step-list'
import type { TimePickerMode, TimePickerProps } from './time-picker'
import type { TimelineItemProps, TimelineProps } from './timeline'

import * as components from '.'
import { CalendarDate, Time } from '../date'
import { useAppBarScroll } from '../hooks/useAppBarScroll'
import AppBarDefault from './app-bar'
import AutocompleteDefault from './autocomplete'
import AvatarDefault from './avatar'
import BadgeDefault from './badge'
import BarChartDefault from './bar-chart'
import BreadcrumbsDefault, { BreadcrumbsItem } from './breadcrumbs'
import ButtonDefault from './button'
import ButtonGroupDefault from './button-group'
import CalendarDefault from './calendar'
import CardDefault from './card'
import CarouselDefault, { CarouselItem } from './carousel'
import CheckboxDefault from './checkbox'
import CheckboxGroupDefault from './checkbox-group'
import ChipDefault from './chip'
import ChipGroupDefault, { ChipGroupChip } from './chip-group'
import CodeDefault from './code'
import ColorAreaDefault from './color-area'
import ColorFieldDefault from './color-field'
import ColorPickerDefault from './color-picker'
import ColorSliderDefault from './color-slider'
import ColorSwatchDefault from './color-swatch'
import ColorSwatchPickerDefault, {
  ColorSwatchPickerItem,
} from './color-swatch-picker'
import ColorWheelDefault from './color-wheel'
import ComboBoxDefault from './combo-box'
import ContainerDefault from './container'
import CopyFieldDefault from './copy-field'
import CurrencyDefault from './currency'
import DateFieldDefault from './date-field'
import DatePickerDefault from './date-picker'
import DateRangePickerDefault from './date-range-picker'
import DialogDefault, {
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './dialog'
import DisclosureDefault, {
  DisclosureHeader,
  DisclosurePanel,
} from './disclosure'
import DisclosureGroupDefault from './disclosure-group'
import DividerDefault from './divider'
import DropZoneDefault, { FileTrigger as FileTriggerNamed } from './drop-zone'
import EmptyStateDefault from './empty-state'
import FabDefault from './fab'
import FabMenuDefault, { FabMenuItem } from './fab-menu'
import FeedDefault from './feed'
import FigureDefault from './figure'
import FormDefault from './form'
import GlyphPickerDefault, { GlyphPickerItem } from './glyph-picker'
import HighlightDefault from './highlight'
import IconButtonDefault from './icon-button'
import InlineAlertDefault from './inline-alert'
import KeyValueListDefault from './key-value-list'
import KeycapDefault from './keycap'
import LinkDefault from './link'
import ListDefault, { ListLoadMore, ListRow, ListSection } from './list'
import ListBoxDefault, {
  ListBoxItem,
  ListBoxLoadMore,
  ListBoxSection,
} from './list-box'
import ListDetailDefault from './list-detail'
import ListItemDefault from './list-item'
import LoadingIndicatorDefault from './loading-indicator'
import MenuDefault, {
  MenuContent,
  MenuDivider,
  MenuItem,
  MenuLoadMore,
  MenuSection,
  MenuSubmenu,
} from './menu'
import MeterDefault from './meter'
import NavigationBarDefault, { NavigationBarItem } from './navigation-bar'
import NavigationPaneDefault, {
  NavigationPaneItem,
  NavigationPaneSection,
} from './navigation-pane'
import NavigationRailDefault, {
  NavigationRailFab,
  NavigationRailItem,
} from './navigation-rail'
import NavigationTreeDefault, {
  NavigationTreeItem,
  NavigationTreeSection,
} from './navigation-tree'
import NumberFieldDefault from './number-field'
import PopoverDefault, {
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
} from './popover'
import ProductIconDefault from './product-icon'
import ProgressIndicatorDefault from './progress-indicator'
import ProgressRingDefault from './progress-ring'
import RadioGroupDefault, { Radio } from './radio-group'
import RangeCalendarDefault from './range-calendar'
import ReorderableListDefault from './reorderable-list'
import SearchFieldDefault from './search-field'
import SearchViewDefault, { SearchViewContent } from './search-view'
import SegmentedControlDefault, {
  SegmentedControlSegment,
} from './segmented-control'
import SelectDefault from './select'
import SheetDefault, {
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHandle,
  SheetHeader,
  SheetTitle,
} from './sheet'
import SkeletonDefault, {
  SkeletonBar,
  SkeletonCircle,
  SkeletonRow,
} from './skeleton'
import SliderDefault from './slider'
import SnackbarDefault from './snackbar'
import SplitButtonDefault, {
  SplitButtonAction,
  SplitButtonMenu,
} from './split-button'
import SpotlightCardDefault, { SpotlightCardAction } from './spotlight-card'
import StackDefault from './stack'
import StatusMarkDefault from './status-mark'
import StepListDefault, { StepListItem } from './step-list'
import SupportingPaneDefault from './supporting-pane'
import SwitchDefault from './switch'
import TableDefault, {
  TableBody,
  TableCell,
  TableColumn,
  TableFooter,
  TableHeader,
  TableLoadMore,
  TableRow,
} from './table'
import TabsDefault, { TabsList, TabsPanel, TabsPanels, TabsTab } from './tabs'
import TagDefault from './tag'
import TextDefault from './text'
import TextAreaDefault from './text-area'
import TextFieldDefault from './text-field'
import TimeFieldDefault from './time-field'
import TimePickerDefault from './time-picker'
import TimelineDefault, { TimelineItem } from './timeline'
import TokenFieldDefault from './token-field'
import ToolbarDefault from './toolbar'
import TooltipDefault from './tooltip'
import TreeDefault, { TreeItem, TreeLoadMore, TreeSection } from './tree'

// Hoisted rather than written inside its case: a function declared in a test
// that captures nothing is what `consistent-function-scoping` is after.
const AUTOCOMPLETE_FILTER: AutocompleteFilter = (textValue, inputValue) =>
  textValue.includes(inputValue)

// Read as source rather than as modules, because a type export leaves nothing
// behind at runtime: `Object.keys` over the barrel sees the components and
// none of their types. Both guards above run over names the barrel already
// lists, so they catch a type that stops resolving and never one a module
// exports that the barrel never picked up — which is how every name #827
// added came to be missing in the first place.
const MODULE_SOURCES = import.meta.glob('./*/index.tsx', {
  eager: true,
  import: 'default',
  query: '?raw',
})

const BARREL_SOURCE = Object.values(
  import.meta.glob('./index.ts', {
    eager: true,
    import: 'default',
    query: '?raw',
  }),
)[0]

/** Every name inside an `export type { … }` block of `source`. */
function typeExportsIn(source: string) {
  const names = new Set<string>()

  for (const [, block] of source.matchAll(/export type \{([^}]*)\}/g)) {
    for (const entry of block.split(/[,\n]/)) {
      const name = entry.trim().split(' as ').at(-1)?.trim()

      if (name !== undefined && name !== '') {
        names.add(name)
      }
    }
  }

  return names
}

// What a module keeps to itself on purpose. Each of these is the type of
// nothing public: the two DOM props are an `Omit<…> & Pick<…>` that exists
// only to build ButtonProps and LinkProps, and the two states are the
// parameter a `className` function is handed rather than the value of a prop
// — `Tree`, whose whole set is exported, has no equivalent of either.
//
// The list is load-bearing rather than an escape hatch. A name added here
// without a reason beside it turns the case below into a snapshot of
// whatever the barrel happens to export today.
const KEPT_INTERNAL = new Set([
  'ButtonDOMProps',
  'ButtonState',
  'IconButtonState',
  'LinkDOMProps',
])

describe('components barrel', () => {
  it('exposes exactly the documented public components', () => {
    expect(Object.keys(components)).toEqual([
      'AppBar',
      'Autocomplete',
      'Avatar',
      'Badge',
      'BarChart',
      'Breadcrumbs',
      'BreadcrumbsItem',
      'Button',
      'ButtonGroup',
      'Calendar',
      'Card',
      'Carousel',
      'CarouselItem',
      'Checkbox',
      'CheckboxGroup',
      'Chip',
      'ChipGroup',
      'ChipGroupChip',
      'Code',
      'ColorArea',
      'ColorField',
      'ColorPicker',
      'ColorSlider',
      'ColorSwatch',
      'ColorSwatchPicker',
      'ColorSwatchPickerItem',
      'ColorWheel',
      'ComboBox',
      'Container',
      'CopyField',
      'Currency',
      'DateField',
      'DatePicker',
      'DateRangePicker',
      'Dialog',
      'DialogBody',
      'DialogContent',
      'DialogFooter',
      'DialogHeader',
      'DialogTitle',
      'Disclosure',
      'DisclosureGroup',
      'DisclosureHeader',
      'DisclosurePanel',
      'Divider',
      'DropZone',
      'EmptyState',
      'Fab',
      'FabMenu',
      'FabMenuItem',
      'Feed',
      'Figure',
      'FileTrigger',
      'Form',
      'GlyphPicker',
      'GlyphPickerItem',
      'Highlight',
      'IconButton',
      'InlineAlert',
      'KeyValueList',
      'Keycap',
      'Link',
      'List',
      'ListBox',
      'ListBoxItem',
      'ListBoxLoadMore',
      'ListBoxSection',
      'ListDetail',
      'ListItem',
      'ListLoadMore',
      'ListRow',
      'ListSection',
      'LoadingIndicator',
      'Menu',
      'MenuContent',
      'MenuDivider',
      'MenuItem',
      'MenuLoadMore',
      'MenuSection',
      'MenuSubmenu',
      'Meter',
      'NavigationBar',
      'NavigationBarItem',
      'NavigationPane',
      'NavigationPaneItem',
      'NavigationPaneSection',
      'NavigationRail',
      'NavigationRailFab',
      'NavigationRailItem',
      'NavigationTree',
      'NavigationTreeItem',
      'NavigationTreeSection',
      'NumberField',
      'Popover',
      'PopoverContent',
      'PopoverDescription',
      'PopoverTitle',
      'ProductIcon',
      'ProgressIndicator',
      'ProgressRing',
      'Radio',
      'RadioGroup',
      'RangeCalendar',
      'ReorderableList',
      'SearchField',
      'SearchView',
      'SearchViewContent',
      'SegmentedControl',
      'SegmentedControlSegment',
      'Select',
      'Sheet',
      'SheetBody',
      'SheetContent',
      'SheetFooter',
      'SheetHandle',
      'SheetHeader',
      'SheetTitle',
      'Skeleton',
      'SkeletonBar',
      'SkeletonCircle',
      'SkeletonRow',
      'Slider',
      'Snackbar',
      'SplitButton',
      'SplitButtonAction',
      'SplitButtonMenu',
      'SpotlightCard',
      'SpotlightCardAction',
      'Stack',
      'StatusMark',
      'StepList',
      'StepListItem',
      'SupportingPane',
      'Switch',
      'Table',
      'TableBody',
      'TableCell',
      'TableColumn',
      'TableFooter',
      'TableHeader',
      'TableLoadMore',
      'TableRow',
      'Tabs',
      'TabsList',
      'TabsPanel',
      'TabsPanels',
      'TabsTab',
      'Tag',
      'Text',
      'TextArea',
      'TextField',
      'TimeField',
      'TimePicker',
      'Timeline',
      'TimelineItem',
      'TokenField',
      'Toolbar',
      'Tooltip',
      'Tree',
      'TreeItem',
      'TreeLoadMore',
      'TreeSection',
      'useAppBarScroll',
    ])
  })

  // Every name the barrel exports is its own module's object rather than a
  // re-wrapped one, so a barrel entry pointed at the wrong module fails here.
  // Written as static property reads, so a name missing from either side
  // fails to compile, and kept as one map rather than seventy near-identical
  // cases — which is how five of them came to be missing at once.
  //
  // FileTrigger is the one that is not a module's default: drop-zone exports
  // it alongside one, which is why it is aliased rather than suffixed.
  const OWN_MODULE = {
    AppBar: [components.AppBar, AppBarDefault],
    Autocomplete: [components.Autocomplete, AutocompleteDefault],
    Avatar: [components.Avatar, AvatarDefault],
    Badge: [components.Badge, BadgeDefault],
    BarChart: [components.BarChart, BarChartDefault],
    Breadcrumbs: [components.Breadcrumbs, BreadcrumbsDefault],
    BreadcrumbsItem: [components.BreadcrumbsItem, BreadcrumbsItem],
    Button: [components.Button, ButtonDefault],
    ButtonGroup: [components.ButtonGroup, ButtonGroupDefault],
    Calendar: [components.Calendar, CalendarDefault],
    Card: [components.Card, CardDefault],
    Carousel: [components.Carousel, CarouselDefault],
    CarouselItem: [components.CarouselItem, CarouselItem],
    Checkbox: [components.Checkbox, CheckboxDefault],
    CheckboxGroup: [components.CheckboxGroup, CheckboxGroupDefault],
    Chip: [components.Chip, ChipDefault],
    ChipGroup: [components.ChipGroup, ChipGroupDefault],
    ChipGroupChip: [components.ChipGroupChip, ChipGroupChip],
    Code: [components.Code, CodeDefault],
    ColorArea: [components.ColorArea, ColorAreaDefault],
    ColorField: [components.ColorField, ColorFieldDefault],
    ColorPicker: [components.ColorPicker, ColorPickerDefault],
    ColorSlider: [components.ColorSlider, ColorSliderDefault],
    ColorSwatch: [components.ColorSwatch, ColorSwatchDefault],
    ColorSwatchPicker: [components.ColorSwatchPicker, ColorSwatchPickerDefault],
    ColorSwatchPickerItem: [
      components.ColorSwatchPickerItem,
      ColorSwatchPickerItem,
    ],
    ColorWheel: [components.ColorWheel, ColorWheelDefault],
    ComboBox: [components.ComboBox, ComboBoxDefault],
    Container: [components.Container, ContainerDefault],
    CopyField: [components.CopyField, CopyFieldDefault],
    Currency: [components.Currency, CurrencyDefault],
    DateField: [components.DateField, DateFieldDefault],
    DatePicker: [components.DatePicker, DatePickerDefault],
    DateRangePicker: [components.DateRangePicker, DateRangePickerDefault],
    Dialog: [components.Dialog, DialogDefault],
    DialogBody: [components.DialogBody, DialogBody],
    DialogContent: [components.DialogContent, DialogContent],
    DialogFooter: [components.DialogFooter, DialogFooter],
    DialogHeader: [components.DialogHeader, DialogHeader],
    DialogTitle: [components.DialogTitle, DialogTitle],
    Disclosure: [components.Disclosure, DisclosureDefault],
    DisclosureGroup: [components.DisclosureGroup, DisclosureGroupDefault],
    DisclosureHeader: [components.DisclosureHeader, DisclosureHeader],
    DisclosurePanel: [components.DisclosurePanel, DisclosurePanel],
    Divider: [components.Divider, DividerDefault],
    DropZone: [components.DropZone, DropZoneDefault],
    EmptyState: [components.EmptyState, EmptyStateDefault],
    Fab: [components.Fab, FabDefault],
    FabMenu: [components.FabMenu, FabMenuDefault],
    FabMenuItem: [components.FabMenuItem, FabMenuItem],
    Feed: [components.Feed, FeedDefault],
    Figure: [components.Figure, FigureDefault],
    FileTrigger: [components.FileTrigger, FileTriggerNamed],
    Form: [components.Form, FormDefault],
    GlyphPicker: [components.GlyphPicker, GlyphPickerDefault],
    GlyphPickerItem: [components.GlyphPickerItem, GlyphPickerItem],
    Highlight: [components.Highlight, HighlightDefault],
    IconButton: [components.IconButton, IconButtonDefault],
    InlineAlert: [components.InlineAlert, InlineAlertDefault],
    Keycap: [components.Keycap, KeycapDefault],
    KeyValueList: [components.KeyValueList, KeyValueListDefault],
    Link: [components.Link, LinkDefault],
    List: [components.List, ListDefault],
    ListBox: [components.ListBox, ListBoxDefault],
    ListBoxItem: [components.ListBoxItem, ListBoxItem],
    ListBoxLoadMore: [components.ListBoxLoadMore, ListBoxLoadMore],
    ListBoxSection: [components.ListBoxSection, ListBoxSection],
    ListDetail: [components.ListDetail, ListDetailDefault],
    ListItem: [components.ListItem, ListItemDefault],
    ListLoadMore: [components.ListLoadMore, ListLoadMore],
    ListRow: [components.ListRow, ListRow],
    ListSection: [components.ListSection, ListSection],
    LoadingIndicator: [components.LoadingIndicator, LoadingIndicatorDefault],
    Menu: [components.Menu, MenuDefault],
    MenuContent: [components.MenuContent, MenuContent],
    MenuDivider: [components.MenuDivider, MenuDivider],
    MenuItem: [components.MenuItem, MenuItem],
    MenuLoadMore: [components.MenuLoadMore, MenuLoadMore],
    MenuSection: [components.MenuSection, MenuSection],
    MenuSubmenu: [components.MenuSubmenu, MenuSubmenu],
    Meter: [components.Meter, MeterDefault],
    NavigationBar: [components.NavigationBar, NavigationBarDefault],
    NavigationBarItem: [components.NavigationBarItem, NavigationBarItem],
    NavigationPane: [components.NavigationPane, NavigationPaneDefault],
    NavigationPaneItem: [components.NavigationPaneItem, NavigationPaneItem],
    NavigationPaneSection: [
      components.NavigationPaneSection,
      NavigationPaneSection,
    ],
    // oxlint-disable-next-line typescript/no-deprecated -- pinned in the surface for as long as it ships
    NavigationRail: [components.NavigationRail, NavigationRailDefault],
    NavigationRailFab: [components.NavigationRailFab, NavigationRailFab],
    NavigationRailItem: [components.NavigationRailItem, NavigationRailItem],
    // oxlint-disable-next-line typescript/no-deprecated -- pinned in the surface for as long as it ships
    NavigationTree: [components.NavigationTree, NavigationTreeDefault],
    NavigationTreeItem: [components.NavigationTreeItem, NavigationTreeItem],
    NavigationTreeSection: [
      components.NavigationTreeSection,
      NavigationTreeSection,
    ],
    NumberField: [components.NumberField, NumberFieldDefault],
    Popover: [components.Popover, PopoverDefault],
    PopoverContent: [components.PopoverContent, PopoverContent],
    PopoverDescription: [components.PopoverDescription, PopoverDescription],
    PopoverTitle: [components.PopoverTitle, PopoverTitle],
    ProductIcon: [components.ProductIcon, ProductIconDefault],
    ProgressIndicator: [components.ProgressIndicator, ProgressIndicatorDefault],
    ProgressRing: [components.ProgressRing, ProgressRingDefault],
    Radio: [components.Radio, Radio],
    RadioGroup: [components.RadioGroup, RadioGroupDefault],
    RangeCalendar: [components.RangeCalendar, RangeCalendarDefault],
    ReorderableList: [components.ReorderableList, ReorderableListDefault],
    SearchField: [components.SearchField, SearchFieldDefault],
    SearchView: [components.SearchView, SearchViewDefault],
    SearchViewContent: [components.SearchViewContent, SearchViewContent],
    SegmentedControl: [components.SegmentedControl, SegmentedControlDefault],
    SegmentedControlSegment: [
      components.SegmentedControlSegment,
      SegmentedControlSegment,
    ],
    Select: [components.Select, SelectDefault],
    Sheet: [components.Sheet, SheetDefault],
    SheetBody: [components.SheetBody, SheetBody],
    SheetContent: [components.SheetContent, SheetContent],
    SheetFooter: [components.SheetFooter, SheetFooter],
    SheetHandle: [components.SheetHandle, SheetHandle],
    SheetHeader: [components.SheetHeader, SheetHeader],
    SheetTitle: [components.SheetTitle, SheetTitle],
    Skeleton: [components.Skeleton, SkeletonDefault],
    SkeletonBar: [components.SkeletonBar, SkeletonBar],
    SkeletonCircle: [components.SkeletonCircle, SkeletonCircle],
    SkeletonRow: [components.SkeletonRow, SkeletonRow],
    Slider: [components.Slider, SliderDefault],
    Snackbar: [components.Snackbar, SnackbarDefault],
    SplitButton: [components.SplitButton, SplitButtonDefault],
    SplitButtonAction: [components.SplitButtonAction, SplitButtonAction],
    SplitButtonMenu: [components.SplitButtonMenu, SplitButtonMenu],
    SpotlightCard: [components.SpotlightCard, SpotlightCardDefault],
    SpotlightCardAction: [components.SpotlightCardAction, SpotlightCardAction],
    Stack: [components.Stack, StackDefault],
    StatusMark: [components.StatusMark, StatusMarkDefault],
    StepList: [components.StepList, StepListDefault],
    StepListItem: [components.StepListItem, StepListItem],
    SupportingPane: [components.SupportingPane, SupportingPaneDefault],
    Switch: [components.Switch, SwitchDefault],
    Table: [components.Table, TableDefault],
    TableBody: [components.TableBody, TableBody],
    TableCell: [components.TableCell, TableCell],
    TableColumn: [components.TableColumn, TableColumn],
    TableFooter: [components.TableFooter, TableFooter],
    TableHeader: [components.TableHeader, TableHeader],
    TableLoadMore: [components.TableLoadMore, TableLoadMore],
    TableRow: [components.TableRow, TableRow],
    Tabs: [components.Tabs, TabsDefault],
    TabsList: [components.TabsList, TabsList],
    TabsPanel: [components.TabsPanel, TabsPanel],
    TabsPanels: [components.TabsPanels, TabsPanels],
    TabsTab: [components.TabsTab, TabsTab],
    Tag: [components.Tag, TagDefault],
    Text: [components.Text, TextDefault],
    TextArea: [components.TextArea, TextAreaDefault],
    TextField: [components.TextField, TextFieldDefault],
    TimeField: [components.TimeField, TimeFieldDefault],
    Timeline: [components.Timeline, TimelineDefault],
    TimelineItem: [components.TimelineItem, TimelineItem],
    TimePicker: [components.TimePicker, TimePickerDefault],
    TokenField: [components.TokenField, TokenFieldDefault],
    Toolbar: [components.Toolbar, ToolbarDefault],
    Tooltip: [components.Tooltip, TooltipDefault],
    Tree: [components.Tree, TreeDefault],
    TreeItem: [components.TreeItem, TreeItem],
    TreeLoadMore: [components.TreeLoadMore, TreeLoadMore],
    TreeSection: [components.TreeSection, TreeSection],
    useAppBarScroll: [components.useAppBarScroll, useAppBarScroll],
  }

  // The map has to cover the same surface the exact-name case pins, or it
  // drifts the way it already had. Reading the barrel at runtime is what
  // makes adding an export and not a case here fail.
  // The other half of the two guards above: they read the barrel, this reads
  // the modules. A type exported by a component and absent from the barrel
  // fails here by name, which is what the suite could not say before.
  it('re-exports every type its modules export', () => {
    const exported = typeExportsIn(BARREL_SOURCE)
    const missing = Object.entries(MODULE_SOURCES)
      .flatMap(([path, source]) =>
        [...typeExportsIn(source)].map((name) => [path, name] as const),
      )
      .filter(([, name]) => !exported.has(name) && !KEPT_INTERNAL.has(name))
      .map(([path, name]) => `${name} (${path})`)

    expect(missing).toEqual([])
  })

  it('reads some module sources to check', () => {
    // A glob that matched nothing would make the case above pass over an
    // empty list.
    expect(Object.keys(MODULE_SOURCES).length).toBeGreaterThan(0)
    expect(typeExportsIn(BARREL_SOURCE).size).toBeGreaterThan(0)
  })

  it('re-exports every name it exports from its own module', () => {
    const mapped = new Set(Object.keys(OWN_MODULE))
    const exported = Object.keys(components)

    expect(exported.filter((name) => !mapped.has(name))).toEqual([])
    expect(mapped.size).toBe(exported.length)
  })

  it.each(Object.entries(OWN_MODULE))(
    're-exports %s as the same reference as its own module',
    (_name, [fromBarrel, fromModule]) => {
      expect(fromBarrel).toBe(fromModule)
    },
  )

  it('re-exports the AppBarProps type', () => {
    const props: AppBarProps = { size: 'lg' }
    expect(props.size).toBe('lg')
  })

  it('re-exports the AppBarScroll types', () => {
    const options: AppBarScrollOptions = { collapseAfter: 24 }
    const collapsed: AppBarScroll['collapsed'] = false
    expect(options.collapseAfter).toBe(24)
    expect(collapsed).toBe(false)
  })

  it('re-exports the AvatarProps type', () => {
    const props: AvatarProps = { name: 'Ada Lovelace' }
    expect(props.name).toBe('Ada Lovelace')
  })

  it('re-exports the ListDensity and ListItemDensity types', () => {
    const list: ListDensity = 'compact'
    const item: ListItemDensity = 'compact'
    expect([list, item]).toEqual(['compact', 'compact'])
  })

  it('re-exports the AvatarTone type', () => {
    const tone: AvatarTone = 'ink'
    expect(tone).toBe('ink')
  })

  it('re-exports the TagProps type', () => {
    const props: TagProps = { tone: 'positive' }
    expect(props.tone).toBe('positive')
  })

  it('re-exports the BreadcrumbsProps type', () => {
    const props: BreadcrumbsProps = { 'aria-label': 'Label' }
    expect(props['aria-label']).toBe('Label')
  })

  it('re-exports the ButtonProps type', () => {
    const props: ButtonProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the CardProps type', () => {
    const props: CardProps = { variant: 'outlined' }
    expect(props.variant).toBe('outlined')
  })

  it('re-exports the ChipProps type', () => {
    const props: ChipProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the ChipActionProps type', () => {
    const props: ChipActionProps = { children: 'test', variant: 'assist' }
    expect(props.variant).toBe('assist')
  })

  it('re-exports the ChipDropdownProps type', () => {
    const props: ChipDropdownProps = { children: 'test', variant: 'dropdown' }
    expect(props.variant).toBe('dropdown')
  })

  it('re-exports the ChipFilterProps type', () => {
    const props: ChipFilterProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the ChipVariant type', () => {
    const value: ChipVariant = 'suggestion'
    expect(value).toBe('suggestion')
  })

  it('re-exports the CodeBlockProps type', () => {
    const props: CodeBlockProps = { block: true, label: 'shell' }
    expect(props.label).toBe('shell')
  })

  it('re-exports the CodeInlineProps type', () => {
    const props: CodeInlineProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the CodeProps type', () => {
    const props: CodeProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the ContainerProps type', () => {
    const props: ContainerProps = { maxInlineSize: '58ch' }
    expect(props.maxInlineSize).toBe('58ch')
  })

  it('re-exports the CopyFieldProps type', () => {
    const props: CopyFieldProps = { value: 'first.second.third' }
    expect(props.value).toBe('first.second.third')
  })

  it('re-exports the CurrencyProps type', () => {
    const props: CurrencyProps = { value: 12.5 }
    expect(props.value).toBe(12.5)
  })

  it('re-exports the DisclosureProps type', () => {
    const props: DisclosureProps = { defaultExpanded: true }
    expect(props.defaultExpanded).toBe(true)
  })

  it('re-exports the DisclosureGroupProps type', () => {
    const props: DisclosureGroupProps = { allowsMultipleExpanded: true }
    expect(props.allowsMultipleExpanded).toBe(true)
  })

  it('re-exports the FeedProps type', () => {
    const props: FeedProps = { minItemWidth: '272px' }
    expect(props.minItemWidth).toBe('272px')
  })

  it('re-exports the IconButtonProps type', () => {
    const props: IconButtonProps = { 'aria-label': 'Add' }
    expect(props['aria-label']).toBe('Add')
  })

  it('re-exports the KeycapProps type', () => {
    const props: KeycapProps = { children: 'Enter' }
    expect(props.children).toBe('Enter')
  })

  it('re-exports the LinkProps type', () => {
    const props: LinkProps = { tone: 'inherit' }
    expect(props.tone).toBe('inherit')
  })

  it('re-exports the ListDetailProps type', () => {
    const props: ListDetailProps = { showing: 'detail' }
    expect(props.showing).toBe('detail')
  })

  it('re-exports the ListItemProps type', () => {
    const props: ListItemProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  // `List.Item`'s own, which is a different type from the standalone row's
  // above: `textValue` belongs to this one and compiles against neither the
  // other nor the name a call site reaches for first.
  it('re-exports the ListRowProps type', () => {
    const props: ListRowProps = { children: 'test', textValue: 'test' }
    expect(props.textValue).toBe('test')
  })

  it('re-exports the ListSectionProps type', () => {
    const props: ListSectionProps = { header: 'test' }
    expect(props.header).toBe('test')
  })

  it('re-exports the ListLoadMoreProps type', () => {
    const props: ListLoadMoreProps = { label: 'test' }
    expect(props.label).toBe('test')
  })

  it('re-exports the PopoverProps type', () => {
    const props: PopoverProps = { size: 'sm' }
    expect(props.size).toBe('sm')
  })

  it('re-exports the ProductIconProps type', () => {
    const props: ProductIconProps = { name: 'First item' }
    expect(props.name).toBe('First item')
  })

  it('re-exports the DividerProps type', () => {
    const props: DividerProps = { orientation: 'vertical' }
    expect(props.orientation).toBe('vertical')
  })

  it('re-exports the SheetProps type', () => {
    const props: SheetProps = { defaultOpen: true }
    expect(props.defaultOpen).toBe(true)
  })

  it('re-exports the StackProps type', () => {
    const props: StackProps = { gap: 'lg' }
    expect(props.gap).toBe('lg')
  })

  it('re-exports the SupportingPaneProps type', () => {
    const props: SupportingPaneProps = { main: 'Headline' }
    expect(props.main).toBe('Headline')
  })

  it('re-exports the TabsProps type', () => {
    const props: TabsProps = { defaultSelectedKey: 'first' }
    expect(props.defaultSelectedKey).toBe('first')
  })

  it('re-exports the TextProps type', () => {
    const props: TextProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the TextFieldProps type', () => {
    const props: TextFieldProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the CheckboxProps type', () => {
    const props: CheckboxProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the CheckboxGroupProps type', () => {
    const props: CheckboxGroupProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the RadioGroupProps type', () => {
    const props: RadioGroupProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the RadioProps type', () => {
    const props: RadioProps = { value: 'first' }
    expect(props.value).toBe('first')
  })

  it('re-exports the SwitchProps type', () => {
    const props: SwitchProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the SliderProps type', () => {
    const props: SliderProps = { defaultValue: 40 }
    expect(props.defaultValue).toBe(40)
  })

  it('re-exports the SliderSize type', () => {
    const value: SliderSize = 'md'
    expect(value).toBe('md')
  })

  it('re-exports the NumberFieldProps type', () => {
    const props: NumberFieldProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the SearchFieldProps type', () => {
    const props: SearchFieldProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the SegmentedControlProps type', () => {
    const props: SegmentedControlProps = { 'aria-label': 'Label' }
    expect(props['aria-label']).toBe('Label')
  })

  it('re-exports the SegmentedControlSegmentProps type', () => {
    const props: SegmentedControlSegmentProps = { id: 'first' }
    expect(props.id).toBe('first')
  })

  it('re-exports the TextAreaProps type', () => {
    const props: TextAreaProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the GlyphPickerProps type', () => {
    const props: GlyphPickerProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the GlyphPickerItemProps type', () => {
    const props: GlyphPickerItemProps = {
      children: 'test',
      label: 'Label',
      value: 'test',
    }
    expect(props.label).toBe('Label')
  })

  it('re-exports the HighlightProps type', () => {
    const props: HighlightProps = { children: 'Label', query: 'lab' }
    expect(props.query).toBe('lab')
  })

  it('re-exports the FormProps type', () => {
    const props: FormProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the DialogProps type', () => {
    const props: DialogProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the ToolbarProps type', () => {
    const props: ToolbarProps = { 'aria-label': 'Label' }
    expect(props['aria-label']).toBe('Label')
  })

  it('re-exports the TooltipProps type', () => {
    const props: TooltipProps = { label: 'Supporting text' }
    expect(props.label).toBe('Supporting text')
  })

  it('re-exports the ProgressIndicatorProps type', () => {
    const props: ProgressIndicatorProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the MeterProps type', () => {
    const props: MeterProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the SnackbarProps type', () => {
    const queue = new SnackbarDefault.Queue()
    const props: SnackbarProps = { queue }
    expect(props.queue).toBe(queue)
  })

  it('re-exports the ListBoxProps type', () => {
    const props: ListBoxProps = { 'aria-label': 'Label' }
    expect(props['aria-label']).toBe('Label')
  })

  it('re-exports the MenuProps type', () => {
    const props: MenuProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the SelectProps type', () => {
    const props: SelectProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the ComboBoxProps type', () => {
    const props: ComboBoxProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the AutocompleteProps type', () => {
    const props: AutocompleteProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the ChipGroupProps type', () => {
    const props: ChipGroupProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the TokenFieldProps type', () => {
    const props: TokenFieldProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  // The bare name is the assertion in the four below and the second
  // declaration in the six date and time ones. A generic prop type written
  // without an argument is a compile error unless its parameter has a
  // default, and ten of them had none — see the rule in AGENTS.md, under
  // Conventions. Where the argument would be the default the lint rule
  // forbids writing it, which is why only the date ones carry both forms.
  it('re-exports the TreeProps type', () => {
    const props: TreeProps = { 'aria-label': 'Label' }
    expect(props['aria-label']).toBe('Label')
  })

  it('re-exports the NavigationTreeProps type', () => {
    const props: NavigationTreeProps = { 'aria-label': 'Label' }
    expect(props['aria-label']).toBe('Label')
  })

  it('re-exports the ListProps type', () => {
    const props: ListProps = { 'aria-label': 'Label' }
    expect(props['aria-label']).toBe('Label')
  })

  it('re-exports the CalendarProps type', () => {
    const props: CalendarProps<CalendarDate> = { 'aria-label': 'Label' }
    const bare: CalendarProps = { 'aria-label': 'Label' }
    expect(props['aria-label']).toBe('Label')
    expect(bare).toEqual(props)
  })

  it('re-exports the calendar marker types', () => {
    const shape: CalendarMarkerShape = 'dashes'
    const tone: CalendarMarkerTone = 'caution'
    const kind: CalendarMarkerKind = { label: 'Label', shape, tone }
    const marker: CalendarMarker = {
      date: new CalendarDate(2026, 9, 3),
      kind: 'first',
    }
    const props: CalendarProps = {
      'aria-label': 'Label',
      markerKinds: { first: kind },
      markers: [marker],
    }
    expect(props.markerKinds?.first.shape).toBe('dashes')
  })

  it('re-exports the RangeCalendarProps type', () => {
    const props: RangeCalendarProps<CalendarDate> = { 'aria-label': 'Label' }
    const bare: RangeCalendarProps = { 'aria-label': 'Label' }
    expect(props['aria-label']).toBe('Label')
    expect(bare).toEqual(props)
  })

  it('re-exports the DateFieldProps type', () => {
    const props: DateFieldProps<CalendarDate> = { label: 'Label' }
    const bare: DateFieldProps = { label: 'Label' }
    expect(props.label).toBe('Label')
    expect(bare).toEqual(props)
  })

  it('re-exports the TimeFieldProps type', () => {
    const props: TimeFieldProps<Time> = { label: 'Label' }
    const bare: TimeFieldProps = { label: 'Label' }
    expect(props.label).toBe('Label')
    expect(bare).toEqual(props)
  })

  it('re-exports the DatePickerProps type', () => {
    const props: DatePickerProps<CalendarDate> = { label: 'Label' }
    const bare: DatePickerProps = { label: 'Label' }
    expect(props.label).toBe('Label')
    expect(bare).toEqual(props)
  })

  it('re-exports the DateRangePickerProps type', () => {
    const props: DateRangePickerProps<CalendarDate> = { label: 'Label' }
    const bare: DateRangePickerProps = { label: 'Label' }
    expect(props.label).toBe('Label')
    expect(bare).toEqual(props)
  })

  it('re-exports the ColorSwatchProps type', () => {
    const props: ColorSwatchProps = { color: '#6750A4' }
    expect(props.color).toBe('#6750A4')
  })

  it('re-exports the ColorSwatchPickerProps type', () => {
    const props: ColorSwatchPickerProps = { defaultValue: '#6750A4' }
    expect(props.defaultValue).toBe('#6750A4')
  })

  it('re-exports the ColorSliderProps type', () => {
    const props: ColorSliderProps = { channel: 'hue' }
    expect(props.channel).toBe('hue')
  })

  it('re-exports the ColorAreaProps type', () => {
    const props: ColorAreaProps = { xChannel: 'saturation' }
    expect(props.xChannel).toBe('saturation')
  })

  it('re-exports the ColorWheelProps type', () => {
    const props: ColorWheelProps = { outerRadius: 100 }
    expect(props.outerRadius).toBe(100)
  })

  it('re-exports the ColorFieldProps type', () => {
    const props: ColorFieldProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the ColorPickerProps type', () => {
    const props: ColorPickerProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the ButtonSize type', () => {
    const value: ButtonSize = 'md'
    expect(value).toBe('md')
  })

  it('re-exports the ButtonVariant type', () => {
    const value: ButtonVariant = 'filled'
    expect(value).toBe('filled')
  })

  it('re-exports the CardVariant type', () => {
    const value: CardVariant = 'outlined'
    expect(value).toBe('outlined')
  })

  it('re-exports the ComboBoxSelectionMode type', () => {
    const value: ComboBoxSelectionMode = 'single'
    expect(value).toBe('single')
  })

  it('re-exports the CurrencyDisplay type', () => {
    const value: CurrencyDisplay = 'narrowSymbol'
    expect(value).toBe('narrowSymbol')
  })

  it('re-exports the CurrencyNotation type', () => {
    const value: CurrencyNotation = 'compact'
    expect(value).toBe('compact')
  })

  it('re-exports the CurrencySignDisplay type', () => {
    const value: CurrencySignDisplay = 'always'
    expect(value).toBe('always')
  })

  it('re-exports the CurrencyTone type', () => {
    const value: CurrencyTone = 'auto'
    expect(value).toBe('auto')
  })

  it('re-exports the FieldVariant type', () => {
    // oxlint-disable-next-line typescript/no-deprecated -- exported for as long as the deprecated `variant` prop takes it
    const value: FieldVariant = 'filled'
    expect(value).toBe('filled')
  })

  it('re-exports the IconButtonSize type', () => {
    const value: IconButtonSize = 'md'
    expect(value).toBe('md')
  })

  it('re-exports the IconButtonVariant type', () => {
    const value: IconButtonVariant = 'standard'
    expect(value).toBe('standard')
  })

  it('re-exports the LinkTone type', () => {
    const value: LinkTone = 'primary'
    expect(value).toBe('primary')
  })

  it('re-exports the LinkUnderline type', () => {
    const value: LinkUnderline = 'hover'
    expect(value).toBe('hover')
  })

  it('re-exports the MenuAlign type', () => {
    const value: MenuAlign = 'start'
    expect(value).toBe('start')
  })

  it('re-exports the MenuSide type', () => {
    const value: MenuSide = 'bottom'
    expect(value).toBe('bottom')
  })

  it('re-exports the MeterSize type', () => {
    const value: MeterSize = 'lg'
    expect(value).toBe('lg')
  })

  it('re-exports the MeterTone type', () => {
    const value: MeterTone = 'ink'
    expect(value).toBe('ink')
  })

  it('re-exports the PopoverAlign type', () => {
    const value: PopoverAlign = 'center'
    expect(value).toBe('center')
  })

  it('re-exports the PopoverSide type', () => {
    const value: PopoverSide = 'top'
    expect(value).toBe('top')
  })

  it('re-exports the PopoverSize type', () => {
    const value: PopoverSize = 'sm'
    expect(value).toBe('sm')
  })

  it('re-exports the PopoverTrigger type', () => {
    const value: PopoverTrigger = 'press'
    expect(value).toBe('press')
  })

  it('re-exports the ProgressIndicatorShape type', () => {
    const value: ProgressIndicatorShape = 'wavy'
    expect(value).toBe('wavy')
  })

  it('re-exports the ProgressIndicatorTone type', () => {
    const value: ProgressIndicatorTone = 'accent'
    expect(value).toBe('accent')
  })

  it('re-exports the ProgressIndicatorVariant type', () => {
    const value: ProgressIndicatorVariant = 'linear'
    expect(value).toBe('linear')
  })

  it('re-exports the DividerInset type', () => {
    const value: DividerInset = 'none'
    expect(value).toBe('none')
  })

  it('re-exports the TableAlign type', () => {
    const value: TableAlign = 'end'
    expect(value).toBe('end')
  })

  it('re-exports the TagTone type', () => {
    const value: TagTone = 'positive'
    expect(value).toBe('positive')
  })

  it('re-exports the TabsLayout type', () => {
    const value: TabsLayout = 'scrollable'
    expect(value).toBe('scrollable')
  })

  it('re-exports the TabsVariant type', () => {
    const value: TabsVariant = 'secondary'
    expect(value).toBe('secondary')
  })

  it('re-exports the TagVariant type', () => {
    const value: TagVariant = 'outlined'
    expect(value).toBe('outlined')
  })

  it('re-exports the ToolbarFieldDensity type', () => {
    const value: ToolbarFieldDensity = 'comfortable'
    expect(value).toBe('comfortable')
  })

  it('re-exports the ToolbarTone type', () => {
    const value: ToolbarTone = 'neutral'
    expect(value).toBe('neutral')
  })

  it('re-exports the TooltipAlign type', () => {
    const value: TooltipAlign = 'center'
    expect(value).toBe('center')
  })

  it('re-exports the TooltipPurpose type', () => {
    const value: TooltipPurpose = 'hint'
    expect(value).toBe('hint')
  })

  it('re-exports the TooltipSide type', () => {
    const value: TooltipSide = 'bottom'
    expect(value).toBe('bottom')
  })

  it('re-exports the BreadcrumbsItemProps type', () => {
    const props: BreadcrumbsItemProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the ChipGroupChipProps type', () => {
    const props: ChipGroupChipProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the ColorSwatchPickerItemProps type', () => {
    const props: ColorSwatchPickerItemProps = { color: '#2563eb' }
    expect(props.color).toBe('#2563eb')
  })

  it('re-exports the DialogContentProps type', () => {
    const props: DialogContentProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the DialogTitleProps type', () => {
    const props: DialogTitleProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the DisclosureHeaderProps type', () => {
    const props: DisclosureHeaderProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the DisclosurePanelProps type', () => {
    const props: DisclosurePanelProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the ListBoxItemProps type', () => {
    const props: ListBoxItemProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the ListBoxLoadMoreProps type', () => {
    const props: ListBoxLoadMoreProps = { label: 'test' }
    expect(props.label).toBe('test')
  })

  it('re-exports the ListBoxSectionProps type', () => {
    const props: ListBoxSectionProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the MenuContentProps type', () => {
    const props: MenuContentProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the MenuItemProps type', () => {
    const props: MenuItemProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the MenuLoadMoreProps type', () => {
    const props: MenuLoadMoreProps = { label: 'test' }
    expect(props.label).toBe('test')
  })

  it('re-exports the MenuSectionProps type', () => {
    const props: MenuSectionProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the MenuDividerProps type', () => {
    const props: MenuDividerProps = { inset: 'none' }
    expect(props.inset).toBe('none')
  })

  it('re-exports the MenuSubmenuProps type', () => {
    const element = createElement('span')
    const props: MenuSubmenuProps = {
      children: [element, element],
      delay: 200,
    }
    expect(props.delay).toBe(200)
  })

  it('re-exports the PopoverContentProps type', () => {
    const props: PopoverContentProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the PopoverDescriptionProps type', () => {
    const props: PopoverDescriptionProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the PopoverTitleProps type', () => {
    const props: PopoverTitleProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the SheetContentProps type', () => {
    const props: SheetContentProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the SheetTitleProps type', () => {
    const props: SheetTitleProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the TableLoadMoreProps type', () => {
    const props: TableLoadMoreProps = { label: 'test' }
    expect(props.label).toBe('test')
  })

  it('re-exports the TabsListProps type', () => {
    const props: TabsListProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the TabsPanelProps type', () => {
    const props: TabsPanelProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the TabsPanelsProps type', () => {
    const props: TabsPanelsProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the TabsTabProps type', () => {
    const props: TabsTabProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the AutocompleteFilter type', () => {
    expect(typeof AUTOCOMPLETE_FILTER).toBe('function')
  })

  it('re-exports the TokenSegment type', () => {
    const segment: Pick<TokenSegment, 'text'> = { text: 'test' }
    expect(segment.text).toBe('test')
  })

  it('re-exports the SnackbarAction type', () => {
    const action: SnackbarAction = { label: 'Undo', onPress: () => {} }
    expect(action.label).toBe('Undo')
  })

  it('re-exports the SnackbarMessage type', () => {
    const message: SnackbarMessage = {
      action: undefined,
      message: 'First item',
      showCloseButton: false,
    }
    expect(message.message).toBe('First item')
  })

  it('re-exports the SnackbarOptions type', () => {
    const options: SnackbarOptions = { showCloseButton: true }
    expect(options.showCloseButton).toBe(true)
  })

  it('re-exports the SnackbarTone type', () => {
    const tone: SnackbarTone = 'failure'
    expect(tone).toBe('failure')
  })

  it('re-exports the SnackbarQueue type', () => {
    const queue: SnackbarQueue = new SnackbarDefault.Queue()
    expect(typeof queue.add).toBe('function')
  })

  it('re-exports the SnackbarRegionRenderProps type', () => {
    const state: Pick<
      SnackbarRegionRenderProps<SnackbarMessage>,
      'isFocused'
    > = {
      isFocused: false,
    }
    expect(state.isFocused).toBe(false)
  })

  it('re-exports the BadgeProps type', () => {
    const props: BadgeProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the NavigationBarProps type', () => {
    const props: NavigationBarProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the NavigationRailProps type', () => {
    const props: NavigationRailProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the NavigationRailFabProps type', () => {
    const props: NavigationRailFabProps = { label: 'test' }
    expect(props.label).toBe('test')
  })

  it('re-exports the FabProps type', () => {
    const props: FabProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the FabMenuProps type', () => {
    const props: FabMenuProps = {
      'aria-label': 'Label',
      children: 'test',
      icon: null,
    }
    expect(props.children).toBe('test')
  })

  it('re-exports the FabMenuItemProps type', () => {
    const props: FabMenuItemProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the ButtonGroupProps type', () => {
    const props: ButtonGroupProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the SplitButtonProps type', () => {
    const props: SplitButtonProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the SplitButtonActionProps type', () => {
    const props: SplitButtonActionProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the SplitButtonMenuProps type', () => {
    const props: SplitButtonMenuProps = {
      'aria-label': 'Label',
      children: 'test',
    }
    expect(props.children).toBe('test')
  })

  it('re-exports the SearchViewProps type', () => {
    const props: SearchViewProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the SearchViewContentProps type', () => {
    const props: SearchViewContentProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the CarouselProps type', () => {
    const props: CarouselProps = { label: 'Label' }
    expect(props.label).toBe('Label')
  })

  it('re-exports the CarouselItemProps type', () => {
    const props: CarouselItemProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the CarouselItemRenderProps type', () => {
    const state: CarouselItemRenderProps = { visibleWidth: 56, width: 240 }
    expect(state.visibleWidth).toBe(56)
  })

  it('re-exports the TimePickerProps type', () => {
    const props: TimePickerProps = { label: 'test' }
    expect(props.label).toBe('test')
  })

  it('re-exports the LoadingIndicatorProps type', () => {
    const props: LoadingIndicatorProps = { contained: true }
    expect(props.contained).toBe(true)
  })

  it('re-exports the LoadingIndicatorSize type', () => {
    const value: LoadingIndicatorSize = 'sm'
    expect(value).toBe('sm')
  })

  it('re-exports the EmptyStateProps type', () => {
    const props: EmptyStateProps = { title: 'test' }
    expect(props.title).toBe('test')
  })

  it('re-exports the EmptyStateAction type', () => {
    const action: EmptyStateAction = { label: 'test' }
    expect(action.label).toBe('test')
  })

  it('re-exports the EmptyStateKind type', () => {
    const kind: EmptyStateKind = 'done'
    expect(kind).toBe('done')
  })

  it('re-exports the EmptyStateSize type', () => {
    const size: EmptyStateSize = 'inline'
    expect(size).toBe('inline')
  })

  it('re-exports the SkeletonProps type', () => {
    const props: SkeletonProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the SkeletonBarProps type', () => {
    const props: SkeletonBarProps = { width: '50%' }
    expect(props.width).toBe('50%')
  })

  it('re-exports the SkeletonBarSize type', () => {
    const size: SkeletonBarSize = 'lg'
    expect(size).toBe('lg')
  })

  it('re-exports the SkeletonCircleProps type', () => {
    const props: SkeletonCircleProps = { id: 'test' }
    expect(props.id).toBe('test')
  })

  it('re-exports the SkeletonRowProps type', () => {
    const props: SkeletonRowProps = { lines: 2 }
    expect(props.lines).toBe(2)
  })

  it('re-exports the InlineAlertAction type', () => {
    const action: InlineAlertAction = { label: 'test' }
    expect(action.label).toBe('test')
  })

  it('re-exports the InlineAlertProps type', () => {
    const props: InlineAlertProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the InlineAlertTone type', () => {
    const value: InlineAlertTone = 'caution'
    expect(value).toBe('caution')
  })

  it('re-exports the StatusMarkProps type', () => {
    const props: StatusMarkProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the StatusMarkShape type', () => {
    const value: StatusMarkShape = 'diamond'
    expect(value).toBe('diamond')
  })

  it('re-exports the StatusMarkSize type', () => {
    const value: StatusMarkSize = 'lg'
    expect(value).toBe('lg')
  })

  it('re-exports the StatusMarkState type', () => {
    const value: StatusMarkState = 'late'
    expect(value).toBe('late')
  })

  it('re-exports the FigureProps type', () => {
    const props: FigureProps = { value: 1 }
    expect(props.value).toBe(1)
  })

  it('re-exports the FigureTone type', () => {
    const value: FigureTone = 'positive'
    expect(value).toBe('positive')
  })

  it('re-exports the FigureVariant type', () => {
    const value: FigureVariant = 'hero'
    expect(value).toBe('hero')
  })

  it('re-exports the SpotlightCardActionProps type', () => {
    const props: SpotlightCardActionProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the SpotlightCardActionVariant type', () => {
    const value: SpotlightCardActionVariant = 'tonal'
    expect(value).toBe('tonal')
  })

  it('re-exports the SpotlightCardProps type', () => {
    const props: SpotlightCardProps = { title: 'test' }
    expect(props.title).toBe('test')
  })

  it('re-exports the NavigationPaneProps type', () => {
    const props: NavigationPaneProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the NavigationPaneItemProps type', () => {
    const props: NavigationPaneItemProps = {
      children: 'test',
      href: '#test',
      icon: null,
      trailing: '+1',
    }
    expect(props.trailing).toBe('+1')
  })

  it('re-exports the NavigationPaneSectionProps type', () => {
    const props: NavigationPaneSectionProps = { title: 'test' }
    expect(props.title).toBe('test')
  })

  it('re-exports the TimelineProps type', () => {
    const props: TimelineProps = { children: 'test', now: new Date(0) }
    expect(props.children).toBe('test')
  })

  it('re-exports the TimelineItemProps type', () => {
    const props: TimelineItemProps = { children: 'test', time: new Date(0) }
    expect(props.children).toBe('test')
  })

  it('re-exports the StepListProps type', () => {
    const props: StepListProps = { children: 'test' }
    expect(props.children).toBe('test')
  })

  it('re-exports the StepListItemProps type', () => {
    const props: StepListItemProps = { children: 'test', title: 'Title' }
    expect(props.title).toBe('Title')
  })

  it('re-exports the KeyValueList types', () => {
    const item: KeyValueListItem = {
      isFigure: true,
      label: 'Label',
      value: '01',
    }
    const props: KeyValueListProps = { items: [item] }
    expect(props.items[0].label).toBe('Label')
  })

  it('re-exports the ReorderableList types', () => {
    const item: ReorderableListItem = { id: 'a', label: 'First item' }
    const move: ReorderableListMove = { from: 0, id: 'a', keys: ['a'], to: 0 }
    const labels: Partial<ReorderableListLabels> = { moving: 'moving' }
    const props: ReorderableListProps = {
      'aria-label': 'Label',
      items: [item],
      labels,
      onMove: () => undefined,
    }
    expect(props.items[0].label).toBe('First item')
    expect(move.keys).toEqual(['a'])
  })

  it('re-exports the BarChart types', () => {
    const goal: BarChartGoal = {
      label: 'Goal',
      metLabel: 'Goal met',
      value: 2,
    }
    const item: BarChartItem = {
      isCurrent: true,
      label: 'First item',
      value: 1,
    }
    const props: BarChartProps = { goal, items: [item], label: 'Label' }
    expect(props.items[0].label).toBe('First item')
  })

  it('re-exports the ProgressRing types', () => {
    const kind: ProgressRingKind = 'timer'
    const size: ProgressRingSize = 'lg'
    const status: ProgressRingStatus = 'paused'
    const props: ProgressRingProps = {
      kind,
      label: 'Label',
      size,
      status,
      valueLabel: '01',
    }
    expect(props.valueLabel).toBe('01')
  })

  it('re-exports the TimePickerMode type', () => {
    const value: TimePickerMode = 'input'
    expect(value).toBe('input')
  })

  it('re-exports the CarouselLayout type', () => {
    const value: CarouselLayout = 'hero'
    expect(value).toBe('hero')
  })
})
