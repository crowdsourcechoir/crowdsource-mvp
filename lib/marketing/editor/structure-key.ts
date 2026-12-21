import type { EmailSection } from "@/lib/marketing/document/types";

const COPY_KEYS = new Set([
  "eyebrow",
  "title",
  "subtitle",
  "heading",
  "text",
  "body",
  "afterText",
  "quote",
  "attribution",
  "leftHeading",
  "leftText",
  "rightHeading",
  "rightText",
  "label",
  "ctaLabel",
  "description",
  "venue",
  "date",
  "name",
  "role",
  "bio",
  "companyName",
  "physicalAddress",
  "unsubscribeLabel",
]);

function structureProps(props: Record<string, unknown>): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (COPY_KEYS.has(key)) continue;
    next[key] = value;
  }
  return next;
}

/** Changes that require a fresh compiled preview. Typed copy stays in the iframe. */
export function emailStructureKey(sections: EmailSection[]): string {
  return JSON.stringify(
    sections.map((section) => ({
      id: section.id,
      type: section.type,
      spacing: section.spacing,
      background: section.background,
      customBackground: section.customBackground ?? "",
      align: section.align,
      hideOnMobile: section.hideOnMobile,
      props: structureProps(section.props),
    }))
  );
}
