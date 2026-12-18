import { defineEvalConfig } from "eve/evals";

import { recordingOn, recordReporter } from "./record.ts";

// Each run is recorded for the Evals page (H11) when a database is set; see record.ts.
export default defineEvalConfig({
  reporters: recordingOn() ? [recordReporter()] : [],
});
