import * as core from '@kanso-labs/kanso-ui-core'
import * as reactAria from 'react-aria-components'
import { describe, expect, expectTypeOf, it } from 'vitest'

import * as publicApi from '.'
import packageJson from '../package.json'
import * as componentsBarrel from './components'
import {
  AppBar as ComponentsAppBar,
  Autocomplete as ComponentsAutocomplete,
  Avatar as ComponentsAvatar,
  Badge as ComponentsBadge,
  BarChart as ComponentsBarChart,
  Breadcrumbs as ComponentsBreadcrumbs,
  BreadcrumbsItem as ComponentsBreadcrumbsItem,
  Button as ComponentsButton,
  ButtonGroup as ComponentsButtonGroup,
  Calendar as ComponentsCalendar,
  Card as ComponentsCard,
  Carousel as ComponentsCarousel,
  CarouselItem as ComponentsCarouselItem,
  Checkbox as ComponentsCheckbox,
  CheckboxGroup as ComponentsCheckboxGroup,
  Chip as ComponentsChip,
  ChipGroup as ComponentsChipGroup,
  ChipGroupChip as ComponentsChipGroupChip,
  Code as ComponentsCode,
  ColorArea as ComponentsColorArea,
  ColorField as ComponentsColorField,
  ColorPicker as ComponentsColorPicker,
  ColorSlider as ComponentsColorSlider,
  ColorSwatch as ComponentsColorSwatch,
  ColorSwatchPicker as ComponentsColorSwatchPicker,
  ColorSwatchPickerItem as ComponentsColorSwatchPickerItem,
  ColorWheel as ComponentsColorWheel,
  ComboBox as ComponentsComboBox,
  Container as ComponentsContainer,
  CopyField as ComponentsCopyField,
  Currency as ComponentsCurrency,
  DateField as ComponentsDateField,
  DatePicker as ComponentsDatePicker,
  DateRangePicker as ComponentsDateRangePicker,
  Dialog as ComponentsDialog,
  DialogBody as ComponentsDialogBody,
  DialogContent as ComponentsDialogContent,
  DialogFooter as ComponentsDialogFooter,
  DialogHeader as ComponentsDialogHeader,
  DialogTitle as ComponentsDialogTitle,
  Disclosure as ComponentsDisclosure,
  DisclosureGroup as ComponentsDisclosureGroup,
  DisclosureHeader as ComponentsDisclosureHeader,
  DisclosurePanel as ComponentsDisclosurePanel,
  Divider as ComponentsDivider,
  DropZone as ComponentsDropZone,
  EmptyState as ComponentsEmptyState,
  Fab as ComponentsFab,
  FabMenu as ComponentsFabMenu,
  FabMenuItem as ComponentsFabMenuItem,
  Feed as ComponentsFeed,
  Figure as ComponentsFigure,
  FileTrigger as ComponentsFileTrigger,
  Form as ComponentsForm,
  GlyphPicker as ComponentsGlyphPicker,
  GlyphPickerItem as ComponentsGlyphPickerItem,
  Highlight as ComponentsHighlight,
  IconButton as ComponentsIconButton,
  InlineAlert as ComponentsInlineAlert,
  Keycap as ComponentsKeycap,
  KeyValueList as ComponentsKeyValueList,
  Link as ComponentsLink,
  List as ComponentsList,
  ListBox as ComponentsListBox,
  ListBoxItem as ComponentsListBoxItem,
  ListBoxLoadMore as ComponentsListBoxLoadMore,
  ListBoxSection as ComponentsListBoxSection,
  ListDetail as ComponentsListDetail,
  ListItem as ComponentsListItem,
  ListLoadMore as ComponentsListLoadMore,
  ListRow as ComponentsListRow,
  ListSection as ComponentsListSection,
  LoadingIndicator as ComponentsLoadingIndicator,
  Menu as ComponentsMenu,
  MenuContent as ComponentsMenuContent,
  MenuDivider as ComponentsMenuDivider,
  MenuItem as ComponentsMenuItem,
  MenuLoadMore as ComponentsMenuLoadMore,
  MenuSection as ComponentsMenuSection,
  MenuSubmenu as ComponentsMenuSubmenu,
  Meter as ComponentsMeter,
  NavigationBar as ComponentsNavigationBar,
  NavigationBarItem as ComponentsNavigationBarItem,
  NavigationPane as ComponentsNavigationPane,
  NavigationPaneItem as ComponentsNavigationPaneItem,
  NavigationPaneSection as ComponentsNavigationPaneSection,
  NavigationRail as ComponentsNavigationRail,
  NavigationRailFab as ComponentsNavigationRailFab,
  NavigationRailItem as ComponentsNavigationRailItem,
  NavigationTree as ComponentsNavigationTree,
  NavigationTreeItem as ComponentsNavigationTreeItem,
  NavigationTreeSection as ComponentsNavigationTreeSection,
  NumberField as ComponentsNumberField,
  Popover as ComponentsPopover,
  PopoverContent as ComponentsPopoverContent,
  PopoverDescription as ComponentsPopoverDescription,
  PopoverTitle as ComponentsPopoverTitle,
  ProductIcon as ComponentsProductIcon,
  ProgressIndicator as ComponentsProgressIndicator,
  ProgressRing as ComponentsProgressRing,
  Radio as ComponentsRadio,
  RadioGroup as ComponentsRadioGroup,
  RangeCalendar as ComponentsRangeCalendar,
  ReorderableList as ComponentsReorderableList,
  SearchField as ComponentsSearchField,
  SearchView as ComponentsSearchView,
  SearchViewContent as ComponentsSearchViewContent,
  SegmentedControl as ComponentsSegmentedControl,
  SegmentedControlSegment as ComponentsSegmentedControlSegment,
  Select as ComponentsSelect,
  Sheet as ComponentsSheet,
  SheetBody as ComponentsSheetBody,
  SheetContent as ComponentsSheetContent,
  SheetFooter as ComponentsSheetFooter,
  SheetHandle as ComponentsSheetHandle,
  SheetHeader as ComponentsSheetHeader,
  SheetTitle as ComponentsSheetTitle,
  Skeleton as ComponentsSkeleton,
  SkeletonBar as ComponentsSkeletonBar,
  SkeletonCircle as ComponentsSkeletonCircle,
  SkeletonRow as ComponentsSkeletonRow,
  Slider as ComponentsSlider,
  Snackbar as ComponentsSnackbar,
  SplitButton as ComponentsSplitButton,
  SplitButtonAction as ComponentsSplitButtonAction,
  SplitButtonMenu as ComponentsSplitButtonMenu,
  SpotlightCard as ComponentsSpotlightCard,
  SpotlightCardAction as ComponentsSpotlightCardAction,
  Stack as ComponentsStack,
  StatusMark as ComponentsStatusMark,
  StepList as ComponentsStepList,
  StepListItem as ComponentsStepListItem,
  SupportingPane as ComponentsSupportingPane,
  Switch as ComponentsSwitch,
  Table as ComponentsTable,
  TableBody as ComponentsTableBody,
  TableCell as ComponentsTableCell,
  TableColumn as ComponentsTableColumn,
  TableFooter as ComponentsTableFooter,
  TableHeader as ComponentsTableHeader,
  TableLoadMore as ComponentsTableLoadMore,
  TableRow as ComponentsTableRow,
  Tabs as ComponentsTabs,
  TabsList as ComponentsTabsList,
  TabsPanel as ComponentsTabsPanel,
  TabsPanels as ComponentsTabsPanels,
  TabsTab as ComponentsTabsTab,
  Tag as ComponentsTag,
  Text as ComponentsText,
  TextArea as ComponentsTextArea,
  TextField as ComponentsTextField,
  TimeField as ComponentsTimeField,
  Timeline as ComponentsTimeline,
  TimelineItem as ComponentsTimelineItem,
  TimePicker as ComponentsTimePicker,
  TokenField as ComponentsTokenField,
  Toolbar as ComponentsToolbar,
  Tooltip as ComponentsTooltip,
  Tree as ComponentsTree,
  TreeItem as ComponentsTreeItem,
  TreeLoadMore as ComponentsTreeLoadMore,
  TreeSection as ComponentsTreeSection,
  useAppBarScroll as ComponentsUseAppBarScroll,
} from './components'
import * as reactAriaModule from './react-aria'

