"use client"

import { Badge } from "@eve-super-agent/ui/components/badge"
import { PageHeader } from "@eve-super-agent/ui/components/page-header"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eve-super-agent/ui/components/table"

import { Link } from "@/i18n/navigation"

import { BOARD_AREAS } from "./areas"

// The list of boards, by area: each screen with a link to every state it draws.
export function BoardIndex() {
  const manifest = BOARD_AREAS.map((area) => ({
    key: area.key,
    label: area.label,
    entries: area.entries.map((entry) => ({
      id: entry.id,
      title: entry.title,
      route: entry.route,
      states: entry.states,
    })),
  }))
  return (
    <div className="mx-auto grid max-w-(--page-max-width) gap-8 px-6 py-10">
      <PageHeader
        title="Boards"
        description="Every screen of the inventory, drawn with the app's own primitives and sample data."
      />
      <script
        type="application/json"
        data-boards-manifest=""
        // The screenshot script reads the list of boards from here.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(manifest) }}
      />
      {BOARD_AREAS.map((area) => (
        <section key={area.key} className="grid gap-3">
          <h2 className="text-subheading">{area.label}</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Screen</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>States</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {area.entries.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell>{entry.id}</TableCell>
                  <TableCell>{entry.title}</TableCell>
                  <TableCell mono>{entry.route}</TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-1">
                      {entry.states.map((state) => (
                        <Badge
                          key={state}
                          variant="outline"
                          render={
                            <Link href={`/boards/${entry.id}?state=${state}`} />
                          }
                        >
                          {state}
                        </Badge>
                      ))}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      ))}
    </div>
  )
}
