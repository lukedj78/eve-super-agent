import { eveChannel } from "eve/channels/eve";
import { localDev, vercelOidc } from "eve/channels/auth";

// Fail closed: in production only Vercel OIDC callers get in. localDev() works on `eve dev` only.
// The app's own sign-in (Better Auth, task T-12) becomes an AuthFn here, with the tenant on the
// principal, before any tenant data is reachable (tasks T-13 and T-14).
export default eveChannel({
  auth: [vercelOidc(), localDev()],
});