describe('package entry point', () => {
  // Deliberately exact rather than a `toContain`, so an internal helper
  // leaking into the published surface fails here instead of shipping.
  it('exposes exactly the documented public API', () => {
    expect(Object.keys(publicApi)).toEqual([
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
      'Collection',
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
      'DIRECTORY_DRAG_TYPE',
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
      'Focusable',
      'Form',
      'GlyphPicker',
      'GlyphPickerItem',
      'GridLayout',
      'Highlight',
      'I18nProvider',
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
      'ListLayout',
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
      'Pressable',
      'ProductIcon',
      'ProductThemeError',
      'ProgressIndicator',
      'ProgressRing',
      'Radio',
      'RadioGroup',
      'RangeCalendar',
      'ReorderableList',
      'RouterProvider',
      'SearchField',
      'SearchView',
      'SearchViewContent',
      'SegmentedControl',
      'SegmentedControlSegment',
      'Select',
      'SharedElement',
      'SharedElementTransition',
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
      'TableLayout',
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
      'ThemeScope',
      'TimeField',
      'TimePicker',
      'Timeline',
      'TimelineItem',
      'TokenField',
      'TokenFieldValue',
      'Toolbar',
      'Tooltip',
      'Tree',
      'TreeItem',
      'TreeLoadMore',
      'TreeSection',
      'Virtualizer',
      'VisuallyHidden',
      'WaterfallLayout',
      'collectionSizes',
      'colorScheme',
      'defineProductTheme',
      'getColorChannels',
      'isDirectoryDropItem',
      'isFileDropItem',
      'isTextDropItem',
      'loadMessages',
      'parseColor',
      'productRoles',
      'productThemeStyle',
      'themeScope',
      'useAppBarScroll',
      'useAsyncList',
      'useDrag',
      'useDragAndDrop',
      'useDrop',
      'useFilter',
      'useListData',
      'useLocale',
      'useTreeData',
    ])
  })

  // Every component the entry point forwards is the components barrel's own
  // object rather than a re-wrapped one. Written as static property reads, so
  // a name missing from either side fails to compile rather than comparing
  // two undefineds, and kept as one map rather than seventy near-identical
  // cases — which is how five of them came to be missing at once.
  const COMPONENT_FORWARDS = {
    AppBar: [publicApi.AppBar, ComponentsAppBar],
    Autocomplete: [publicApi.Autocomplete, ComponentsAutocomplete],
    Avatar: [publicApi.Avatar, ComponentsAvatar],
    Badge: [publicApi.Badge, ComponentsBadge],
    BarChart: [publicApi.BarChart, ComponentsBarChart],
    Breadcrumbs: [publicApi.Breadcrumbs, ComponentsBreadcrumbs],
    BreadcrumbsItem: [publicApi.BreadcrumbsItem, ComponentsBreadcrumbsItem],
    Button: [publicApi.Button, ComponentsButton],
    ButtonGroup: [publicApi.ButtonGroup, ComponentsButtonGroup],
    Calendar: [publicApi.Calendar, ComponentsCalendar],
    Card: [publicApi.Card, ComponentsCard],
    Carousel: [publicApi.Carousel, ComponentsCarousel],
    CarouselItem: [publicApi.CarouselItem, ComponentsCarouselItem],
    Checkbox: [publicApi.Checkbox, ComponentsCheckbox],
    CheckboxGroup: [publicApi.CheckboxGroup, ComponentsCheckboxGroup],
    Chip: [publicApi.Chip, ComponentsChip],
    ChipGroup: [publicApi.ChipGroup, ComponentsChipGroup],
    ChipGroupChip: [publicApi.ChipGroupChip, ComponentsChipGroupChip],
    Code: [publicApi.Code, ComponentsCode],
    ColorArea: [publicApi.ColorArea, ComponentsColorArea],
    ColorField: [publicApi.ColorField, ComponentsColorField],
    ColorPicker: [publicApi.ColorPicker, ComponentsColorPicker],
    ColorSlider: [publicApi.ColorSlider, ComponentsColorSlider],
    ColorSwatch: [publicApi.ColorSwatch, ComponentsColorSwatch],
    ColorSwatchPicker: [
      publicApi.ColorSwatchPicker,
      ComponentsColorSwatchPicker,
    ],
    ColorSwatchPickerItem: [
      publicApi.ColorSwatchPickerItem,
      ComponentsColorSwatchPickerItem,
    ],
    ColorWheel: [publicApi.ColorWheel, ComponentsColorWheel],
    ComboBox: [publicApi.ComboBox, ComponentsComboBox],
    Container: [publicApi.Container, ComponentsContainer],
    CopyField: [publicApi.CopyField, ComponentsCopyField],
    Currency: [publicApi.Currency, ComponentsCurrency],
    DateField: [publicApi.DateField, ComponentsDateField],
    DatePicker: [publicApi.DatePicker, ComponentsDatePicker],
    DateRangePicker: [publicApi.DateRangePicker, ComponentsDateRangePicker],
    Dialog: [publicApi.Dialog, ComponentsDialog],
    DialogBody: [publicApi.DialogBody, ComponentsDialogBody],
    DialogContent: [publicApi.DialogContent, ComponentsDialogContent],
    DialogFooter: [publicApi.DialogFooter, ComponentsDialogFooter],
    DialogHeader: [publicApi.DialogHeader, ComponentsDialogHeader],
    DialogTitle: [publicApi.DialogTitle, ComponentsDialogTitle],
    Disclosure: [publicApi.Disclosure, ComponentsDisclosure],
    DisclosureGroup: [publicApi.DisclosureGroup, ComponentsDisclosureGroup],
    DisclosureHeader: [publicApi.DisclosureHeader, ComponentsDisclosureHeader],
    DisclosurePanel: [publicApi.DisclosurePanel, ComponentsDisclosurePanel],
    Divider: [publicApi.Divider, ComponentsDivider],
    DropZone: [publicApi.DropZone, ComponentsDropZone],
    EmptyState: [publicApi.EmptyState, ComponentsEmptyState],
    Fab: [publicApi.Fab, ComponentsFab],
    FabMenu: [publicApi.FabMenu, ComponentsFabMenu],
    FabMenuItem: [publicApi.FabMenuItem, ComponentsFabMenuItem],
    Feed: [publicApi.Feed, ComponentsFeed],
    Figure: [publicApi.Figure, ComponentsFigure],
    FileTrigger: [publicApi.FileTrigger, ComponentsFileTrigger],
    Form: [publicApi.Form, ComponentsForm],
    GlyphPicker: [publicApi.GlyphPicker, ComponentsGlyphPicker],
    GlyphPickerItem: [publicApi.GlyphPickerItem, ComponentsGlyphPickerItem],
    Highlight: [publicApi.Highlight, ComponentsHighlight],
    IconButton: [publicApi.IconButton, ComponentsIconButton],
    InlineAlert: [publicApi.InlineAlert, ComponentsInlineAlert],
    Keycap: [publicApi.Keycap, ComponentsKeycap],
    KeyValueList: [publicApi.KeyValueList, ComponentsKeyValueList],
    Link: [publicApi.Link, ComponentsLink],
    List: [publicApi.List, ComponentsList],
    ListBox: [publicApi.ListBox, ComponentsListBox],
    ListBoxItem: [publicApi.ListBoxItem, ComponentsListBoxItem],
    ListBoxLoadMore: [publicApi.ListBoxLoadMore, ComponentsListBoxLoadMore],
    ListBoxSection: [publicApi.ListBoxSection, ComponentsListBoxSection],
    ListDetail: [publicApi.ListDetail, ComponentsListDetail],
    ListItem: [publicApi.ListItem, ComponentsListItem],
    ListLoadMore: [publicApi.ListLoadMore, ComponentsListLoadMore],
    ListRow: [publicApi.ListRow, ComponentsListRow],
    ListSection: [publicApi.ListSection, ComponentsListSection],
    LoadingIndicator: [publicApi.LoadingIndicator, ComponentsLoadingIndicator],
    Menu: [publicApi.Menu, ComponentsMenu],
    MenuContent: [publicApi.MenuContent, ComponentsMenuContent],
    MenuDivider: [publicApi.MenuDivider, ComponentsMenuDivider],
    MenuItem: [publicApi.MenuItem, ComponentsMenuItem],
    MenuLoadMore: [publicApi.MenuLoadMore, ComponentsMenuLoadMore],
    MenuSection: [publicApi.MenuSection, ComponentsMenuSection],
    MenuSubmenu: [publicApi.MenuSubmenu, ComponentsMenuSubmenu],
    Meter: [publicApi.Meter, ComponentsMeter],
    NavigationBar: [publicApi.NavigationBar, ComponentsNavigationBar],
    NavigationBarItem: [
      publicApi.NavigationBarItem,
      ComponentsNavigationBarItem,
    ],
    NavigationPane: [publicApi.NavigationPane, ComponentsNavigationPane],
    NavigationPaneItem: [
      publicApi.NavigationPaneItem,
      ComponentsNavigationPaneItem,
    ],
    NavigationPaneSection: [
      publicApi.NavigationPaneSection,
      ComponentsNavigationPaneSection,
    ],
    // oxlint-disable-next-line typescript/no-deprecated -- pinned in the surface for as long as it ships
    NavigationRail: [publicApi.NavigationRail, ComponentsNavigationRail],
    NavigationRailFab: [
      publicApi.NavigationRailFab,
      ComponentsNavigationRailFab,
    ],
    NavigationRailItem: [
      publicApi.NavigationRailItem,
      ComponentsNavigationRailItem,
    ],
    // oxlint-disable-next-line typescript/no-deprecated -- pinned in the surface for as long as it ships
    NavigationTree: [publicApi.NavigationTree, ComponentsNavigationTree],
    NavigationTreeItem: [
      publicApi.NavigationTreeItem,
      ComponentsNavigationTreeItem,
    ],
    NavigationTreeSection: [
      publicApi.NavigationTreeSection,
      ComponentsNavigationTreeSection,
    ],
    NumberField: [publicApi.NumberField, ComponentsNumberField],
    Popover: [publicApi.Popover, ComponentsPopover],
    PopoverContent: [publicApi.PopoverContent, ComponentsPopoverContent],
    PopoverDescription: [
      publicApi.PopoverDescription,
      ComponentsPopoverDescription,
    ],
    PopoverTitle: [publicApi.PopoverTitle, ComponentsPopoverTitle],
    ProductIcon: [publicApi.ProductIcon, ComponentsProductIcon],
    ProgressIndicator: [
      publicApi.ProgressIndicator,
      ComponentsProgressIndicator,
    ],
    ProgressRing: [publicApi.ProgressRing, ComponentsProgressRing],
    Radio: [publicApi.Radio, ComponentsRadio],
    RadioGroup: [publicApi.RadioGroup, ComponentsRadioGroup],
    RangeCalendar: [publicApi.RangeCalendar, ComponentsRangeCalendar],
    ReorderableList: [publicApi.ReorderableList, ComponentsReorderableList],
    SearchField: [publicApi.SearchField, ComponentsSearchField],
    SearchView: [publicApi.SearchView, ComponentsSearchView],
    SearchViewContent: [
      publicApi.SearchViewContent,
      ComponentsSearchViewContent,
    ],
    SegmentedControl: [publicApi.SegmentedControl, ComponentsSegmentedControl],
    SegmentedControlSegment: [
      publicApi.SegmentedControlSegment,
      ComponentsSegmentedControlSegment,
    ],
    Select: [publicApi.Select, ComponentsSelect],
    Sheet: [publicApi.Sheet, ComponentsSheet],
    SheetBody: [publicApi.SheetBody, ComponentsSheetBody],
    SheetContent: [publicApi.SheetContent, ComponentsSheetContent],
    SheetFooter: [publicApi.SheetFooter, ComponentsSheetFooter],
    SheetHandle: [publicApi.SheetHandle, ComponentsSheetHandle],
    SheetHeader: [publicApi.SheetHeader, ComponentsSheetHeader],
    SheetTitle: [publicApi.SheetTitle, ComponentsSheetTitle],
    Skeleton: [publicApi.Skeleton, ComponentsSkeleton],
    SkeletonBar: [publicApi.SkeletonBar, ComponentsSkeletonBar],
    SkeletonCircle: [publicApi.SkeletonCircle, ComponentsSkeletonCircle],
    SkeletonRow: [publicApi.SkeletonRow, ComponentsSkeletonRow],
    Slider: [publicApi.Slider, ComponentsSlider],
    Snackbar: [publicApi.Snackbar, ComponentsSnackbar],
    SplitButton: [publicApi.SplitButton, ComponentsSplitButton],
    SplitButtonAction: [
      publicApi.SplitButtonAction,
      ComponentsSplitButtonAction,
    ],
    SplitButtonMenu: [publicApi.SplitButtonMenu, ComponentsSplitButtonMenu],
    SpotlightCard: [publicApi.SpotlightCard, ComponentsSpotlightCard],
    SpotlightCardAction: [
      publicApi.SpotlightCardAction,
      ComponentsSpotlightCardAction,
    ],
    Stack: [publicApi.Stack, ComponentsStack],
    StatusMark: [publicApi.StatusMark, ComponentsStatusMark],
    StepList: [publicApi.StepList, ComponentsStepList],
    StepListItem: [publicApi.StepListItem, ComponentsStepListItem],
    SupportingPane: [publicApi.SupportingPane, ComponentsSupportingPane],
    Switch: [publicApi.Switch, ComponentsSwitch],
    Table: [publicApi.Table, ComponentsTable],
    TableBody: [publicApi.TableBody, ComponentsTableBody],
    TableCell: [publicApi.TableCell, ComponentsTableCell],
    TableColumn: [publicApi.TableColumn, ComponentsTableColumn],
    TableFooter: [publicApi.TableFooter, ComponentsTableFooter],
    TableHeader: [publicApi.TableHeader, ComponentsTableHeader],
    TableLoadMore: [publicApi.TableLoadMore, ComponentsTableLoadMore],
    TableRow: [publicApi.TableRow, ComponentsTableRow],
    Tabs: [publicApi.Tabs, ComponentsTabs],
    TabsList: [publicApi.TabsList, ComponentsTabsList],
    TabsPanel: [publicApi.TabsPanel, ComponentsTabsPanel],
    TabsPanels: [publicApi.TabsPanels, ComponentsTabsPanels],
    TabsTab: [publicApi.TabsTab, ComponentsTabsTab],
    Tag: [publicApi.Tag, ComponentsTag],
    Text: [publicApi.Text, ComponentsText],
    TextArea: [publicApi.TextArea, ComponentsTextArea],
    TextField: [publicApi.TextField, ComponentsTextField],
    TimeField: [publicApi.TimeField, ComponentsTimeField],
    Timeline: [publicApi.Timeline, ComponentsTimeline],
    TimelineItem: [publicApi.TimelineItem, ComponentsTimelineItem],
    TimePicker: [publicApi.TimePicker, ComponentsTimePicker],
    TokenField: [publicApi.TokenField, ComponentsTokenField],
    Toolbar: [publicApi.Toolbar, ComponentsToolbar],
    Tooltip: [publicApi.Tooltip, ComponentsTooltip],
    Tree: [publicApi.Tree, ComponentsTree],
    TreeItem: [publicApi.TreeItem, ComponentsTreeItem],
    TreeLoadMore: [publicApi.TreeLoadMore, ComponentsTreeLoadMore],
    TreeSection: [publicApi.TreeSection, ComponentsTreeSection],
    useAppBarScroll: [publicApi.useAppBarScroll, ComponentsUseAppBarScroll],
  }

  // The map has to cover the same surface the exact-name case pins, or it
  // drifts the way it already had. Reading the barrel at runtime is what
  // makes adding a component to it and not to this list fail.
  it('forwards every component the components barrel exports', () => {
    const mapped = new Set(Object.keys(COMPONENT_FORWARDS))
    const exported = Object.keys(componentsBarrel)

    expect(exported.filter((name) => !mapped.has(name))).toEqual([])
    expect(mapped.size).toBe(exported.length)
  })

  it.each(Object.entries(COMPONENT_FORWARDS))(
    'forwards %s as the same reference as the components barrel',
    (_name, [fromEntry, fromBarrel]) => {
      expect(fromEntry).toBe(fromBarrel)
    },
  )

  // Every utility is React Aria's own object, not a wrapper: a consumer's
  // `RouterProvider` from here has to be the one the components read, or the
  // router it sets never reaches them. Written as static property reads
  // rather than a name list, so a name missing from either side fails to
  // compile rather than comparing two undefineds.
  const REACT_ARIA_UTILITIES = {
    Collection: [publicApi.Collection, reactAria.Collection],
    DIRECTORY_DRAG_TYPE: [
      publicApi.DIRECTORY_DRAG_TYPE,
      reactAria.DIRECTORY_DRAG_TYPE,
    ],
    Focusable: [publicApi.Focusable, reactAria.Focusable],
    getColorChannels: [publicApi.getColorChannels, reactAria.getColorChannels],
    GridLayout: [publicApi.GridLayout, reactAria.GridLayout],
    isDirectoryDropItem: [
      publicApi.isDirectoryDropItem,
      reactAria.isDirectoryDropItem,
    ],
    isFileDropItem: [publicApi.isFileDropItem, reactAria.isFileDropItem],
    isTextDropItem: [publicApi.isTextDropItem, reactAria.isTextDropItem],
    ListLayout: [publicApi.ListLayout, reactAria.ListLayout],
    parseColor: [publicApi.parseColor, reactAria.parseColor],
    Pressable: [publicApi.Pressable, reactAria.Pressable],
    RouterProvider: [publicApi.RouterProvider, reactAria.RouterProvider],
    SharedElement: [publicApi.SharedElement, reactAria.SharedElement],
    SharedElementTransition: [
      publicApi.SharedElementTransition,
      reactAria.SharedElementTransition,
    ],
    TableLayout: [publicApi.TableLayout, reactAria.TableLayout],
    TokenFieldValue: [publicApi.TokenFieldValue, reactAria.TokenFieldValue],
    useAsyncList: [publicApi.useAsyncList, reactAria.useAsyncList],
    useDrag: [publicApi.useDrag, reactAria.useDrag],
    useDrop: [publicApi.useDrop, reactAria.useDrop],
    useFilter: [publicApi.useFilter, reactAria.useFilter],
    useListData: [publicApi.useListData, reactAria.useListData],
    useLocale: [publicApi.useLocale, reactAria.useLocale],
    useTreeData: [publicApi.useTreeData, reactAria.useTreeData],
    Virtualizer: [publicApi.Virtualizer, reactAria.Virtualizer],
    VisuallyHidden: [publicApi.VisuallyHidden, reactAria.VisuallyHidden],
    WaterfallLayout: [publicApi.WaterfallLayout, reactAria.WaterfallLayout],
  }

  // `useDragAndDrop` is deliberately not in that list. It is the one name the
  // package does not forward: its own version wraps React Aria's to default
  // the drop indicator and the drag preview to the styled ones, so asserting
  // reference equality would pin the opposite of what it is for.
  it('wraps useDragAndDrop rather than forwarding it', () => {
    expect(publicApi.useDragAndDrop).not.toBe(reactAria.useDragAndDrop)
    expect(typeof publicApi.useDragAndDrop).toBe('function')
  })

  // The same completeness check the forwards get, and the same reason: this
  // map lost three names as they were added to src/react-aria.ts, while the
  // exact-name case above kept passing because it pins the surface rather
  // than where each name comes from.
  //
  // useDragAndDrop is the single exemption, and the one the comment above
  // already names: the package wraps React Aria's to default the drop
  // indicator and the drag preview, so it is deliberately not the same
  // reference.
  // `I18nProvider` is the other: it renders React Aria's, which is what
  // carries its locale to the components, and adds the loading of the
  // library's words around it.
  it('wraps I18nProvider rather than forwarding it', () => {
    expect(publicApi.I18nProvider).not.toBe(reactAria.I18nProvider)
    expect(typeof publicApi.I18nProvider).toBe('function')
  })

  it('maps every utility it re-exports', () => {
    const mapped = new Set([
      ...Object.keys(REACT_ARIA_UTILITIES),
      'I18nProvider',
      'useDragAndDrop',
    ])
    const exported = Object.keys(reactAriaModule)

    // Named rather than compared as two lists, so the failure says which
    // utility went unmapped instead of eliding both to a count. The size
    // after it is what catches a name mapped but no longer re-exported.
    expect(exported.filter((name) => !mapped.has(name))).toEqual([])
    expect(mapped.size).toBe(exported.length)
  })

  it.each(Object.entries(REACT_ARIA_UTILITIES))(
    'forwards %s as the same reference as react-aria-components',
    (_name, [ours, theirs]) => {
      expect(ours).toBe(theirs)
    },
  )

  // A type export leaves nothing at runtime for the lists above to read, so
  // the types are compared where only the compiler reads them: a name dropped
  // from src/react-aria.ts, or one that stops being React Aria's own, fails
  // `npm run build` here.
  it('forwards each React Aria type as react-aria-components declares it', () => {
    expectTypeOf<publicApi.FocusableElement>().toEqualTypeOf<reactAria.FocusableElement>()
    expectTypeOf<publicApi.HoverEvent>().toEqualTypeOf<reactAria.HoverEvent>()
    expectTypeOf<publicApi.Key>().toEqualTypeOf<reactAria.Key>()
    expectTypeOf<publicApi.KeyboardEvent>().toEqualTypeOf<reactAria.KeyboardEvent>()
    expectTypeOf<publicApi.PressEvent>().toEqualTypeOf<reactAria.PressEvent>()
    expectTypeOf<publicApi.Selection>().toEqualTypeOf<reactAria.Selection>()
    expectTypeOf<publicApi.SortDescriptor>().toEqualTypeOf<reactAria.SortDescriptor>()
  })

  // kanso-ui-core is a devDependency no consumer installs, so the package
  // forwards what a product needs to build its theme: kanso-ui-core's own
  // functions and types, which the build writes into dist.
  it("forwards kanso-ui-core's product theme API as it is", () => {
    expect(publicApi.defineProductTheme).toBe(core.defineProductTheme)
    expect(publicApi.ProductThemeError).toBe(core.ProductThemeError)
    expect(publicApi.productRoles).toBe(core.productRoles)
    expectTypeOf<publicApi.ContrastFailure>().toEqualTypeOf<core.ContrastFailure>()
    expectTypeOf<publicApi.ProductColors>().toEqualTypeOf<core.ProductColors>()
    expectTypeOf<publicApi.ProductPalette>().toEqualTypeOf<core.ProductPalette>()
    expectTypeOf<publicApi.ProductRole>().toEqualTypeOf<core.ProductRole>()
    expectTypeOf<publicApi.ProductTheme>().toEqualTypeOf<core.ProductTheme>()
    expectTypeOf<publicApi.Scheme>().toEqualTypeOf<core.Scheme>()
    expectTypeOf<publicApi.ThemeScopeProps['scheme']>().toEqualTypeOf<
      core.Scheme | undefined
    >()
  })

  // The README says which handlers take which keyboard event, since nothing
  // outside the types shows it. A field's `onKeyDown` is React Aria's, with
  // `continuePropagation()`, while Button and Link put the DOM's handlers back
  // themselves and so hand theirs React's own.
  it("hands a field React Aria's KeyboardEvent, and a Button and a Link React's", () => {
    expectTypeOf<NonNullable<publicApi.TextFieldProps['onKeyDown']>>()
      .parameter(0)
      .toEqualTypeOf<publicApi.KeyboardEvent>()
    expectTypeOf<NonNullable<publicApi.CheckboxProps['onKeyDown']>>()
      .parameter(0)
      .toEqualTypeOf<publicApi.KeyboardEvent>()
    expectTypeOf<NonNullable<publicApi.ButtonProps['onKeyDown']>>()
      .parameter(0)
      .not.toHaveProperty('continuePropagation')
    expectTypeOf<NonNullable<publicApi.LinkProps['onKeyDown']>>()
      .parameter(0)
      .not.toHaveProperty('continuePropagation')
    expectTypeOf<NonNullable<publicApi.ButtonProps['onHoverStart']>>()
      .parameter(0)
      .toEqualTypeOf<publicApi.HoverEvent>()
  })
})

