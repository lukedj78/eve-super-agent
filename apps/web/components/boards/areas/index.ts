import type { BoardArea } from "../registry"
import { ADMIN } from "./admin"
import { BROWSER } from "./browser"
import { CHANNELS } from "./channels"
import { CHAT } from "./chat"
import { KNOWLEDGE } from "./knowledge"
import { MEMORY } from "./memory"
import { SETTINGS } from "./settings"
import { SUPPORT } from "./support"
import { VOICE } from "./voice"
import { WORK } from "./work"
import { WORKRUNS } from "./workruns"

// One module per area of the inventory; each adds itself here.
export const BOARD_AREAS: readonly BoardArea[] = [
  WORK,
  WORKRUNS,
  CHAT,
  VOICE,
  BROWSER,
  MEMORY,
  KNOWLEDGE,
  SETTINGS,
  ADMIN,
  CHANNELS,
  SUPPORT,
]
