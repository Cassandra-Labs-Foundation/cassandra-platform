import { flow } from "../../core/verifier/flows/helpers.ts";
import { demoOnly } from "../harbor-request/evidence.ts";
import { review } from "./contacts.ts";

demoOnly();
flow("Harbor supplement: reconcile partner support and analyst referrals within the filed period", () => review());
