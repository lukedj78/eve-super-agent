"use client"

import { useState } from "react"

import { Button } from "@eve-super-agent/ui/components/button"
import { Checkbox, CheckboxGroup } from "@eve-super-agent/ui/components/checkbox"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@eve-super-agent/ui/components/combobox"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@eve-super-agent/ui/components/input-group"
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from "@eve-super-agent/ui/components/input-otp"
import { Label } from "@eve-super-agent/ui/components/label"
import { PasswordInput, PasswordInputCapsLock, PasswordInputControl, PasswordInputToggle } from "@eve-super-agent/ui/components/password-input"
import { RadioGroup, RadioGroupItem } from "@eve-super-agent/ui/components/radio-group"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@eve-super-agent/ui/components/segmented-control"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@eve-super-agent/ui/components/select"
import {
  Slider,
  SliderControl,
  SliderRange,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from "@eve-super-agent/ui/components/slider"
import { Switch } from "@eve-super-agent/ui/components/switch"
import { Textarea } from "@eve-super-agent/ui/components/textarea"
import { TimeInput } from "@eve-super-agent/ui/components/time-input"
import { Toggle } from "@eve-super-agent/ui/components/toggle"
import { ToggleGroup, ToggleGroupItem } from "@eve-super-agent/ui/components/toggle-group"

import { Caption, Demo, Section } from "../demo"

const roles = ["Member", "Admin", "Viewer"]
const people = ["Maya Rossi", "Northwind", "Orbit", "Ada Chen"]

function Fields() {
  const [role, setRole] = useState<string | null>("Member")
  return (
    <FieldGroup>
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input defaultValue="Acme Studio" />
      </Field>
      <Field data-invalid>
        <FieldLabel>Email</FieldLabel>
        <Input defaultValue="maya@" aria-invalid />
        <FieldError>Enter a full address</FieldError>
      </Field>
      <Field>
        <FieldLabel>Role</FieldLabel>
        <Select items={roles} value={role} onValueChange={setRole}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {roles.map((one) => (
              <SelectItem key={one} value={one}>
                {one}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldDescription>Roles decide what an agent may do for you.</FieldDescription>
      </Field>
      <Field>
        <FieldLabel>Disabled</FieldLabel>
        <Input disabled defaultValue="Read only" />
      </Field>
    </FieldGroup>
  )
}

function Choices() {
  const [size, setSize] = useState("week")
  const [format, setFormat] = useState<string[]>(["bold"])
  const [range, setRange] = useState<number | number[]>([20, 60])
  return (
    <div className="flex flex-col gap-4">
      <Caption>Checkbox, radio, switch</Caption>
      <CheckboxGroup defaultValue={["email"]}>
        <Label>
          <Checkbox value="email" /> Email me a summary
        </Label>
        <Label>
          <Checkbox value="slack" /> Post it to Slack
        </Label>
      </CheckboxGroup>
      <RadioGroup defaultValue="ask">
        <Label>
          <RadioGroupItem value="ask" /> Ask before acting
        </Label>
        <Label>
          <RadioGroupItem value="auto" /> Act on its own
        </Label>
      </RadioGroup>
      <Label>
        Approval for payments <Switch defaultChecked />
      </Label>
      <Caption>Segmented control, toggle, toggle group</Caption>
      <SegmentedControl aria-label="Range" value={size} onValueChange={(next) => next && setSize(next)}>
        <SegmentedControlIndicator />
        <SegmentedControlItem value="day">Day</SegmentedControlItem>
        <SegmentedControlItem value="week">Week</SegmentedControlItem>
        <SegmentedControlItem value="month">Month</SegmentedControlItem>
      </SegmentedControl>
      <div className="flex flex-wrap items-center gap-3">
        <Toggle aria-label="Pin" defaultPressed>
          <Icon name="pin" />
          Pinned
        </Toggle>
        <ToggleGroup aria-label="Format" value={format} onValueChange={setFormat} multiple>
          <ToggleGroupItem value="bold">Bold</ToggleGroupItem>
          <ToggleGroupItem value="italic">Italic</ToggleGroupItem>
          <ToggleGroupItem value="code">Code</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <Caption>Slider and time</Caption>
      <Slider value={range} onValueChange={setRange} min={0} max={100}>
        <SliderValue />
        <SliderControl>
          <SliderTrack>
            <SliderRange />
            <SliderThumb index={0} aria-label="From" />
            <SliderThumb index={1} aria-label="To" />
          </SliderTrack>
        </SliderControl>
      </Slider>
      <TimeInput aria-label="Daily summary at" defaultValue="08:30" />
    </div>
  )
}

function Compound() {
  return (
    <FieldGroup>
      <Field>
        <FieldLabel>Message to the agent</FieldLabel>
        <Textarea placeholder="Summarise this week" rows={3} />
      </Field>
      <Field>
        <FieldLabel>Amount</FieldLabel>
        <InputGroup>
          <InputGroupAddon>
            <InputGroupText>€</InputGroupText>
          </InputGroupAddon>
          <InputGroupInput defaultValue="1,250.00" inputMode="decimal" />
        </InputGroup>
      </Field>
      <Field>
        <FieldLabel>Password</FieldLabel>
        <PasswordInput defaultValue="correct horse">
          <PasswordInputControl />
          <PasswordInputToggle />
          <PasswordInputCapsLock />
        </PasswordInput>
      </Field>
      <Field>
        <FieldLabel>Sign-in code</FieldLabel>
        <InputOTP maxLength={6}>
          <InputOTPGroup>
            <InputOTPSlot index={0} />
            <InputOTPSlot index={1} />
            <InputOTPSlot index={2} />
          </InputOTPGroup>
          <InputOTPSeparator />
          <InputOTPGroup>
            <InputOTPSlot index={3} />
            <InputOTPSlot index={4} />
            <InputOTPSlot index={5} />
          </InputOTPGroup>
        </InputOTP>
      </Field>
      <Field>
        <FieldLabel>Customer</FieldLabel>
        <Combobox items={people}>
          <ComboboxInput placeholder="Search customers" />
          <ComboboxContent>
            <ComboboxEmpty>No customer found.</ComboboxEmpty>
            <ComboboxList>
              {(one: string) => (
                <ComboboxItem key={one} value={one}>
                  {one}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      </Field>
    </FieldGroup>
  )
}

function Buttons() {
  return (
    <div className="flex flex-col gap-4">
      <Caption>Variants: yellow only on the main action</Caption>
      <div className="flex flex-wrap items-center gap-3">
        <Button>Main action</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="destructive">Delete</Button>
        <Button variant="link">Link</Button>
      </div>
      <Caption>Sizes and icons</Caption>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="xs" variant="outline">
          Extra small
        </Button>
        <Button size="sm" variant="outline">
          Small
        </Button>
        <Button variant="outline">Default</Button>
        <Button size="lg" variant="outline">
          Large
        </Button>
        <Button variant="outline">
          <Icon name="plus" />
          New chat
        </Button>
        <Button variant="outline" size="icon" aria-label="Settings">
          <Icon name="settings" />
        </Button>
      </div>
      <Caption>States</Caption>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled>Disabled</Button>
        <Button variant="outline" disabled>
          Disabled
        </Button>
        <Button pending>Sending</Button>
      </div>
    </div>
  )
}

export function Forms() {
  return (
    <Section
      id="forms"
      title="Buttons and fields"
      description="Every control a form uses, with its error and disabled states."
    >
      <Demo title="Buttons" items={["button", "icon"]}>
        <Buttons />
      </Demo>
      <Demo title="Text fields, select, error" items={["input", "label", "field", "select"]}>
        <Fields />
      </Demo>
      <Demo title="Choices, toggles, slider" items={["checkbox", "radio-group", "switch", "toggle", "toggle-group", "segmented-control", "slider", "time-input"]}>
        <Choices />
      </Demo>
      <Demo title="Compound fields" items={["textarea", "input-group", "password-input", "input-otp", "combobox"]}>
        <Compound />
      </Demo>
    </Section>
  )
}
