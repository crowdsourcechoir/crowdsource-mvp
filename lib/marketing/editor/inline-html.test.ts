import assert from "node:assert/strict";
import { applyFieldValue, applyHref } from "./fields";
import { htmlToInlineDoc, htmlToPlain } from "./inline-html";
import { emailStructureKey } from "./structure-key";
import { moveBlock } from "./block-order";
import { compileEmailDocument } from "@/lib/marketing/render/compile";
import { inlineDocumentToHtml } from "@/lib/marketing/render/inline";
import { DEFAULT_EMAIL_TOKENS } from "@/lib/marketing/render/tokens";
import type { EmailSection } from "@/lib/marketing/document/types";

const doc = htmlToInlineDoc("<p>Hello <strong>there</strong></p><ul><li>One</li></ul>");
assert.equal(doc.content[0]?.type, "paragraph");
assert.equal(doc.content[0] && "content" in doc.content[0] ? doc.content[0].content?.[0]?.text : "", "Hello ");
assert.equal(doc.content[0] && "content" in doc.content[0] ? doc.content[0].content?.[1]?.marks?.[0]?.type : "", "bold");
assert.equal(doc.content[1]?.type, "bulletList");
assert.equal(htmlToPlain("<p>Line</p><p>Next</p>"), "Line\n\nNext");

const section: EmailSection = {
  id: "text",
  type: "editorial_text",
  spacing: "medium",
  background: "canvas",
  align: "left",
  hideOnMobile: false,
  props: { heading: "Hello", text: "Old", body: { type: "doc", content: [] } },
};
const cleared = applyFieldValue(section, "heading", "Add heading");
assert.equal(cleared.props.heading, "");
const titled = applyFieldValue(section, "heading", "Tonight");
assert.equal(titled.props.heading, "Tonight");

const before = emailStructureKey([section]);
const typed = emailStructureKey([applyFieldValue(section, "heading", "Tonight")]);
const moved = emailStructureKey([{ ...section, align: "center" }]);
assert.equal(before, typed);
assert.notEqual(before, moved);

const footer: EmailSection = {
  id: "footer",
  type: "footer",
  spacing: "medium",
  background: "canvas",
  align: "left",
  hideOnMobile: false,
  props: { companyName: "Crowdsource Choir", physicalAddress: "Seattle", showUnsubscribe: true },
};
const hero: EmailSection = {
  id: "hero",
  type: "hero",
  spacing: "medium",
  background: "canvas",
  align: "left",
  hideOnMobile: false,
  props: { title: "Before", eyebrow: "", subtitle: "", ctaLabel: "", ctaHref: "" },
};
const story: EmailSection = {
  id: "story",
  type: "editorial_text",
  spacing: "medium",
  background: "canvas",
  align: "left",
  hideOnMobile: false,
  props: { heading: "", body: { type: "doc", content: [{ type: "paragraph" }] } },
};

function compile(sections: EmailSection[], annotate: boolean) {
  return compileEmailDocument({
    document: {
      schemaVersion: 1,
      designSystemId: "design",
      meta: { internalTitle: "Fixture" },
      personalization: { missingTokenBehavior: "fallback", fallbacks: { first_name: "friend" } },
      sections,
    },
    tokens: DEFAULT_EMAIL_TOKENS,
    previewText: "",
    companyName: "Crowdsource Choir",
    physicalAddress: "Seattle",
    eventsBySectionId: {},
    annotate,
  });
}

const editedHero = applyHref(applyFieldValue(hero, "title", "After"), "ctaHref", "https://example.com");
const editedStory = applyFieldValue(story, "body", "<p>A note from the room.</p>");
const ordered = moveBlock([editedHero, editedStory, footer], "story", 0);
assert.equal(ordered[0]?.id, "story");
const editorView = compile(ordered, true);
const delivered = compile(ordered, false);
assert.equal(editorView.ok, true);
assert.equal(delivered.ok, true);
if (editorView.ok && delivered.ok) {
  assert.match(editorView.html, /data-csc-field="title"/);
  assert.match(editorView.html, /csc-optional/);
  assert.equal(editorView.html.includes("<script"), false);
  assert.match(delivered.html, /After/);
  assert.match(delivered.html, /A note from the room/);
  assert.equal(delivered.html.includes("csc-edit"), false);
  assert.equal(delivered.html.includes("data-csc-field"), false);
  assert.equal(delivered.html.includes("Add eyebrow"), false);
  assert.match(delivered.html, /unsubscribe/i);
}
const renamedFooter = applyFieldValue(footer, "companyName", "Choir");
assert.equal(renamedFooter.props.showUnsubscribe, true);
const undone = moveBlock(ordered, "story", 2);
assert.equal(undone.map((item) => item.id).join(","), "hero,story,footer");

const styledDoc = htmlToInlineDoc('<p data-csc-style="title">Hello</p><p>Next</p>');
const styledParagraph = styledDoc.content[0];
assert.equal(styledParagraph && "attrs" in styledParagraph ? styledParagraph.attrs?.style : "", "title");
assert.equal("attrs" in (styledDoc.content[1] ?? {}) ? "unexpected" : "plain", "plain");
const styledHtml = inlineDocumentToHtml(styledDoc, DEFAULT_EMAIL_TOKENS.colors.link, DEFAULT_EMAIL_TOKENS);
assert.match(styledHtml, /data-csc-style="title"/);
assert.match(styledHtml, /font-size:40px/);
assert.match(styledHtml, /<p>Next<\/p>/);
const kept = applyFieldValue(story, "body", styledHtml);
const keptBody = kept.props.body as { content?: { attrs?: { style?: string } }[] };
assert.equal(keptBody.content?.[0]?.attrs?.style, "title");

const kickerHeading = {
  ...story,
  props: { ...story.props, heading: "Room", fieldStyles: { heading: "kicker" } },
};
const titledView = compile([kickerHeading, footer], false);
assert.equal(titledView.ok, true);
if (titledView.ok) {
  assert.match(titledView.html, /font-size:12px/);
  assert.match(titledView.html, /text-transform:uppercase|text-transform="uppercase"/);
}

console.log("email editor field tests passed");
