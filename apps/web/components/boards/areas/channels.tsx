"use client"

import { SlackThreadView } from "@/components/screens/channels/i1-slack-thread"
import { SlackApprovalView } from "@/components/screens/channels/i2-slack-approval"
import { EmailDigestView } from "@/components/screens/channels/i3-email-digest"
import { TextApprovalView } from "@/components/screens/channels/i4-text-approval"
import { GithubPrView } from "@/components/screens/channels/i5-github-pr"
import { LinearSessionView } from "@/components/screens/channels/i6-linear-session"
import { DiscordCatchUpView } from "@/components/screens/channels/i7-discord-catchup"
import { SlackCodeView } from "@/components/screens/channels/i8-slack-code"
import {
  CustomerChannelView,
  CustomerEmailCheckView,
} from "@/components/screens/channels/i9-customer-channel"
import { PrMediaView } from "@/components/screens/channels/i10-pr-media"

import {
  I10_MEDIA,
  I10_PLACE,
  I1_PLACE,
  I1_THREAD,
  I2_APPROVAL,
  I2_PLACE,
  I3_DIGEST,
  I4_PLACE,
  I4_THREAD,
  I5_PLACE,
  I5_THREAD,
  I6_SESSION,
  I7_PLACE,
  I7_THREAD,
  I8_CHANNEL,
  I8_PLACE,
  I9_CHANNEL,
  I9_EMAIL_CHECK,
  I9_PLACE,
} from "../fixtures/channels"
import type { BoardArea } from "../registry"

// Area I: what Eve posts in other products, drawn as message mocks in our own design language (a neutral page, the
// channel named in words). A channel mock reads no data of ours, so it has no loading, empty or error state: only
// the states the inventory gives it (I2's decision).
const READY = ["ready"] as const

export const CHANNELS: BoardArea = {
  key: "channels",
  label: "I · Channel surfaces",
  entries: [
    {
      id: "I1",
      title: "Slack thread with citations and no-reply",
      area: "channels",
      route: "slack",
      nav: "channels",
      crumbs: ["Channels", "Slack"],
      states: READY,
      frame: "bare",
      render: () => <SlackThreadView place={I1_PLACE} entries={I1_THREAD} />,
    },
    {
      id: "I2",
      title: "Slack approval buttons",
      area: "channels",
      route: "slack",
      nav: "channels",
      crumbs: ["Channels", "Slack"],
      states: ["ready", "extra-approved", "extra-rejected", "extra-expired"],
      frame: "bare",
      render: (state) => (
        <SlackApprovalView
          place={I2_PLACE}
          approval={I2_APPROVAL}
          decision={
            state === "extra-approved"
              ? "approved"
              : state === "extra-rejected"
                ? "rejected"
                : state === "extra-expired"
                  ? "expired"
                  : "pending"
          }
        />
      ),
    },
    {
      id: "I3",
      title: "Email weekly digest and reply-to-act thread",
      area: "channels",
      route: "email",
      nav: "channels",
      crumbs: ["Channels", "Email"],
      states: READY,
      frame: "bare",
      render: () => <EmailDigestView digest={I3_DIGEST} />,
    },
    {
      id: "I4",
      title: "iMessage or SMS thread with approval link",
      area: "channels",
      route: "imessage",
      nav: "channels",
      crumbs: ["Channels", "Text messages"],
      states: READY,
      frame: "bare",
      render: () => <TextApprovalView place={I4_PLACE} entries={I4_THREAD} />,
    },
    {
      id: "I5",
      title: "GitHub PR summary and mention reply",
      area: "channels",
      route: "github",
      nav: "channels",
      crumbs: ["Channels", "GitHub"],
      states: READY,
      frame: "bare",
      render: () => <GithubPrView place={I5_PLACE} thread={I5_THREAD} />,
    },
    {
      id: "I6",
      title: "Linear agent session",
      area: "channels",
      route: "linear",
      nav: "channels",
      crumbs: ["Channels", "Linear"],
      states: READY,
      frame: "bare",
      render: () => <LinearSessionView session={I6_SESSION} />,
    },
    {
      id: "I7",
      title: "Discord catch-up thread",
      area: "channels",
      route: "discord",
      nav: "channels",
      crumbs: ["Channels", "Discord"],
      states: READY,
      frame: "bare",
      render: () => <DiscordCatchUpView place={I7_PLACE} thread={I7_THREAD} />,
    },
    {
      id: "I8",
      title: "Slack code channel: context bar and diff",
      area: "channels",
      route: "slack",
      nav: "channels",
      crumbs: ["Channels", "Slack"],
      states: READY,
      frame: "bare",
      render: () => <SlackCodeView place={I8_PLACE} channel={I8_CHANNEL} />,
    },
    {
      id: "I9",
      title: "Customer channel: order update and specialist reply",
      area: "channels",
      route: "channel",
      nav: "channels",
      crumbs: ["Channels", "Customer chat"],
      // T27: before Eve reads an order, the customer confirms the email they gave with a code.
      states: ["ready", "extra-email-check"],
      frame: "bare",
      render: (state) =>
        state === "extra-email-check" ? (
          <CustomerEmailCheckView place={I9_PLACE} check={I9_EMAIL_CHECK} />
        ) : (
          <CustomerChannelView place={I9_PLACE} channel={I9_CHANNEL} />
        ),
    },
    {
      id: "I10",
      title: "Pull request with screenshot or narrated video",
      area: "channels",
      route: "github",
      nav: "channels",
      crumbs: ["Channels", "GitHub"],
      states: READY,
      frame: "bare",
      render: () => <PrMediaView place={I10_PLACE} media={I10_MEDIA} />,
    },
  ],
}
