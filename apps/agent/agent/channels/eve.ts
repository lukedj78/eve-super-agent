import { eveChannel } from "eve/channels/eve"
import { localDev, vercelOidc } from "eve/channels/auth"

import { appSession } from "../lib/app-auth"

// Fail closed. The app's own people come first, with their workspace on the principal (`attributes.tenantId`);
// then Vercel OIDC callers, which have no tenant; `localDev()` last, a stand-in on `eve dev` only. In production a
// caller none of them recognises gets a 401. Everything tenant-scoped reads the tenant from here and from nowhere else.
export default eveChannel({
  auth: [appSession(), vercelOidc(), localDev()],
})
