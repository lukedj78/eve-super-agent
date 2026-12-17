"use client"

import { Avatar, AvatarBadge, AvatarFallback, AvatarGroup, AvatarGroupCount } from "@eve-super-agent/ui/components/avatar"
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
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@eve-super-agent/ui/components/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@eve-super-agent/ui/components/collapsible"
import {
  createDataTableColumns,
  DataTable,
  DataTableColumnHeader,
  selectColumn,
} from "@eve-super-agent/ui/components/data-table"
import { Icon } from "@eve-super-agent/ui/components/icon"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from "@eve-super-agent/ui/components/item"
import { PageHeader } from "@eve-super-agent/ui/components/page-header"
import { ScrollArea } from "@eve-super-agent/ui/components/scroll-area"
import { Separator, SeparatorLabel } from "@eve-super-agent/ui/components/separator"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@eve-super-agent/ui/components/table"
import { Tabs, TabsContent, TabsList, TabsPanels, TabsTrigger } from "@eve-super-agent/ui/components/tabs"

import { Caption, Demo, Section } from "../demo"

type Account = { name: string; owner: string; status: "active" | "waiting" | "failed" | "draft"; spend: number }

const accounts: Account[] = [
  { name: "Northwind", owner: "Maya Rossi", status: "active", spend: 12400 },
  { name: "Orbit", owner: "Ada Chen", status: "draft", spend: 0 },
  { name: "Lumen", owner: "Noor Haddad", status: "waiting", spend: 3150 },
  { name: "Tessera", owner: "Jonas Weber", status: "failed", spend: 870 },
  { name: "Alder & Co", owner: "Maya Rossi", status: "active", spend: 22900 },
]

export const statusVariant = { active: "success", waiting: "warning", failed: "destructive", draft: "outline" } as const

const column = createDataTableColumns<Account>()
const columns = [
  selectColumn<Account>((row) => row.name),
  column.accessor("name", { header: ({ column: c }) => <DataTableColumnHeader column={c} title="Name" /> }),
  column.accessor("owner", { header: "Owner" }),
  column.accessor("status", {
    header: "Status",
    cell: ({ getValue }) => (
      <Badge variant={statusVariant[getValue()]} size="sm">
        {getValue()}
      </Badge>
    ),
  }),
  column.accessor("spend", {
    header: ({ column: c }) => <DataTableColumnHeader column={c} title="Spend" />,
    cell: ({ getValue }) => `€ ${getValue().toLocaleString("en")}`,
  }),
]

function Cards() {
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Card title</CardTitle>
          <CardDescription>Hairline border, 12px radius, no shadow.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="m-0 text-(length:--text-body)">Content sits on the card surface.</p>
        </CardContent>
        <CardFooter>
          <Button variant="outline">Cancel</Button>
          <Button>Save</Button>
        </CardFooter>
      </Card>
      <Card size="sm">
        <CardHeader>
          <CardTitle>Small card</CardTitle>
          <CardDescription>Used inside lists and chat.</CardDescription>
        </CardHeader>
      </Card>
    </div>
  )
}

function Navigation() {
  return (
    <div className="flex flex-col gap-4">
      <Caption>Breadcrumb</Caption>
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="#surfaces">Accounts</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink href="#surfaces">Northwind</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Invoices</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <Caption>Tabs</Caption>
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>
        <TabsPanels>
          <TabsContent value="overview">Three tasks finished, two waiting.</TabsContent>
          <TabsContent value="activity">Every step the agent took, in order.</TabsContent>
          <TabsContent value="settings">Rules and approvals.</TabsContent>
        </TabsPanels>
      </Tabs>
      <Caption>Page header</Caption>
      <PageHeader
        as="h2"
        title="Northwind"
        description="Renewal due in 12 days"
        actions={<Button>Approve renewal</Button>}
        badges={<Badge variant="success">active</Badge>}
      />
    </div>
  )
}