// The ./date subpath has its own copy of this in src/date.test.ts. The main
// entry had none, which left the condition every consumer resolves through
// the one part of the exports map nothing pinned.
describe('the main entry', () => {
  it('is published with the shape the exports map promises', () => {
    expect(packageJson.exports['.']).toEqual({
      default: './dist/index.js',
      types: './dist/index.d.ts',
    })
  })

  it('resolves under require() too, which is what `default` buys', () => {
    // Under `import` alone the same call fails with
    // ERR_PACKAGE_PATH_NOT_EXPORTED and every CommonJS consumer is dropped,
    // while the package still builds and publint still reports no problem.
    // The suite runs in a browser and cannot call `require`, so what is
    // pinned here is the condition that decides it; scripts/check-package.mjs
    // resolves it for real against the built package.
    const entry = packageJson.exports['.']

    expect(Object.keys(entry)).not.toContain('import')
    expect(Object.keys(entry)).not.toContain('require')
    expect(entry).toHaveProperty('default')
  })

  it('publishes the compiled stylesheet a consumer has to reach', () => {
    // src/index.ts imports it for its side effect, and this is the entry that
    // makes the specifier resolve in the published package.
    expect(packageJson.exports['./styles.css']).toEqual({
      default: './dist/styles.css',
      types: './dist/stylesheet.d.ts',
    })
  })

  // Each stylesheet subpath carries a declaration as well as the file, so a
  // consumer's `import '@kanso-labs/kanso-ui/styles.css'` type-checks under
  // TypeScript 6's `noUncheckedSideEffectImports` with no `*.css` declaration
  // of its own. scripts/check-package.mjs compiles such a consumer against
  // the built package.
  it('types the token stylesheet the same way', () => {
    expect(packageJson.exports['./tokens.css']).toEqual({
      default: './dist/tokens.css',
      types: './dist/stylesheet.d.ts',
    })
  })

  // The DTCG source as it stands in src/tokens, for a library that builds its
  // own tokens from it. A bare target, since a JSON file needs no declaration:
  // TypeScript reads its type off the file under `resolveJsonModule`.
  it('publishes the token source', () => {
    expect(packageJson.exports['./tokens.json']).toBe('./dist/tokens.json')
  })
})
