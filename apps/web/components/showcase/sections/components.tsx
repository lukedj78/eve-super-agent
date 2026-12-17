"use client"

import { Alert, AlertDescription, AlertTitle } from "@eve-super-agent/ui/components/alert"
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
import { Badge } from "@eve-super-agent/ui/components/badge"
import { Button } from "@eve-super-agent/ui/components/button"
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@eve-super-agent/ui/components/card"
import { Checkbox } from "@eve-super-agent/ui/components/checkbox"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@eve-super-agent/ui/components/empty"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@eve-super-agent/ui/components/field"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Input } from "@eve-super-agent/ui/components/input"
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@eve-super-agent/ui/components/input-group"
import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from "@eve-super-agent/ui/components/input-otp"
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@eve-super-agent/ui/components/item"
import { Label } from "@eve-super-agent/ui/components/label"
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@eve-super-agent/ui/components/sheet"
import { Skeleton } from "@eve-super-agent/ui/components/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@eve-super-agent/ui/components/tooltip"

import { Caption, Demo, Section } from "../demo"

export function Components() {
  return (
    <Section id="components" title="Components" description="The primitives the app uses today, with their states.">
      <Demo title="Buttons" items={["button", "icon", "tooltip"]}>
        <Caption>Yellow only on the main action</Caption>
        <div className="flex flex-wrap items-center gap-3">
          <Button>Main action</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Delete</Button>
        </div>
        <Caption>Sizes, icon, states</Caption>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="outline">
            Small
          </Button>
          <Button variant="outline">
            <Icon name="plus" />
            New chat
          </Button>
          <Tooltip>
            <TooltipTrigger render={<Button variant="outline" size="icon" aria-label="Settings" />}>
              <Icon name="settings" />
            </TooltipTrigger>
            <TooltipContent>Settings</TooltipContent>
          </Tooltip>
          <Button disabled>Disabled</Button>
          <Button pending>Sending</Button>
        </div>
      </Demo>
      <Demo title="Fields" items={["input", "label", "field", "input-group", "input-otp", "checkbox"]}>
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
            <FieldLabel>Amount</FieldLabel>
            <InputGroup>
              <InputGroupAddon>
                <InputGroupText>€</InputGroupText>
              </InputGroupAddon>
              <InputGroupInput defaultValue="1,250.00" inputMode="decimal" />
            </InputGroup>
            <FieldDescription>Disabled: the same field, dimmed.</FieldDescription>
          </Field>
          <Field>
            <FieldLabel>Disabled</FieldLabel>
            <Input disabled defaultValue="Read only" />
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
          <Label>
            <Checkbox defaultChecked /> Email me a summary
          </Label>
        </FieldGroup>
      </Demo>
      <Demo title="Status" items={["badge", "alert"]}>
        <div className="flex flex-wrap gap-2">
          <Badge variant="success" size="sm">
            active
          </Badge>
          <Badge variant="warning" size="sm">
            waiting
          </Badge>
          <Badge variant="destructive" size="sm">
            failed
          </Badge>
          <Badge variant="info" size="sm">
            running
          </Badge>
          <Badge variant="outline" size="sm">
            draft
          </Badge>
        </div>
        <Alert variant="warning">
          <Icon name="triangle-alert" />
          <AlertTitle>Heads up: key expires soon.</AlertTitle>
          <AlertDescription>Rotate it before Friday.</AlertDescription>
        </Alert>
        <Alert variant="success">
          <Icon name="circle-check" />
          <AlertTitle>Saved.</AlertTitle>
        </Alert>
        <Alert variant="destructive">
          <Icon name="circle-alert" />
          <AlertTitle>The send failed.</AlertTitle>
          <AlertDescription>Nothing was sent.</AlertDescription>
        </Alert>
      </Demo>
      <Demo title="Empty and loading" items={["empty", "skeleton"]}>
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon name="inbox" />
            </EmptyMedia>
            <EmptyTitle>No approvals waiting</EmptyTitle>
            <EmptyDescription>When Eve needs your go-ahead, the request lands here.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button>Ask Eve to prepare one</Button>
          </EmptyContent>
        </Empty>
        <div className="flex items-center gap-3">
          <Skeleton shape="circle" className="size-10" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton shape="line" className="w-1/2" />
            <Skeleton shape="line" />
          </div>
        </div>
      </Demo>
      <Demo title="Card, item, separator" items={["card", "item", "separator"]}>
        <Card>
          <CardHeader>
            <CardTitle>Card title</CardTitle>
            <CardDescription>Hairline border, 12px radius, no shadow.</CardDescription>
          </CardHeader>
          <CardFooter>
            <Button variant="outline">Cancel</Button>
            <Button>Save</Button>
          </CardFooter>
        </Card>
        <Item>
          <ItemMedia variant="icon">
            <Icon name="mail" />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>Weekly summary</ItemTitle>
            <ItemDescription>Sent every Monday at 08:30</ItemDescription>
          </ItemContent>
        </Item>
      </Demo>
      <Demo title="Dialog and sheet" items={["alert-dialog", "sheet"]}>
        <div className="flex flex-wrap gap-3">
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
          <Sheet>
            <SheetTrigger render={<Button variant="outline" />}>Open sheet</SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Navigation</SheetTitle>
                <SheetDescription>On a phone the sidebar opens as a sheet.</SheetDescription>
              </SheetHeader>
              <SheetBody>
                <p className="m-0 text-(length:--text-body)">Chat, approvals, settings.</p>
              </SheetBody>
            </SheetContent>
          </Sheet>
        </div>
        <p className="m-0 text-(length:--text-caption) text-muted-foreground">
          Overlays open in the page theme; press D to see them dark.
        </p>
      </Demo>
    </Section>
  )
}
