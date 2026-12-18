import { createSegment, listSegments } from "./segments";

const LIST_NAME = "Unsubscribed";

let ready = false;

/** Keep a named segment for people whose marketing subscription is unsubscribed. */
export async function ensureUnsubscriberList(): Promise<void> {
  if (ready) return;
  try {
    const segments = await listSegments();
    const existing = segments.find((segment) => segment.name.trim().toLowerCase() === LIST_NAME.toLowerCase());
    if (!existing) {
      await createSegment({
        name: LIST_NAME,
        description: "People who unsubscribed from the marketing list.",
        rules: [{ field: "status", op: "eq", value: "unsubscribed" }],
      });
    }
    ready = true;
  } catch {
    ready = false;
  }
}