function People() {
  return (
    <div className="flex flex-col gap-4">
      <Caption>Avatar, status badge, group</Caption>
      <div className="flex flex-wrap items-center gap-6">
        <Avatar>
          <AvatarFallback>MR</AvatarFallback>
          <AvatarBadge tone="success" />
        </Avatar>
        <Avatar size="lg" shape="square">
          <AvatarFallback>NW</AvatarFallback>
        </Avatar>
        <AvatarGroup>
          <Avatar>
            <AvatarFallback>MR</AvatarFallback>
          </Avatar>
          <Avatar>
            <AvatarFallback>AC</AvatarFallback>
          </Avatar>
          <AvatarGroupCount>+3</AvatarGroupCount>
        </AvatarGroup>
      </div>
      <Caption>Item list</Caption>
      <ItemGroup>
        <Item>
          <ItemMedia variant="icon">
            <Icon name="mail" />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>Weekly summary</ItemTitle>
            <ItemDescription>Sent every Monday at 08:30</ItemDescription>
          </ItemContent>
          <ItemActions>
            <Badge variant="success" size="sm">
              active
            </Badge>
          </ItemActions>
        </Item>
        <ItemSeparator />
        <Item>
          <ItemMedia variant="icon">
            <Icon name="calendar" />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>Renewal reminder</ItemTitle>
            <ItemDescription>Waiting for your approval</ItemDescription>
          </ItemContent>
          <ItemActions>
            <Badge variant="warning" size="sm">
              waiting
            </Badge>
          </ItemActions>
        </Item>
      </ItemGroup>
    </div>
  )
}

function Misc() {
  return (
    <div className="flex flex-col gap-4">
      <Caption>Separator</Caption>
      <Separator />
      <div className="flex items-center gap-3">
        <Separator />
        <SeparatorLabel>or</SeparatorLabel>
        <Separator />
      </div>
      <Caption>Collapsible</Caption>
      <Collapsible>
        <CollapsibleTrigger render={<Button variant="outline" size="sm" />}>
          <Icon name="chevron-down" />
          Show the raw request
        </CollapsibleTrigger>
        <CollapsibleContent>
          <p className="m-0 pt-2 font-mono text-(length:--text-caption) text-muted-foreground">
            POST /orders · 3 line items
          </p>
        </CollapsibleContent>
      </Collapsible>
      <Caption>Scroll area</Caption>
      <ScrollArea className="h-28">
        <ul className="m-0 flex list-none flex-col gap-2 p-3 text-(length:--text-body)">
          {accounts.concat(accounts).map((one, at) => (
            <li key={at}>{one.name}</li>
          ))}
        </ul>
      </ScrollArea>
    </div>
  )
}

export function Surfaces() {
  return (
    <Section
      id="surfaces"
      title="Surfaces, tables and navigation"
      description="Flat surfaces with a hairline border; status comes from the badge, never the yellow."
    >
      <Demo title="Card" items={["card"]}>
        <Cards />
      </Demo>
      <Demo title="Navigation and page head" items={["breadcrumb", "tabs", "page-header"]}>
        <Navigation />
      </Demo>
      <Demo title="People and lists" items={["avatar", "item"]}>
        <People />
      </Demo>
      <Demo title="Separators, collapsible, scroll" items={["separator", "collapsible", "scroll-area"]}>
        <Misc />
      </Demo>
      <Demo title="Table" items={["table", "badge"]}>
        <Table aria-label="Accounts">
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {accounts.slice(0, 3).map((one) => (
              <TableRow key={one.name}>
                <TableCell>{one.name}</TableCell>
                <TableCell>
                  <Badge variant={statusVariant[one.status]} size="sm">
                    {one.status}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Demo>
      <Demo title="Data table: sort, filter, select, paginate" items={["data-table"]} wide>
        <DataTable
          aria-label="Accounts"
          columns={columns}
          data={accounts}
          filterColumn="name"
          filterPlaceholder="Filter accounts"
          pageSize={4}
        />
      </Demo>
    </Section>
  )
}
