"use client"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@eve-super-agent/ui/components/alert-dialog"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@eve-super-agent/ui/components/command"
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
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@eve-super-agent/ui/components/drawer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
import { Field, FieldLabel } from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@eve-super-agent/ui/components/popover"
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@eve-super-agent/ui/components/sheet"
import { Tooltip, TooltipContent, TooltipTrigger } from "@eve-super-agent/ui/components/tooltip"

import { Caption, Demo, Section } from "../demo"

function Dialogs() {
  return (
    <div className="flex flex-wrap gap-3">
      <Dialog>
        <DialogTrigger render={<Button variant="outline" />}>Open dialog</DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename the workspace</DialogTitle>
            <DialogDescription>Everyone in it sees the new name.</DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel>Name</FieldLabel>
            <Input defaultValue="Acme Studio" />
          </Field>
          <DialogFooter>
            <Button>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="outline" />}>Open alert dialog</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send to 4,180 subscribers?</AlertDialogTitle>
            <AlertDialogDescription>This cannot be undone once it is sent.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Reject</AlertDialogCancel>
            <AlertDialogAction>Approve and send</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function Panels() {
  return (
    <div className="flex flex-wrap gap-3">
      <Sheet>
        <SheetTrigger render={<Button variant="outline" />}>Open sheet</SheetTrigger>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Run details</SheetTitle>
            <SheetDescription>Every step Eve took for this request.</SheetDescription>
          </SheetHeader>
          <SheetBody>
            <p className="m-0 text-(length:--text-body)">Three tools called, one approval granted.</p>
          </SheetBody>
          <SheetFooter>
            <Button variant="outline">Close</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <Drawer>
        <DrawerTrigger render={<Button variant="outline" />}>Open drawer</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Filters</DrawerTitle>
            <DrawerDescription>Narrow the list on a phone.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody>
            <Field>
              <FieldLabel>Owner</FieldLabel>
              <Input placeholder="Anyone" />
            </Field>
          </DrawerBody>
          <DrawerFooter>
            <Button>Apply</Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  )
}

function Floating() {
  return (
    <div className="flex flex-col gap-4">
      <Caption>Popover, tooltip, menu</Caption>
      <div className="flex flex-wrap items-center gap-3">
        <Popover>
          <PopoverTrigger render={<Button variant="outline" />}>Popover</PopoverTrigger>
          <PopoverContent>
            <PopoverHeader>
              <PopoverTitle>Who can approve?</PopoverTitle>
              <PopoverDescription>Admins and the owner of the request.</PopoverDescription>
            </PopoverHeader>
          </PopoverContent>
        </Popover>
        <Tooltip>
          <TooltipTrigger render={<Button variant="outline" size="icon" aria-label="Help" />}>
            <Icon name="circle-help" />
          </TooltipTrigger>
          <TooltipContent>Keyboard help</TooltipContent>
        </Tooltip>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" />}>
            Actions
            <Icon name="chevron-down" />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuGroup>
              <DropdownMenuItem>
                Duplicate <DropdownMenuShortcut>⌘D</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem>Share</DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <Caption>Command palette</Caption>
      <Command>
        <CommandInput placeholder="Type a command" />
        <CommandList>
          <CommandEmpty>No results.</CommandEmpty>
          <CommandGroup heading="Suggestions">
            <CommandItem>
              New chat <CommandShortcut>⌘N</CommandShortcut>
            </CommandItem>
            <CommandItem>Open approvals</CommandItem>
            <CommandItem>Switch theme</CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </div>
  )
}

export function Overlays() {
  return (
    <Section
      id="overlays"
      title="Dialogs and overlays"
      description="Opened from a button. Overlays render in the page theme, not in a scoped panel: use the D key to see them dark."
    >
      <Demo title="Dialog and alert dialog" items={["dialog", "alert-dialog"]}>
        <Dialogs />
      </Demo>
      <Demo title="Sheet and drawer" items={["sheet", "drawer"]}>
        <Panels />
      </Demo>
      <Demo title="Popover, tooltip, menu, command" items={["popover", "tooltip", "dropdown-menu", "command"]}>
        <Floating />
      </Demo>
    </Section>
  )
}
