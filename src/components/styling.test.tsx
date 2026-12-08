import type { ReactElement, ReactNode, Ref } from 'react'

import { render } from '@testing-library/react'
import { cloneElement, createRef, isValidElement } from 'react'
import { describe, expect, it } from 'vitest'

import * as components from '.'
import {
  AppBar,
  Avatar,
  Badge,
  BarChart,
  Breadcrumbs,
  Button,
  ButtonGroup,
  Calendar,
  Card,
  Carousel,
  Checkbox,
  CheckboxGroup,
  Chip,
  ChipGroup,
  Code,
  ColorArea,
  ColorField,
  ColorPicker,
  ColorSlider,
  ColorSwatch,
  ColorSwatchPicker,
  ColorWheel,
  ComboBox,
  Container,
  CopyField,
  Currency,
  DateField,
  DatePicker,
  DateRangePicker,
  Dialog,
  Disclosure,
  DisclosureGroup,
  Divider,
  DropZone,
  EmptyState,
  Fab,
  FabMenu,
  Feed,
  Figure,
  Form,
  GlyphPicker,
  Highlight,
  IconButton,
  InlineAlert,
  Keycap,
  KeyValueList,
  Link,
  List,
  ListBox,
  ListDetail,
  ListItem,
  LoadingIndicator,
  Menu,
  Meter,
  NavigationBar,
  NavigationPane,
  NavigationRail,
  NavigationTree,
  NumberField,
  Popover,
  ProductIcon,
  ProgressIndicator,
  ProgressRing,
  Radio,
  RadioGroup,
  RangeCalendar,
  ReorderableList,
  SearchField,
  SearchView,
  SegmentedControl,
  Select,
  Sheet,
  Skeleton,
  Slider,
  Snackbar,
  SplitButton,
  SpotlightCard,
  Stack,
  StatusMark,
  StepList,
  SupportingPane,
  Switch,
  Table,
  Tabs,
  Tag,
  Text,
  TextArea,
  TextField,
  TimeField,
  Timeline,
  TimePicker,
  TokenField,
  Toolbar,
  Tooltip,
  Tree,
} from '.'

// Every element the library renders that a call site can reach, rendered with
// both of the props a call site positions a component with. Spreading
// `stylex.props()` over them used to drop both silently, which left no way to
// place a component in a layout from outside it — see src/styles/merge.ts.
//
// One list rather than a case per component file, because what is being pinned
// is a rule that has to hold across all of them at once: a new component that
// forgets to merge fails here rather than shipping the same bug again.
const PROBE = { className: 'probe', style: { zIndex: 42 } }

const PROBE_ROWS = [{ id: 'a', label: 'Label' }]

// A timeline's now and a row before it, fixed so the render is the same on
// every run.
const NOON = new Date(2026, 0, 5, 12)
const NINE = new Date(2026, 0, 5, 9)

// Snackbar renders nothing while its queue is empty, so this one is filled
// before the case list is built. The queue lives outside React, so the
// message is there on the first render rather than after an effect.
const SNACKBARS = new Snackbar.Queue()
SNACKBARS.add('First item')

