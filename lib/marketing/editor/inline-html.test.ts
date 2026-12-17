import assert from "node:assert/strict";
import { applyFieldValue, applyHref } from "./fields";
import { htmlToInlineDoc, htmlToPlain } from "./inline-html";
import { emailStructureKey } from "./structure-key";
import { moveBlock } from "./block-order";
import { compileEmailDocument } from "@/lib/marketing/render/compile";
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

console.log("email editor field tests passed");
