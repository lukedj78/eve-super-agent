"use client"

import { useState, type ReactNode } from "react"

import { Avatar, AvatarFallback, AvatarGroup } from "@eve-super-agent/ui/components/avatar"
import { Badge } from "@eve-super-agent/ui/components/badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@eve-super-agent/ui/components/breadcrumb"
import { Button } from "@eve-super-agent/ui/components/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@eve-super-agent/ui/components/collapsible"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@eve-super-agent/ui/components/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
import { Field, FieldLabel } from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Label } from "@eve-super-agent/ui/components/label"
import { Meter, MeterIndicator, MeterTrack } from "@eve-super-agent/ui/components/meter"
import { PageHeader } from "@eve-super-agent/ui/components/page-header"
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@eve-super-agent/ui/components/popover"
import { Progress, ProgressLabel, ProgressValue } from "@eve-super-agent/ui/components/progress"
import { RadioGroup, RadioGroupItem } from "@eve-super-agent/ui/components/radio-group"
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@eve-super-agent/ui/components/segmented-control"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@eve-super-agent/ui/components/select"
import { Spinner } from "@eve-super-agent/ui/components/spinner"
import { Stat, StatDelta, StatGroup, StatLabel, StatValue } from "@eve-super-agent/ui/components/stat"
import { Switch } from "@eve-super-agent/ui/components/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@eve-super-agent/ui/components/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@eve-super-agent/ui/components/tabs"
import { Textarea } from "@eve-super-agent/ui/components/textarea"
import {
  createToaster,
  Toast,
  ToastAction,
  ToastClose,
  ToastDescription,
  ToastRegion,
  ToastTitle,
} from "@eve-super-agent/ui/components/toast"
import { ToggleGroup, ToggleGroupItem } from "@eve-super-agent/ui/components/toggle-group"

import { Demo, Section } from "../demo"

const models = [
  { value: "fast", label: "Fast" },
  { value: "balanced", label: "Balanced" },
  { value: "deep", label: "Deep" },
]

