"use client"

import { useState } from "react"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@eve-super-agent/ui/components/breadcrumb"
import { Button } from "@eve-super-agent/ui/components/button"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@eve-super-agent/ui/components/combobox"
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
  DropdownMenuTrigger,
} from "@eve-super-agent/ui/components/dropdown-menu"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import { Label } from "@eve-super-agent/ui/components/label"
import { PageHeader } from "@eve-super-agent/ui/components/page-header"
import {
  RadioGroup,
  RadioGroupItem,
} from "@eve-super-agent/ui/components/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eve-super-agent/ui/components/select"

import { Caption, Demo, Section } from "../demo"

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "it", label: "Italiano" },
]

const ZONES = [
  { value: "Europe/Rome", label: "Europe/Rome (GMT+1)" },
  { value: "Europe/London", label: "Europe/London (GMT)" },
  { value: "America/New_York", label: "America/New York (GMT-5)" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (GMT+9)" },
]

/** The parts of the settings and admin pages: choices, menus, dialogs and the page's head. */
export function Settings() {
  const [theme, setTheme] = useState("system")
  return (
    <Section
      id="settings"
      title="Settings parts"
      description="Choosing from a list, choice cards, row menus, a dialog with a field, and the head of an app page."
    >
      <Demo title="Select and combobox" items={["select", "combobox"]}>
        <Caption>
          A short list is a Select; a long one you search is a Combobox
        </Caption>
        <Field>
          <FieldLabel>Language</FieldLabel>
          <Select items={LANGUAGES} defaultValue="en">
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((l) => (
                <SelectItem key={l.value} value={l.value}>
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel>Time zone</FieldLabel>
          <Combobox items={ZONES} defaultValue="Europe/Rome" autoHighlight>
            <ComboboxInput
              className="w-full"
              placeholder="Search a city or region"
            />
            <ComboboxContent>
              <ComboboxEmpty>No time zone matches</ComboboxEmpty>
              <ComboboxList>
                {(item: { value: string; label: string }) => (
                  <ComboboxItem key={item.value} value={item.value}>
                    {item.label}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
        </Field>
        <Field>
          <FieldLabel>Model</FieldLabel>
          <Select items={LANGUAGES} defaultValue="en" disabled>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((l) => (
                <SelectItem key={l.value} value={l.value}>
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription>
            Disabled: a member sees the choice, an admin makes it
          </FieldDescription>
        </Field>
      </Demo>
      <Demo title="Choice cards" items={["radio-group"]}>
        <RadioGroup
          aria-label="Theme"
          cards
          value={theme}
          onValueChange={(next) => next && setTheme(String(next))}
          className="sm:grid sm:grid-cols-3"
        >
          {(
            [
              ["light", "sun", "Light", "White pages, dark text"],
              ["dark", "moon", "Dark", "Easier at night"],
              ["system", "monitor", "System", "Follows your device"],
            ] as const
          ).map(([value, icon, title, note]) => (
            <Label key={value} variant="card" className="h-full">
              <RadioGroupItem value={value} aria-label={title} />
              <FieldContent className="flex-1">
                <span className="flex items-center gap-2">
                  <Icon name={icon} />
                  {title}
                </span>
                <FieldDescription>{note}</FieldDescription>
              </FieldContent>
            </Label>
          ))}
        </RadioGroup>
      </Demo>
      <Demo title="Row menu and dialog" items={["dropdown-menu", "dialog"]}>
        <div className="flex flex-wrap items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger
              variant="ghost"
              size="icon"
              aria-label="Actions for MacBook Pro"
            >
              <Icon name="more-horizontal" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-44">
              <DropdownMenuItem>
                <Icon name="pencil" />
                Rename
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive">
                <Icon name="trash" />
                Remove
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>
              Rename passkey
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Rename passkey</DialogTitle>
                <DialogDescription>
                  A name helps you tell your passkeys apart.
                </DialogDescription>
              </DialogHeader>
              <Field>
                <FieldLabel>Name</FieldLabel>
                <Input defaultValue="Work laptop" />
              </Field>
              <DialogFooter>
                <Button variant="outline">Cancel</Button>
                <Button>Save changes</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </Demo>
      <Demo title="Page head" items={["page-header", "breadcrumb"]} wide>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>Settings</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Profile</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <PageHeader
          title="Members and invites"
          description="Who is in this workspace, and who has been invited."
          actions={
            <Button>
              <Icon name="user-plus" />
              Invite member
            </Button>
          }
        />
      </Demo>
    </Section>
  )
}
