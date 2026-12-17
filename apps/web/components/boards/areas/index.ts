import type { BoardArea } from "../registry"
import { WORK } from "./work"

// One module per area of the inventory; each adds itself here.
export const BOARD_AREAS: readonly BoardArea[] = [WORK]