// Autocomplete has no case: it renders no element of its own, so there is
// nothing for a className or a style to land on. Sheet, Menu, Dialog, Popover
// and SearchView are absent for the same reason — each is a trigger whose
// parts are listed instead.
//
// FileTrigger is absent for the first reason too: it renders a hidden file
// input and takes no `className` or `style` at all — whatever it wraps is
// what a call site styles.
//
// Table.Body and Menu.Section are absent for a different one: each renders an
// element, a `<tbody>` and a `<section>`, but every rule either needs is drawn
// by the rows and the header inside it, so it contributes no compiled class
// and the second assertion below would have nothing to find. A className
// passed to either still reaches the element, through React Aria rather than
// through a merge, and each is handed a ref further down.
//
// Portalled parts land outside the render container, so every case is found
// from the document. `cleanup` in vitest.setup.ts unmounts between tests, so
// only the current tree is ever in it.
const CASES: ReadonlyArray<{ element: ReactElement; name: string }> = [
  { element: <AppBar {...PROBE} headline="Headline" />, name: 'AppBar' },
  { element: <Avatar {...PROBE} name="Ada Lovelace" />, name: 'Avatar' },
  { element: <Badge {...PROBE}>Label</Badge>, name: 'Badge' },
  {
    element: (
      <BarChart
        {...PROBE}
        items={[{ label: 'First item', value: 1 }]}
        label="Label"
      />
    ),
    name: 'BarChart',
  },
  {
    element: (
      <Breadcrumbs {...PROBE} aria-label="Label">
        <Breadcrumbs.Item href="#first">First item</Breadcrumbs.Item>
        <Breadcrumbs.Item>Second item</Breadcrumbs.Item>
      </Breadcrumbs>
    ),
    name: 'Breadcrumbs',
  },
  {
    element: (
      <Breadcrumbs aria-label="Label">
        <Breadcrumbs.Item {...PROBE} href="#first">
          First item
        </Breadcrumbs.Item>
        <Breadcrumbs.Item>Second item</Breadcrumbs.Item>
      </Breadcrumbs>
    ),
    name: 'Breadcrumbs.Item',
  },
  { element: <Button {...PROBE}>Label</Button>, name: 'Button' },
  // The class, the style and the ref land on the group's own element.
  {
    element: (
      <ButtonGroup {...PROBE} aria-label="Label">
        <Button>Label</Button>
      </ButtonGroup>
    ),
    name: 'ButtonGroup',
  },
  { element: <Calendar {...PROBE} aria-label="Label" />, name: 'Calendar' },
  { element: <Card {...PROBE}>First item</Card>, name: 'Card' },
  {
    element: (
      <Card {...PROBE} interactive>
        First item
      </Card>
    ),
    name: 'Card (interactive)',
  },
  {
    element: (
      <Carousel {...PROBE} label="Label">
        <Carousel.Item>First item</Carousel.Item>
      </Carousel>
    ),
    name: 'Carousel',
  },
  {
    element: (
      <Carousel label="Label">
        <Carousel.Item {...PROBE}>First item</Carousel.Item>
      </Carousel>
    ),
    name: 'Carousel.Item',
  },
  { element: <Checkbox {...PROBE}>Label</Checkbox>, name: 'Checkbox' },
  {
    element: <CheckboxGroup {...PROBE} label="Label" />,
    name: 'CheckboxGroup',
  },
  { element: <Chip {...PROBE}>Label</Chip>, name: 'Chip' },
  {
    element: (
      <Chip {...PROBE} variant="assist">
        Label
      </Chip>
    ),
    name: 'Chip (assist)',
  },
  {
    element: (
      <ChipGroup {...PROBE} label="Label">
        <ChipGroup.Chip id="first">First item</ChipGroup.Chip>
      </ChipGroup>
    ),
    name: 'ChipGroup',
  },
  {
    element: (
      <ChipGroup label="Label">
        <ChipGroup.Chip {...PROBE} id="first">
          First item
        </ChipGroup.Chip>
      </ChipGroup>
    ),
    name: 'ChipGroup.Chip',
  },
  { element: <Code {...PROBE}>Label</Code>, name: 'Code' },
  {
    element: (
      <Code {...PROBE} block>
        Label
      </Code>
    ),
    name: 'Code (block)',
  },
  {
    element: (
      <ColorArea
        {...PROBE}
        defaultValue="hsl(200, 100%, 50%)"
        xChannel="saturation"
        yChannel="lightness"
      />
    ),
    name: 'ColorArea',
  },
  {
    element: <ColorField {...PROBE} defaultValue="#6750A4" label="Label" />,
    name: 'ColorField',
  },
  {
    element: <ColorPicker {...PROBE} defaultValue="#6750A4" label="Label" />,
    name: 'ColorPicker',
  },
  {
    element: (
      <ColorSlider
        {...PROBE}
        channel="hue"
        defaultValue="hsl(200, 100%, 50%)"
      />
    ),
    name: 'ColorSlider',
  },
  {
    element: <ColorSwatch {...PROBE} color="#6750A4" />,
    name: 'ColorSwatch',
  },
  {
    element: (
      <ColorSwatchPicker {...PROBE} defaultValue="#6750A4">
        <ColorSwatchPicker.Item color="#6750A4" />
      </ColorSwatchPicker>
    ),
    name: 'ColorSwatchPicker',
  },
  {
    element: (
      <ColorSwatchPicker defaultValue="#6750A4">
        <ColorSwatchPicker.Item {...PROBE} color="#6750A4" />
      </ColorSwatchPicker>
    ),
    name: 'ColorSwatchPicker.Item',
  },
  {
    element: <ColorWheel {...PROBE} defaultValue="hsl(200, 100%, 50%)" />,
    name: 'ColorWheel',
  },
  {
    element: (
      <ComboBox
        {...PROBE}
        label="Label"
        options={<ListBox.Item id="first">First item</ListBox.Item>}
      />
    ),
    name: 'ComboBox',
  },
  { element: <Container {...PROBE}>First item</Container>, name: 'Container' },
  { element: <CopyField {...PROBE} value="Label" />, name: 'CopyField' },
  { element: <Currency {...PROBE} value={1} />, name: 'Currency' },
  { element: <DateField {...PROBE} label="Label" />, name: 'DateField' },
  { element: <DatePicker {...PROBE} label="Label" />, name: 'DatePicker' },
  {
    element: <DateRangePicker {...PROBE} label="Label" />,
    name: 'DateRangePicker',
  },
  {
    element: (
      <Dialog defaultOpen>
        <Button>Open</Button>
        <Dialog.Content>
          <Dialog.Body {...PROBE}>First item</Dialog.Body>
        </Dialog.Content>
      </Dialog>
    ),
    name: 'Dialog.Body',
  },
  {
    element: (
      <Dialog defaultOpen>
        <Button>Open</Button>
        <Dialog.Content>
          <Dialog.Footer {...PROBE}>First item</Dialog.Footer>
        </Dialog.Content>
      </Dialog>
    ),
    name: 'Dialog.Footer',
  },
  {
    element: (
      <Dialog defaultOpen>
        <Button>Open</Button>
        <Dialog.Content>
          <Dialog.Header {...PROBE}>First item</Dialog.Header>
        </Dialog.Content>
      </Dialog>
    ),
    name: 'Dialog.Header',
  },
  {
    element: (
      <Dialog defaultOpen>
        <Button>Open</Button>
        <Dialog.Content>
          <Dialog.Title {...PROBE}>Headline</Dialog.Title>
        </Dialog.Content>
      </Dialog>
    ),
    name: 'Dialog.Title',
  },
  {
    element: (
      <Disclosure {...PROBE}>
        <Disclosure.Header>Headline</Disclosure.Header>
        <Disclosure.Panel>Supporting line</Disclosure.Panel>
      </Disclosure>
    ),
    name: 'Disclosure',
  },
  {
    element: (
      <Disclosure defaultExpanded>
        <Disclosure.Header>Headline</Disclosure.Header>
        <Disclosure.Panel {...PROBE}>Supporting line</Disclosure.Panel>
      </Disclosure>
    ),
    name: 'Disclosure.Panel',
  },
  {
    element: (
      <DisclosureGroup {...PROBE}>
        <Disclosure id="first">
          <Disclosure.Header>Headline</Disclosure.Header>
          <Disclosure.Panel>Supporting line</Disclosure.Panel>
        </Disclosure>
      </DisclosureGroup>
    ),
    name: 'DisclosureGroup',
  },
  {
    element: <DropZone {...PROBE} label="Drop here" />,
    name: 'DropZone',
  },
  {
    element: <EmptyState {...PROBE} title="Headline" />,
    name: 'EmptyState',
  },
  { element: <Fab {...PROBE}>Label</Fab>, name: 'Fab' },
  // The class, the style and the ref all land on the FAB, which is what a
  // layout positions.
  {
    element: (
      <FabMenu {...PROBE} aria-label="Label" icon={null}>
        <FabMenu.Item id="first">First item</FabMenu.Item>
      </FabMenu>
    ),
    name: 'FabMenu',
  },
  {
    element: (
      <Feed {...PROBE}>
        <Card>First item</Card>
      </Feed>
    ),
    name: 'Feed',
  },
  { element: <Figure {...PROBE} value={1} />, name: 'Figure' },
  { element: <Form {...PROBE}>Label</Form>, name: 'Form' },
  {
    element: (
      <GlyphPicker {...PROBE} aria-label="Label">
        <GlyphPicker.Item label="Label" value="first">
          A
        </GlyphPicker.Item>
      </GlyphPicker>
    ),
    name: 'GlyphPicker',
  },
  {
    element: (
      <GlyphPicker aria-label="Label">
        <GlyphPicker.Item {...PROBE} label="Label" value="first">
          A
        </GlyphPicker.Item>
      </GlyphPicker>
    ),
    name: 'GlyphPicker.Item',
  },
  {
    element: (
      <Highlight {...PROBE} query="lab">
        Label
      </Highlight>
    ),
    name: 'Highlight',
  },
  {
    element: (
      <IconButton {...PROBE} aria-label="Label">
        {null}
      </IconButton>
    ),
    name: 'IconButton',
  },
  {
    element: (
      <IconButton {...PROBE} aria-label="Label" defaultSelected>
        {null}
      </IconButton>
    ),
    name: 'IconButton (toggle)',
  },
  { element: <InlineAlert {...PROBE}>Label</InlineAlert>, name: 'InlineAlert' },
  {
    element: (
      <KeyValueList {...PROBE} items={[{ label: 'Label', value: 'Value' }]} />
    ),
    name: 'KeyValueList',
  },
  { element: <Keycap {...PROBE}>Esc</Keycap>, name: 'Keycap' },
  { element: <Link {...PROBE}>Label</Link>, name: 'Link' },
  {
    element: (
      <List {...PROBE} aria-label="Label">
        <List.Item id="first">First item</List.Item>
      </List>
    ),
    name: 'List',
  },
  {
    element: (
      <List aria-label="Label">
        <List.Item {...PROBE} id="first">
          First item
        </List.Item>
      </List>
    ),
    name: 'List.Item',
  },
  {
    element: (
      <List aria-label="Label">
        <List.Item id="first">First item</List.Item>
        <List.LoadMore {...PROBE} isLoading />
      </List>
    ),
    name: 'List.LoadMore',
  },
  {
    element: (
      <List aria-label="Label">
        <List.Section {...PROBE} header="First group">
          <List.Item id="first">First item</List.Item>
        </List.Section>
      </List>
    ),
    name: 'List.Section',
  },
  {
    element: (
      <ListBox {...PROBE} aria-label="Label">
        <ListBox.Item id="first">First item</ListBox.Item>
      </ListBox>
    ),
    name: 'ListBox',
  },
  {
    element: (
      <ListBox aria-label="Label">
        <ListBox.Item {...PROBE} id="first">
          First item
        </ListBox.Item>
      </ListBox>
    ),
    name: 'ListBox.Item',
  },
  {
    element: (
      <ListBox aria-label="Label">
        <ListBox.Item id="first">First item</ListBox.Item>
        <ListBox.LoadMore {...PROBE} isLoading />
      </ListBox>
    ),
    name: 'ListBox.LoadMore',
  },
  {
    element: (
      <ListBox aria-label="Label">
        <ListBox.Section {...PROBE} header="First group">
          <ListBox.Item id="first">First item</ListBox.Item>
        </ListBox.Section>
      </ListBox>
    ),
    name: 'ListBox.Section',
  },
  {
    element: <ListDetail {...PROBE} detail="Second item" list="First item" />,
    name: 'ListDetail',
  },
  { element: <ListItem {...PROBE}>Headline</ListItem>, name: 'ListItem' },
  {
    element: (
      <ListItem {...PROBE} interactive>
        Headline
      </ListItem>
    ),
    name: 'ListItem (interactive)',
  },
  {
    element: <LoadingIndicator {...PROBE} aria-label="Label" />,
    name: 'LoadingIndicator',
  },
  {
    element: (
      <Menu defaultOpen>
        <Button>Open</Button>
        <Menu.Content {...PROBE}>
          <Menu.Item id="first">First item</Menu.Item>
        </Menu.Content>
      </Menu>
    ),
    name: 'Menu.Content',
  },
  {
    element: (
      <Menu defaultOpen>
        <Button>Open</Button>
        <Menu.Content>
          <Menu.Item {...PROBE} id="first">
            First item
          </Menu.Item>
        </Menu.Content>
      </Menu>
    ),
    name: 'Menu.Item',
  },
  {
    element: (
      <Menu defaultOpen>
        <Button>Open</Button>
        <Menu.Content>
          <Menu.Item id="first">First item</Menu.Item>
          <Menu.LoadMore {...PROBE} isLoading />
        </Menu.Content>
      </Menu>
    ),
    name: 'Menu.LoadMore',
  },
  {
    element: (
      <Menu defaultOpen>
        <Button>Open</Button>
        <Menu.Content>
          <Menu.Item id="first">First item</Menu.Item>
          <Menu.Divider {...PROBE} />
        </Menu.Content>
      </Menu>
    ),
    name: 'Menu.Divider',
  },
  { element: <Meter {...PROBE} label="Label" value={40} />, name: 'Meter' },
  {
    element: <NavigationBar {...PROBE}>Label</NavigationBar>,
    name: 'NavigationBar',
  },
  {
    element: <NavigationPane {...PROBE}>Label</NavigationPane>,
    name: 'NavigationPane',
  },
  {
    element: (
      <NavigationPane aria-label="Label">
        <NavigationPane.Item {...PROBE} href="#first" icon={null}>
          First item
        </NavigationPane.Item>
      </NavigationPane>
    ),
    name: 'NavigationPane.Item',
  },
  {
    element: (
      <NavigationPane aria-label="Label">
        <NavigationPane.Section {...PROBE} title="Headline">
          <NavigationPane.Item href="#first" icon={null}>
            First item
          </NavigationPane.Item>
        </NavigationPane.Section>
      </NavigationPane>
    ),
    name: 'NavigationPane.Section',
  },
  /* oxlint-disable typescript/no-deprecated -- deprecated, and checked here for as long as it ships */
  {
    element: <NavigationRail {...PROBE}>Label</NavigationRail>,
    name: 'NavigationRail',
  },
  // Drawn alone rather than in a rail's `fab` slot, since the ref case below
  // reaches a probe through children and not through other props.
  {
    element: <NavigationRail.Fab {...PROBE} label="Label" />,
    name: 'NavigationRail.Fab',
  },
  {
    element: (
      <NavigationTree {...PROBE} aria-label="Label">
        <NavigationTree.Item href="#first" id="first" label="First item" />
      </NavigationTree>
    ),
    name: 'NavigationTree',
  },
  {
    element: (
      <NavigationTree aria-label="Label">
        <NavigationTree.Item
          {...PROBE}
          href="#first"
          id="first"
          label="First item"
        />
      </NavigationTree>
    ),
    name: 'NavigationTree.Item',
  },
  {
    element: (
      <NavigationTree aria-label="Label">
        <NavigationTree.Section {...PROBE} header="Headline" id="section">
          <NavigationTree.Item href="#first" id="first" label="First item" />
        </NavigationTree.Section>
      </NavigationTree>
    ),
    name: 'NavigationTree.Section',
  },
  /* oxlint-enable typescript/no-deprecated */
  { element: <NumberField {...PROBE} label="Label" />, name: 'NumberField' },
  {
    element: (
      <Popover defaultOpen>
        <Button>Open</Button>
        <Popover.Content {...PROBE}>First item</Popover.Content>
      </Popover>
    ),
    name: 'Popover.Content',
  },
  {
    element: (
      <Popover defaultOpen>
        <Button>Open</Button>
        <Popover.Content>
          <Popover.Description {...PROBE}>Supporting line</Popover.Description>
        </Popover.Content>
      </Popover>
    ),
    name: 'Popover.Description',
  },
  {
    element: (
      <Popover defaultOpen>
        <Button>Open</Button>
        <Popover.Content>
          <Popover.Title {...PROBE}>Headline</Popover.Title>
        </Popover.Content>
      </Popover>
    ),
    name: 'Popover.Title',
  },
  { element: <ProductIcon {...PROBE} name="Label" />, name: 'ProductIcon' },
  {
    element: <ProgressIndicator {...PROBE} label="Label" value={40} />,
    name: 'ProgressIndicator',
  },
  {
    element: <ProgressRing {...PROBE} label="Label" valueLabel="01" />,
    name: 'ProgressRing',
  },
  {
    element: (
      <RadioGroup label="Label">
        <Radio {...PROBE} value="first">
          Label
        </Radio>
      </RadioGroup>
    ),
    name: 'Radio',
  },
  { element: <RadioGroup {...PROBE} label="Label" />, name: 'RadioGroup' },
  {
    element: <RangeCalendar {...PROBE} aria-label="Label" />,
    name: 'RangeCalendar',
  },
  {
    element: (
      <ReorderableList
        {...PROBE}
        aria-label="Label"
        items={PROBE_ROWS}
        onMove={() => undefined}
      />
    ),
    name: 'ReorderableList',
  },
  { element: <SearchField {...PROBE} label="Label" />, name: 'SearchField' },
  {
    element: (
      <SearchView defaultOpen>
        <Button>Open</Button>
        <SearchView.Content {...PROBE} label="Label">
          First item
        </SearchView.Content>
      </SearchView>
    ),
    name: 'SearchView.Content',
  },
  {
    element: (
      <SegmentedControl {...PROBE} aria-label="Label">
        <SegmentedControl.Segment id="first">
          First item
        </SegmentedControl.Segment>
      </SegmentedControl>
    ),
    name: 'SegmentedControl',
  },
  {
    element: (
      <SegmentedControl aria-label="Label">
        <SegmentedControl.Segment {...PROBE} id="first">
          First item
        </SegmentedControl.Segment>
      </SegmentedControl>
    ),
    name: 'SegmentedControl.Segment',
  },
  {
    element: (
      <Select
        {...PROBE}
        label="Label"
        options={<ListBox.Item id="first">First item</ListBox.Item>}
      />
    ),
    name: 'Select',
  },
  { element: <Divider {...PROBE} />, name: 'Divider' },
  {
    element: (
      <Sheet defaultOpen>
        <Button>Open</Button>
        <Sheet.Content>
          <Sheet.Body {...PROBE}>First item</Sheet.Body>
        </Sheet.Content>
      </Sheet>
    ),
    name: 'Sheet.Body',
  },
  {
    element: (
      <Sheet defaultOpen>
        <Button>Open</Button>
        <Sheet.Content {...PROBE}>First item</Sheet.Content>
      </Sheet>
    ),
    name: 'Sheet.Content',
  },
  {
    element: (
      <Sheet defaultOpen>
        <Button>Open</Button>
        <Sheet.Content>
          <Sheet.Footer {...PROBE}>First item</Sheet.Footer>
        </Sheet.Content>
      </Sheet>
    ),
    name: 'Sheet.Footer',
  },
  {
    element: (
      <Sheet defaultOpen>
        <Button>Open</Button>
        <Sheet.Content>
          <Sheet.Handle {...PROBE} />
        </Sheet.Content>
      </Sheet>
    ),
    name: 'Sheet.Handle',
  },
  {
    element: (
      <Sheet defaultOpen>
        <Button>Open</Button>
        <Sheet.Content>
          <Sheet.Header {...PROBE}>First item</Sheet.Header>
        </Sheet.Content>
      </Sheet>
    ),
    name: 'Sheet.Header',
  },
  {
    element: (
      <Sheet defaultOpen>
        <Button>Open</Button>
        <Sheet.Content>
          <Sheet.Title {...PROBE}>Headline</Sheet.Title>
        </Sheet.Content>
      </Sheet>
    ),
    name: 'Sheet.Title',
  },
  { element: <Skeleton {...PROBE}>Label</Skeleton>, name: 'Skeleton' },
  {
    element: (
      <Skeleton>
        <Skeleton.Bar {...PROBE} width="50%" />
      </Skeleton>
    ),
    name: 'Skeleton.Bar',
  },
  {
    element: (
      <Skeleton>
        <Skeleton.Circle {...PROBE} />
      </Skeleton>
    ),
    name: 'Skeleton.Circle',
  },
  {
    element: (
      <Skeleton>
        <Skeleton.Row {...PROBE} />
      </Skeleton>
    ),
    name: 'Skeleton.Row',
  },
  {
    element: <Slider {...PROBE} defaultValue={40} label="Label" />,
    name: 'Slider',
  },
  { element: <Snackbar {...PROBE} queue={SNACKBARS} />, name: 'Snackbar' },
  // The class, the style and the ref land on the group around the halves.
  {
    element: (
      <SplitButton {...PROBE}>
        <SplitButton.Action>Label</SplitButton.Action>
      </SplitButton>
    ),
    name: 'SplitButton',
  },
  {
    element: <SpotlightCard {...PROBE} title="Headline" />,
    name: 'SpotlightCard',
  },
  {
    element: (
      <SpotlightCard title="Headline">
        <SpotlightCard.Action {...PROBE}>Label</SpotlightCard.Action>
      </SpotlightCard>
    ),
    name: 'SpotlightCard.Action',
  },
  { element: <Stack {...PROBE}>First item</Stack>, name: 'Stack' },
  { element: <StatusMark {...PROBE}>Label</StatusMark>, name: 'StatusMark' },
  {
    element: (
      <StepList {...PROBE}>
        <StepList.Item title="First step">Supporting line</StepList.Item>
      </StepList>
    ),
    name: 'StepList',
  },
  {
    element: (
      <StepList>
        <StepList.Item {...PROBE} title="First step">
          Supporting line
        </StepList.Item>
      </StepList>
    ),
    name: 'StepList.Item',
  },
  {
    element: (
      <SupportingPane {...PROBE} main="First item" supporting="Second item" />
    ),
    name: 'SupportingPane',
  },
  { element: <Switch {...PROBE}>Label</Switch>, name: 'Switch' },
  {
    element: (
      <Table {...PROBE} aria-label="Label">
        <Table.Header>
          <Table.Column id="col" isRowHeader>
            Label
          </Table.Column>
        </Table.Header>
        <Table.Body>
          <Table.Row id="first">
            <Table.Cell>First item</Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>
    ),
    name: 'Table',
  },
  // With a caption, the class, the style and the ref land on the element
  // holding the caption and the table, which a layout places as one.
  {
    element: (
      <Table {...PROBE} caption="Headline">
        <Table.Header>
          <Table.Column id="col" isRowHeader>
            Label
          </Table.Column>
        </Table.Header>
        <Table.Body>
          <Table.Row id="first">
            <Table.Cell>First item</Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>
    ),
    name: 'Table (captioned)',
  },
  {
    element: (
      <Table aria-label="Label">
        <Table.Header {...PROBE}>
          <Table.Column id="col" isRowHeader>
            Label
          </Table.Column>
        </Table.Header>
        <Table.Body>
          <Table.Row id="first">
            <Table.Cell>First item</Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>
    ),
    name: 'Table.Header',
  },
  {
    element: (
      <Table aria-label="Label">
        <Table.Header>
          <Table.Column {...PROBE} id="col" isRowHeader>
            Label
          </Table.Column>
        </Table.Header>
        <Table.Body>
          <Table.Row id="first">
            <Table.Cell>First item</Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>
    ),
    name: 'Table.Column',
  },
  {
    element: (
      <Table aria-label="Label">
        <Table.Header>
          <Table.Column id="col" isRowHeader>
            Label
          </Table.Column>
        </Table.Header>
        <Table.Body>
          <Table.Row {...PROBE} id="first">
            <Table.Cell>First item</Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>
    ),
    name: 'Table.Row',
  },
  {
    element: (
      <Table aria-label="Label">
        <Table.Header>
          <Table.Column id="col" isRowHeader>
            Label
          </Table.Column>
        </Table.Header>
        <Table.Body>
          <Table.Row id="first">
            <Table.Cell {...PROBE}>First item</Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>
    ),
    name: 'Table.Cell',
  },
  {
    element: (
      <Table aria-label="Label">
        <Table.Header>
          <Table.Column id="col" isRowHeader>
            Label
          </Table.Column>
        </Table.Header>
        <Table.Body>
          <Table.Row id="first">
            <Table.Cell>First item</Table.Cell>
          </Table.Row>
        </Table.Body>
        <Table.Footer {...PROBE}>
          <Table.Row id="total">
            <Table.Cell>Second item</Table.Cell>
          </Table.Row>
        </Table.Footer>
      </Table>
    ),
    name: 'Table.Footer',
  },
  {
    element: (
      <Table aria-label="Label">
        <Table.Header>
          <Table.Column id="col" isRowHeader>
            Label
          </Table.Column>
        </Table.Header>
        <Table.Body>
          <Table.Row id="first">
            <Table.Cell>First item</Table.Cell>
          </Table.Row>
          <Table.LoadMore {...PROBE} isLoading />
        </Table.Body>
      </Table>
    ),
    name: 'Table.LoadMore',
  },
  {
    element: (
      <Tabs defaultSelectedKey="first">
        <Tabs.List {...PROBE}>
          <Tabs.Tab id="first">Label</Tabs.Tab>
        </Tabs.List>
      </Tabs>
    ),
    name: 'Tabs.List',
  },
  {
    element: (
      <Tabs defaultSelectedKey="first">
        <Tabs.List>
          <Tabs.Tab id="first">Label</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel {...PROBE} id="first">
          First item
        </Tabs.Panel>
      </Tabs>
    ),
    name: 'Tabs.Panel',
  },
  {
    element: (
      <Tabs defaultSelectedKey="first">
        <Tabs.List>
          <Tabs.Tab id="first">Label</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panels {...PROBE}>
          <Tabs.Panel id="first">First item</Tabs.Panel>
        </Tabs.Panels>
      </Tabs>
    ),
    name: 'Tabs.Panels',
  },
  {
    element: (
      <Tabs defaultSelectedKey="first">
        <Tabs.List>
          <Tabs.Tab {...PROBE} id="first">
            Label
          </Tabs.Tab>
        </Tabs.List>
      </Tabs>
    ),
    name: 'Tabs.Tab',
  },
  { element: <Tag {...PROBE}>Label</Tag>, name: 'Tag' },
  { element: <Text {...PROBE}>Headline</Text>, name: 'Text' },
  { element: <TextArea {...PROBE} label="Label" />, name: 'TextArea' },
  { element: <TextField {...PROBE} label="Label" />, name: 'TextField' },
  { element: <TimeField {...PROBE} label="Label" />, name: 'TimeField' },
  { element: <TimePicker {...PROBE} label="Label" />, name: 'TimePicker' },
  {
    element: (
      <Timeline {...PROBE} now={NOON}>
        <Timeline.Item time={NINE}>First item</Timeline.Item>
      </Timeline>
    ),
    name: 'Timeline',
  },
  {
    element: (
      <Timeline now={NOON}>
        <Timeline.Item {...PROBE} time={NINE}>
          First item
        </Timeline.Item>
      </Timeline>
    ),
    name: 'Timeline.Item',
  },
  {
    element: <TokenField {...PROBE} label="Label" />,
    name: 'TokenField',
  },
  {
    element: (
      <Toolbar {...PROBE} aria-label="Label">
        <Button>Label</Button>
      </Toolbar>
    ),
    name: 'Toolbar',
  },
  {
    element: (
      <Tooltip {...PROBE} defaultOpen label="Supporting text">
        <Button>Trigger</Button>
      </Tooltip>
    ),
    name: 'Tooltip',
  },
  {
    element: (
      <Tree {...PROBE} aria-label="Label">
        <Tree.Item headline="First item" id="first" />
      </Tree>
    ),
    name: 'Tree',
  },
  {
    element: (
      <Tree aria-label="Label">
        <Tree.Item {...PROBE} headline="First item" id="first" />
      </Tree>
    ),
    name: 'Tree.Item',
  },
  {
    element: (
      <Tree aria-label="Label">
        <Tree.Section {...PROBE} header="Headline" id="section">
          <Tree.Item headline="First item" id="first" />
        </Tree.Section>
      </Tree>
    ),
    name: 'Tree.Section',
  },
  {
    element: (
      <Tree aria-label="Label">
        <Tree.Item headline="First item" id="first" />
        <Tree.LoadMore {...PROBE} isLoading />
      </Tree>
    ),
    name: 'Tree.LoadMore',
  },
]

