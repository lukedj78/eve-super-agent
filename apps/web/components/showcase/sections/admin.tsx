"use client"

import { Badge } from "@eve-super-agent/ui/components/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eve-super-agent/ui/components/table"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eve-super-agent/ui/components/tabs"

import { Caption, Demo, Section } from "../demo"

const PEOPLE = [
  { name: "Maya Rossi", role: "Owner", seen: "Today", status: "active" },
  { name: "Noah Bianchi", role: "Member", seen: "Yesterday", status: "active" },
  {
    name: "sam@example.com",
    role: "Member",
    seen: "Not joined yet",
    status: "invited",
  },
] as const

// The parts of the admin pages (H1): underlined tabs over a list of records, each row centred on its line.
export function Admin() {
  return (
    <Section id="admin" title="Admin parts">
      <Demo title="Tabs over records" items={["tabs", "table", "badge"]} wide>
        <Caption>
          Line tabs in sans; a snug table with every cell centred on its row
        </Caption>
        <Tabs defaultValue="members">
          <TabsList variant="line" indicator="underline">
            <TabsTrigger value="members">Members</TabsTrigger>
            <TabsTrigger value="invites">Invites</TabsTrigger>
            <TabsTrigger value="roles">Roles</TabsTrigger>
          </TabsList>
          <TabsContent value="members">
            <Table density="snug" cellAlign="middle">
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Last active</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {PEOPLE.map((person) => (
                  <TableRow key={person.name}>
                    <TableHead scope="row">{person.name}</TableHead>
                    <TableCell>{person.role}</TableCell>
                    <TableCell>{person.seen}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          person.status === "active" ? "success" : "warning"
                        }
                      >
                        {person.status === "active" ? "Active" : "Invited"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TabsContent>
          <TabsContent value="invites">
            <Caption>One open invitation</Caption>
          </TabsContent>
          <TabsContent value="roles">
            <Caption>Owner, admin and member</Caption>
          </TabsContent>
        </Tabs>
      </Demo>
    </Section>
  )
}
