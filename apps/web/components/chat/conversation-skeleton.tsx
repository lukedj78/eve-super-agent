import { Skeleton } from "@eve-super-agent/ui/components/skeleton"

// The conversation while it loads (board B2, loading): block for block the shape of a reply, in the chat's column.
// Lines 14px, a message as tall as one, an approval card with its radius. Used by the route's loading.tsx and while
// a saved chat catches up before its first message is back.
export function ConversationSkeleton() {
  return (
    <div className="grid gap-4">
      <Skeleton shape="bubble-end" className="ms-auto h-11 w-[55%]" />
      <div className="grid gap-3">
        <Skeleton shape="line" className="h-3.5 w-[90%]" />
        <Skeleton shape="line" className="h-3.5 w-[75%]" />
      </div>
      <Skeleton className="h-12 w-full" />
      <Skeleton shape="line" className="h-3.5 w-[60%]" />
      <Skeleton shape="bubble-end" className="ms-auto mt-4 h-11 w-[40%]" />
      <Skeleton shape="line" className="h-3.5 w-[85%]" />
    </div>
  )
}
