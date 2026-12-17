import type { EmailSection } from "@/lib/marketing/document/types";
import { htmlToInlineDoc, htmlToPlain } from "@/lib/marketing/editor/inline-html";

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
  const trimmed = value.replace(/\u00a0/g, " ").trim();
  if (PLACEHOLDERS.has(trimmed.toLowerCase())) return "";
  return trimmed;
}

const RICH_FIELDS = new Set(["body"]);
const PLAIN_HTML_FIELDS = new Set(["text", "leftText", "rightText", "bio"]);

export function applyFieldValue(section: EmailSection, field: string, raw: string): EmailSection {
  const value = RICH_FIELDS.has(field) || PLAIN_HTML_FIELDS.has(field) ? raw : cleanFieldText(raw);
  if (field === "body") {
    const plain = cleanFieldText(htmlToPlain(raw));
    return {
      ...section,
      props: {
        ...section.props,
        text: "",
        body: plain ? htmlToInlineDoc(raw) : { type: "doc", content: [{ type: "paragraph" }] },
      },
    };
  }
  if (PLAIN_HTML_FIELDS.has(field)) {
    return { ...section, props: { ...section.props, [field]: cleanFieldText(htmlToPlain(raw)) } };
  }
  if (field === "companyName") {
    return { ...section, props: { ...section.props, companyName: value, showUnsubscribe: true } };
  }
  if (field === "physicalAddress") {
    return { ...section, props: { ...section.props, physicalAddress: value, showUnsubscribe: true } };
  }
  return { ...section, props: { ...section.props, [field]: value } };
}

export function applyHref(section: EmailSection, field: string, href: string): EmailSection {
  return { ...section, props: { ...section.props, [field]: href.trim() } };
}

const HREF_FOR_LABEL: Record<string, string> = {
  ctaLabel: "ctaHref",
  label: "href",
  name: "href",
};

export function hrefFieldFor(field: string): string | null {
  return HREF_FOR_LABEL[field] ?? null;
}
