import { flow } from "../../core/verifier/flows/helpers.ts";
import { demoOnly } from "../harbor-request/evidence.ts";
import { review } from "./records.ts";

demoOnly();
flow("Harbor supplement: reconcile scoped outgoing orders and alerts on a pending request", () => review());