// The parts the app's pages are made of (components/screens): the head and its trail, tables, stats, filters,
// settings controls and the overlays a page opens. Each one used by a screen has its panel here (rule R-1).
export function Pages() {
  const [filter, setFilter] = useState("open")
  const [model, setModel] = useState("balanced")
  const [on, setOn] = useState(true)
  const [toaster] = useState(() => createToaster<ReactNode>({ duration: 6000 }))
  return (
    <Section id="pages" title="Page parts" description="What the screens of the app are built from, under the top bar.">
      <Demo title="Page head and trail" items={["page-header", "breadcrumb", "avatar"]} wide>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#">Work</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Tasks</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <PageHeader
          title="Tasks"
          description="One list for you, your team and Eve."
          actions={<Button variant="outline">Ask Eve to add</Button>}
        />
        <AvatarGroup>
          <Avatar size="sm">
            <AvatarFallback>MR</AvatarFallback>
          </Avatar>
          <Avatar size="sm">
            <AvatarFallback>NB</AvatarFallback>
          </Avatar>
        </AvatarGroup>
      </Demo>
      <Demo title="Table and filter" items={["table", "segmented-control", "toggle-group", "tabs"]} wide>
        <SegmentedControl aria-label="Show" value={filter} onValueChange={(next) => next && setFilter(next)}>
          <SegmentedControlIndicator />
          <SegmentedControlItem value="all">All</SegmentedControlItem>
          <SegmentedControlItem value="open">Open</SegmentedControlItem>
          <SegmentedControlItem value="done">Done</SegmentedControlItem>
        </SegmentedControl>
        <Table appearance="card" aria-label="Tasks">
          <TableHeader>
            <TableRow>
              <TableHead>Task</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell ink>Draft the launch note</TableCell>
              <TableCell>
                <Badge variant="info">Open</Badge>
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell ink>Reconcile invoices</TableCell>
              <TableCell>
                <Badge variant="success">Done</Badge>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <ToggleGroup aria-label="View" defaultValue={["list"]}>
          <ToggleGroupItem value="list" aria-label="List">
            <Icon name="rows-3" />
          </ToggleGroupItem>
          <ToggleGroupItem value="grid" aria-label="Grid">
            <Icon name="layout-grid" />
          </ToggleGroupItem>
        </ToggleGroup>
        <Tabs defaultValue="events">
          <TabsList>
            <TabsTrigger value="events">Events</TabsTrigger>
            <TabsTrigger value="output">Output</TabsTrigger>
          </TabsList>
          <TabsContent value="events">Twelve events in 41 seconds.</TabsContent>
          <TabsContent value="output">The run wrote two files.</TabsContent>
        </Tabs>
      </Demo>
      <Demo title="Figures" items={["stat", "meter", "progress", "spinner"]}>
        <StatGroup>
          <Stat>
            <StatLabel>Runs this week</StatLabel>
            <StatValue>128</StatValue>
            <StatDelta>+12%</StatDelta>
          </Stat>
          <Stat>
            <StatLabel>Spend</StatLabel>
            <StatValue>$41.20</StatValue>
          </Stat>
        </StatGroup>
        <Meter value={72} aria-label="Usage">
          <MeterTrack>
            <MeterIndicator />
          </MeterTrack>
        </Meter>
        <Progress value={40}>
          <ProgressLabel>Indexing</ProgressLabel>
          <ProgressValue />
        </Progress>
        <Spinner />
      </Demo>
      <Demo title="Settings controls" items={["select", "switch", "radio-group", "textarea"]}>
        <Field>
          <FieldLabel>Model</FieldLabel>
          <Select items={models} value={model} onValueChange={(next) => typeof next === "string" && setModel(next)}>
            <SelectTrigger aria-label="Model">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {models.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Label>
          <Switch checked={on} onCheckedChange={setOn} />
          Ask before sending email
        </Label>
        <RadioGroup aria-label="Theme" defaultValue="system">
          <Label>
            <RadioGroupItem value="light" />
            Light
          </Label>
          <Label>
            <RadioGroupItem value="system" />
            System
          </Label>
        </RadioGroup>
        <Field>
          <FieldLabel>About you</FieldLabel>
          <Textarea defaultValue="I run marketing at a small studio." />
        </Field>
      </Demo>
      <Demo title="Menus and overlays" items={["dropdown-menu", "popover", "dialog", "collapsible", "toast"]}>
        <div className="flex flex-wrap gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" />}>Row menu</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Rename</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem>Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Popover>
            <PopoverTrigger render={<Button variant="outline" />}>Details</PopoverTrigger>
            <PopoverContent>
              <PopoverTitle>Indexed</PopoverTitle>
              <PopoverDescription>Ready to answer since 09:12.</PopoverDescription>
            </PopoverContent>
          </Popover>
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>Upload</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Upload documents</DialogTitle>
                <DialogDescription>Drop files or paste a link.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button>Upload</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        <Button
          variant="outline"
          onClick={() =>
            toaster.error({
              title: "The message was not sent",
              description: "Your words are still in the box. Try again.",
              action: { label: "Try again", onAction: () => {} },
            })
          }
        >
          Show a toast
        </Button>
        <ToastRegion toaster={toaster} side="bottom" align="end" aria-label="Notifications">
          {(item) => (
            <Toast>
              <span className="col-start-1 me-3 mt-0.5 flex">
                <Icon name="circle-alert" />
              </span>
              <div className="col-start-2 grid min-w-0 gap-1">
                <ToastTitle />
                <ToastDescription />
                {item.action && (
                  <div className="mt-2 flex">
                    <ToastAction />
                  </div>
                )}
              </div>
              <ToastClose aria-label="Close" className="col-start-3 ms-3 -me-1 -mt-1" />
            </Toast>
          )}
        </ToastRegion>
        <Collapsible>
          <CollapsibleTrigger>Show the query</CollapsibleTrigger>
          <CollapsibleContent>select count(*) from orders</CollapsibleContent>
        </Collapsible>
      </Demo>
    </Section>
  )
}
