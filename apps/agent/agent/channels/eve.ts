import { type ClientContextValue, eveChannel } from "eve/channels/eve"
import { localDev, vercelOidc } from "eve/channels/auth"

import { appSession } from "../lib/app-auth"
import { INTEGRATION_APPS, withAppsOff } from "../lib/chat-apps"

// Fail closed. The app's own people come first, with their workspace on the principal (`attributes.tenantId`);
// then Vercel OIDC callers, which have no tenant; `localDev()` last, a stand-in on `eve dev` only. In production a
// caller none of them recognises gets a 401. Everything tenant-scoped reads the tenant from here and from nowhere else.
//
// Each message from the app can say which of the person's apps are off in this chat (B10). That choice only narrows:
// it goes on the turn's principal as `apps_off`, the tools of those apps are not offered, and it never reaches the
// model as text.
export default eveChannel({
  auth: [appSession(), vercelOidc(), localDev()],
  onMessage({ eve }) {
    const context = eve.clientContext
    if (!context || typeof context !== "object" || Array.isArray(context))
      return { auth: eve.caller }
    const { appsOff, ...rest } = context as Record<string, unknown>
    const off = Array.isArray(appsOff)
      ? appsOff.filter(
          (id): id is string =>
            typeof id === "string" &&
            (INTEGRATION_APPS as readonly string[]).includes(id)
        )
      : []
    return {
      auth: withAppsOff(eve.caller, off),
      clientContext: Object.keys(rest).length
        ? (rest as ClientContextValue)
        : [],
    }
  },
})