/** The probed element, or a failure naming what went missing. */
function probed() {
  const element = document.querySelector('.probe')
  if (!(element instanceof HTMLElement)) {
    throw new Error('expected the className to reach an element')
  }
  return element
}

describe.each(CASES)('$name', ({ element }) => {
  it('keeps the className and style it was passed', () => {
    render(element)

    // The call site's `style` is inline, so it reads straight off the
    // attribute rather than through the cascade.
    expect(probed().style.zIndex).toBe('42')
  })

  it('still carries its own compiled classes', () => {
    render(element)

    // A merge that kept only the call site's className would satisfy the test
    // above and leave the component unstyled, which is the failure this one
    // rules out. The generated names are hashes, so what is checked is that
    // there is something beside the probe rather than which classes they are —
    // each component's own spec pins the roles it reaches for.
    const classes = [...probed().classList].filter((name) => name !== 'probe')

    expect(classes.length).toBeGreaterThan(0)
  })
})

// A ref is the third thing a call site reaches a component's element by — to
// move focus to it, to measure it, or to anchor something to it — and React 19
// passes it as a prop like the other two. So it lands on the same element the
// className does: for every component, for every part, and for the content
// part of an overlay whose root renders no element of its own.
//
// Each case is handed its ref where the probe is written, which is the root
// for a component and somewhere inside its parent for a radio or a part —
// the element carrying the probe's className is the one given the ref.
function withRef(node: ReactNode, ref: Ref<Element>): ReactNode {
  if (Array.isArray(node)) {
    return node.map((child: ReactNode): ReactNode => withRef(child, ref))
  }
  if (!isValidElement<{ children?: ReactNode; className?: unknown }>(node)) {
    return node
  }
  if (node.props.className === PROBE.className) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- every probed element is a component or part refs.test.ts pins as taking a ref, and the list holds them as plain elements
    return cloneElement(node as ReactElement<{ ref?: Ref<Element> }>, { ref })
  }
  // Handed back as arguments rather than as a `children` prop, which keeps
  // them the static children they were written as: an array passed as the
  // prop reads to React as a list, whose entries would want keys.
  const { children } = node.props
  if (children === undefined) {
    return node
  }
  return Array.isArray(children)
    ? cloneElement(
        node,
        undefined,
        ...children.map((child: ReactNode): ReactNode => withRef(child, ref)),
      )
    : cloneElement(node, undefined, withRef(children, ref))
}

