import type { EmailSection } from "@/lib/marketing/document/types";
import { normalizeButtonTextColor } from "@/lib/marketing/render/button-color";
import { htmlToInlineDoc, htmlToPlain, stripEditorLeak } from "@/lib/marketing/editor/inline-html";
import { inlineMarksToHtml } from "@/lib/marketing/render/inline";

const PLACEHOLDERS = new Set([
  "add eyebrow",
  "add title",
  "add subtitle",
  "add heading",
  "add statement",
  "add quote",
  "add attribution",
  "add text",
  "add story",
  "add invitation",
  "add name",
  "add role",
  "add bio",
  "add date",
  "add venue",
  "add description",
  "add button",
  "add company",
  "add physical address",
  "write your story here.",
]);

export function cleanFieldText(value: string): string {
  const trimmed = stripEditorLeak(value).replace(/\u00a0/g, " ").trim();
  if (PLACEHOLDERS.has(trimmed.toLowerCase())) return "";
  return trimmed;
}

const RICH_FIELDS = new Set(["body", "afterText"]);
const INLINE_FIELDS = new Set([
  "subtitle",
  "text",
  "leftText",
  "rightText",
  "bio",
  "description",
  "quote",
  "title",
  "heading",
  "eyebrow",
  "leftHeading",
  "rightHeading",
  "attribution",
  "unsubscribeLabel",
  "companyName",
  "physicalAddress",
]);

function hasFormatting(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const node = value as { type?: string; marks?: unknown[]; content?: unknown[] };
  if (node.type === "bulletList" || node.type === "orderedList") return true;
  if (Array.isArray(node.marks) && node.marks.length > 0) return true;
  if (Array.isArray(node.content)) return node.content.some((child) => hasFormatting(child));
  return false;
}

function storedInline(raw: string): string {
  const cleaned = stripEditorLeak(raw);
  const plain = cleanFieldText(htmlToPlain(cleaned));
  if (!plain) return "";
  const doc = htmlToInlineDoc(cleaned);
  if (!hasFormatting(doc)) return plain;
  return inlineMarksToHtml(doc, "#CFFF81");
}

const BUTTON_SLOTS: Record<string, string[]> = {
  hero: ["image", "eyebrow", "title", "subtitle"],
  image_story: ["heading", "text"],
  song_garden_invitation: ["image", "heading", "text"],
  event: ["image", "title", "date", "venue", "description"],
};

/** Move a section button one slot earlier or later. The last slot is stored as no override. */
export function moveButton(section: EmailSection, direction: -1 | 1): EmailSection {
  const slots = BUTTON_SLOTS[section.type];
  if (!slots) return section;
  const order = ["start", ...slots];
  const stored = typeof section.props.buttonAfter === "string" ? section.props.buttonAfter : "";
  const current = stored && order.includes(stored) ? stored : slots[slots.length - 1]!;
  const index = order.indexOf(current);
  const nextIndex = Math.min(order.length - 1, Math.max(0, index + direction));
  const next = order[nextIndex] ?? current;
  const buttonAfter = next === slots[slots.length - 1] ? "" : next;
  if (buttonAfter === stored) return section;
  return { ...section, props: { ...section.props, buttonAfter } };
}

export function applyFieldValue(section: EmailSection, field: string, raw: string): EmailSection {
  const value = RICH_FIELDS.has(field) || INLINE_FIELDS.has(field) ? raw : cleanFieldText(raw);
  if (field === "body" || field === "afterText") {
    const plain = cleanFieldText(htmlToPlain(raw));
    const doc = plain ? htmlToInlineDoc(raw) : { type: "doc", content: [{ type: "paragraph" }] };
    if (field === "afterText") return { ...section, props: { ...section.props, afterText: doc } };
    return {
      ...section,
      props: {
        ...section.props,
        text: "",
        body: doc,
      },
    };
  }
  if (field === "unsubscribeLabel") {
    const stored = storedInline(raw).replace(/<\/?a\b[^>]*>/gi, "");
    const plain = htmlToPlain(stored);
    return { ...section, props: { ...section.props, unsubscribeLabel: plain ? stored : "Unsubscribe", showUnsubscribe: true } };
  }
  if (field === "companyName" || field === "physicalAddress") {
    return { ...section, props: { ...section.props, [field]: storedInline(raw), showUnsubscribe: true } };
  }
  if (INLINE_FIELDS.has(field)) {
    return { ...section, props: { ...section.props, [field]: storedInline(raw) } };
  }
  return { ...section, props: { ...section.props, [field]: value } };
}

export function applyHref(section: EmailSection, field: string, href: string): EmailSection {
  return { ...section, props: { ...section.props, [field]: href.trim() } };
}

export function applyButtonTextColor(section: EmailSection, value: string): EmailSection {
  const color = normalizeButtonTextColor(value);
  if (!color || section.props.buttonTextColor === color) return section;
  return { ...section, props: { ...section.props, buttonTextColor: color } };
}

const HREF_FOR_LABEL: Record<string, string> = {
  ctaLabel: "ctaHref",
  label: "href",
  name: "href",
};

export function hrefFieldFor(field: string): string | null {
  return HREF_FOR_LABEL[field] ?? null;
}
