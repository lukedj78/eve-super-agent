"use client"

import { usePathname, useRouter } from "@/i18n/navigation"
import type { CustomerRecordPage } from "@/lib/support/data"

import { CustomerRecordView } from "./k2-customer-record"
import { SupportOff } from "./support-off"

/** The customer record (K2): the search goes in the address (`?q=`), and an order's number shows what Eve may do (`&order=`). */
export function CustomerRecordScreen(page: CustomerRecordPage) {
  const router = useRouter()
  const pathname = usePathname()
  if (page.off)
    return (
      <CustomerRecordView
        off={
          <SupportOff
            manager={page.manager}
            onOpenCapabilities={() => router.push("/admin/capabilities")}
          />
        }
      />
    )
  const go = (q: string, order?: string) => {
    const search = new URLSearchParams({ q })
    if (order) search.set("order", order)
    router.replace(`${pathname}?${search}`)
  }
  return (
    <CustomerRecordView
      // A new search starts from its own words, not the last one's.
      key={page.query}
      query={page.query}
      record={page.record}
      onSearch={(q) => go(q)}
      onSelectOrder={(order) => go(page.query, order)}
      onRetry={() => router.refresh()}
    />
  )
}