describe.each(CASES)('$name', ({ element }) => {
  it('hands a ref the element the className lands on', () => {
    const ref = createRef<Element>()

    render(withRef(element, ref))

    expect(ref.current).toBe(probed())
  })
})

describe('a ref written inside its parent', () => {
  // Dialog.Content has no case of its own above, since the dialog's probe sits
  // on its body; Table.Body and Menu.Section have none for the reason given at
  // the top of the list.
  it('reaches the panel of a dialog', () => {
    const ref = createRef<HTMLDivElement>()

    render(
      <Dialog defaultOpen>
        <Button>Open</Button>
        <Dialog.Content {...PROBE} ref={ref}>
          <Dialog.Body>First item</Dialog.Body>
        </Dialog.Content>
      </Dialog>,
    )

    expect(ref.current).toBe(probed())
  })

  it('reaches the section of a menu', () => {
    const ref = createRef<HTMLElement>()

    render(
      <Menu defaultOpen>
        <Button>Open</Button>
        <Menu.Content>
          <Menu.Section {...PROBE} header="First group" ref={ref}>
            <Menu.Item id="first">First item</Menu.Item>
          </Menu.Section>
        </Menu.Content>
      </Menu>,
    )

    expect(ref.current).toBe(probed())
  })

  it('reaches the body of a table', () => {
    const ref = createRef<HTMLTableSectionElement>()

    render(
      <Table aria-label="Label">
        <Table.Header>
          <Table.Column id="col" isRowHeader>
            Label
          </Table.Column>
        </Table.Header>
        <Table.Body {...PROBE} ref={ref}>
          <Table.Row id="first">
            <Table.Cell>First item</Table.Cell>
          </Table.Row>
        </Table.Body>
      </Table>,
    )

    expect(ref.current).toBe(probed())
  })
})

// The list above is the guard. This is the guard on it.
//
// AGENTS.md says this file renders every exported component and fails if a new
// one forgets to merge. Container and Stack were absent from it for as long as
// they had existed, and nothing went red, because the claim was prose rather
// than an assertion. Reading the barrel at runtime is what makes the two names
// below the only way out of the list.
//
// Two are already explained above: Autocomplete renders no element of its
// own, and FileTrigger renders a hidden input that takes neither prop. The
// third, useAppBarScroll, is a hook rather than a component, and renders
// nothing at all. The other absences named up there — Sheet, Menu, Dialog
// and Popover — need no entry here, because each is covered by the parts
// listed under it.
const EXEMPT: ReadonlySet<string> = new Set([
  'Autocomplete',
  'FileTrigger',
  'useAppBarScroll',
])

describe('the case list', () => {
  it('covers every component the barrel exports', () => {
    // A case name is the component it probes, followed by a part
    // (`Sheet.Content`) or a variant (`Card (interactive)`) where it needs
    // one. The component is the text before either, so a trigger that carries
    // nothing itself is covered by the parts that do.
    const covered = new Set(
      CASES.map((testCase) => testCase.name.split(/[. ]/)[0]),
    )

    // A part the barrel also exports by name is covered where its component
    // is, as its static always was: `DialogContent` is `Dialog.Content`.
    // `List.Item` is exported as `ListRow`, since the standalone `ListItem`
    // already has that name.
    const ownerOf = new Map<string, string>()
    for (const [owner, value] of Object.entries(components)) {
      for (const part of Object.keys(value)) {
        const named =
          owner === 'List' && part === 'Item' ? 'ListRow' : `${owner}${part}`
        ownerOf.set(named, owner)
      }
    }

    const uncovered = Object.keys(components)
      .map((name) => ownerOf.get(name) ?? name)
      .filter((name) => !covered.has(name) && !EXEMPT.has(name))

    expect(uncovered).toEqual([])
  })
})
