import assert from "node:assert/strict";
import { applyButtonTextColor, applyFieldValue, applyHref, moveButton } from "./fields";
import { htmlToInlineDoc, htmlToPlain, stripEditorLeak } from "./inline-html";
import { emailStructureKey } from "./structure-key";
import { moveBlock } from "./block-order";
import { editorPreviewHtml } from "@/components/marketing/editor/preview-bridge";
import { compileEmailDocument } from "@/lib/marketing/render/compile";
import { inlineDocumentToHtml, inlineMarksToHtml } from "@/lib/marketing/render/inline";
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
  assert.match(editorView.html, /data-csc-field="subtitle"[^>]*data-csc-rich|data-csc-rich="1"[^>]*data-csc-field="subtitle"/);
  assert.match(editorView.html, /Add button/);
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
const coloredFooter = applyFieldValue(footer, "physicalAddress", '<span data-csc-color="#FF4FA3">We Are the Show</span>');
assert.match(String(coloredFooter.props.physicalAddress), /data-csc-color="#FF4FA3"/);
assert.equal(coloredFooter.props.showUnsubscribe, true);
const footerColorView = compile([coloredFooter], false);
assert.equal(footerColorView.ok, true);
if (footerColorView.ok) {
  assert.match(footerColorView.html, /We Are the Show/);
  assert.match(footerColorView.html, /data-csc-color="#FF4FA3"/);
  assert.match(footerColorView.html, /color:#FF4FA3/);
}
const coloredUnsubscribe = applyFieldValue(footer, "unsubscribeLabel", '<span data-csc-color="#FF4FA3">Unsubscribe</span>');
assert.match(String(coloredUnsubscribe.props.unsubscribeLabel), /data-csc-color="#FF4FA3"/);
assert.equal(coloredUnsubscribe.props.showUnsubscribe, true);
const emptiedUnsubscribe = applyFieldValue(footer, "unsubscribeLabel", "");
assert.equal(emptiedUnsubscribe.props.unsubscribeLabel, "Unsubscribe");
const linkedUnsubscribe = applyFieldValue(footer, "unsubscribeLabel", '<a href="https://example.com">Leave</a>');
assert.equal(String(linkedUnsubscribe.props.unsubscribeLabel).includes("<a "), false);
assert.match(String(linkedUnsubscribe.props.unsubscribeLabel), /Leave/);
const unsubscribeView = compile([coloredUnsubscribe], false);
assert.equal(unsubscribeView.ok, true);
if (unsubscribeView.ok) {
  assert.match(unsubscribeView.html, /data-csc-color="#FF4FA3"/);
  assert.match(unsubscribeView.html, /color:#FF4FA3/);
  assert.match(unsubscribeView.html, /\{\{unsubscribe_url\}\}/);
  assert.equal(unsubscribeView.html.includes("https://example.com"), false);
}
const unsubscribeEditor = compile([coloredUnsubscribe], true);
assert.equal(unsubscribeEditor.ok, true);
if (unsubscribeEditor.ok) {
  assert.match(unsubscribeEditor.html, /data-csc-field="unsubscribeLabel"/);
  assert.match(unsubscribeEditor.html, /data-csc-rich="1"/);
}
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

function paragraphNodes(value: ReturnType<typeof htmlToInlineDoc>) {
  const block = value.content[0];
  if (!block || block.type !== "paragraph") return [];
  return block.content ?? [];
}

const leaked = 'our cspan style="word-spacing: normal;">collective creativity.</span> Take a look';
assert.equal(stripEditorLeak(leaked), "our collective creativity. Take a look");
const leakedText = paragraphNodes(htmlToInlineDoc(`<p>${leaked}</p>`)).map((node) => node.text).join("");
assert.equal(leakedText, "our collective creativity. Take a look");
assert.equal(leakedText.includes("word-spacing"), false);

const linked = htmlToInlineDoc('<p>See <a href="https://example.com/2026">the site</a> <span style="color:#CFFF81">soon</span></p>');
const linkedNodes = paragraphNodes(linked);
assert.equal(linkedNodes.find((node) => node.text === "the site")?.marks?.[0]?.type, "link");
assert.equal(linkedNodes.find((node) => node.text === "soon")?.marks?.[0]?.type, "color");
assert.match(inlineMarksToHtml(linked, "#CFFF81", DEFAULT_EMAIL_TOKENS), /href="https:\/\/example.com\/2026"/);
assert.match(inlineMarksToHtml(linked, "#CFFF81", DEFAULT_EMAIL_TOKENS), /color:#CFFF81/);

const keptNodes = paragraphNodes(htmlToInlineDoc('<p>See <a href="https://example.com/2026">the site</a> <span style="word-spacing: normal;">live</span></p>'));
assert.equal(keptNodes.some((node) => node.marks?.some((mark) => mark.type === "link")), true);
assert.equal(keptNodes.some((node) => node.text.includes("word-spacing")), false);
const noisy = applyFieldValue(hero, "subtitle", '<span style="word-spacing: normal;">collective</span>');
assert.equal(noisy.props.subtitle, "collective");
const withLink = applyFieldValue(hero, "subtitle", '<a href="https://example.com/wrapped">wrapped</a>');
assert.match(String(withLink.props.subtitle), /href="https:\/\/example.com\/wrapped"/);
const linkedView = compile([withLink, footer], false);
assert.equal(linkedView.ok, true);
if (linkedView.ok) {
  assert.match(linkedView.html, /example.com\/wrapped/);
  assert.equal(linkedView.html.includes("cspan"), false);
}
const cleanedView = compile([noisy, footer], false);
assert.equal(cleanedView.ok, true);
if (cleanedView.ok) {
  assert.match(cleanedView.html, /collective/);
  assert.equal(cleanedView.html.includes("cspan"), false);
}

const raised = moveButton({ ...hero, props: { ...hero.props, subtitle: "Story", ctaLabel: "Go", ctaHref: "https://example.com" } }, -1);
assert.equal(raised.props.buttonAfter, "title");
const raisedView = compile([raised, footer], false);
assert.equal(raisedView.ok, true);
if (raisedView.ok) assert.ok(raisedView.html.indexOf("Go") < raisedView.html.indexOf("Story"));
const lowered = moveButton(raised, 1);
assert.equal(lowered.props.buttonAfter, "");

const browserLime = paragraphNodes(htmlToInlineDoc('<p>Thank you <span style="color: rgba(207, 255, 129, 1);">for sharing</span></p>'));
const sharing = browserLime.find((node) => node.text === "for sharing");
const sharingColor = sharing?.marks?.find((mark) => mark.type === "color");
assert.equal(sharingColor?.type, "color");
assert.equal(sharingColor && "color" in sharingColor.attrs ? sharingColor.attrs.color : "", "#CFFF81");
const lineColor = paragraphNodes(htmlToInlineDoc('<p style="color: rgb(207, 255, 129)">Hello</p>'));
assert.equal(lineColor[0]?.marks?.some((mark) => mark.type === "color" && mark.attrs && "color" in mark.attrs && mark.attrs.color === "#CFFF81"), true);
const roleColor = htmlToInlineDoc('<p data-csc-style="kicker" style="color:#CFFF81;font-size:12px">SHOW</p>');
const roleParagraph = roleColor.content[0];
assert.equal(roleParagraph && roleParagraph.type === "paragraph" ? roleParagraph.attrs?.style : "", "kicker");
assert.equal(paragraphNodes(roleColor).some((node) => node.marks?.some((mark) => mark.type === "color")), false);
const loose = paragraphNodes(htmlToInlineDoc('<span style="color: rgb(207 255 129)">Website</span><div>Thank you</div>'));
assert.equal(loose[0]?.text, "Website");
assert.equal(loose[0]?.marks?.some((mark) => mark.type === "color"), true);
const coloredLink = htmlToInlineDoc('<p><a href="https://example.com" style="color: rgb(255, 255, 255)">Website</a></p>');
const linkNode = paragraphNodes(coloredLink).find((node) => node.text === "Website");
assert.equal(linkNode?.marks?.some((mark) => mark.type === "link"), true);
assert.equal(linkNode?.marks?.some((mark) => mark.type === "color" && mark.attrs && "color" in mark.attrs && mark.attrs.color === "#ffffff"), true);
const savedPink = applyFieldValue(hero, "title", '<span data-csc-color="#FF4FA3">Wrapped</span>');
assert.match(String(savedPink.props.title), /data-csc-color="#FF4FA3"/);
const savedBlack = applyFieldValue(hero, "subtitle", '<span style="color: rgb(0, 0, 0)">Body</span>');
assert.match(String(savedBlack.props.subtitle), /data-csc-color="#000000"/);
const savedPin = applyFieldValue(hero, "subtitle", '<span data-csc-color="#000000" data-csc-pin="1">Body</span>');
assert.match(String(savedPin.props.subtitle), /data-csc-pin="1"/);
const savedColor = applyFieldValue(hero, "subtitle", '<span style="color: rgba(207, 255, 129, 1)">Website</span>');
assert.match(String(savedColor.props.subtitle), /data-csc-color="#CFFF81"/);
const colorView = compile([savedColor, footer], false);
assert.equal(colorView.ok, true);
if (colorView.ok) {
  assert.match(colorView.html, /color:#CFFF81/);
  assert.match(colorView.html, /Website/);
}
const nested = inlineMarksToHtml(
  htmlToInlineDoc('<span data-csc-color="#CFFF81"><span data-csc-color="#ffffff">Hi</span></span>'),
  "#CFFF81",
  DEFAULT_EMAIL_TOKENS
);
assert.match(nested, /color:#ffffff/);
assert.equal(nested.includes("#CFFF81"), false);
const bridge = editorPreviewHtml("<html><body></body></html>");
assert.equal(bridge.includes("foreColor"), false);
assert.match(bridge, /data-csc-color/);

const buttonSection: EmailSection = {
  id: "hero",
  type: "hero",
  spacing: "medium",
  background: "canvas",
  align: "left",
  hideOnMobile: false,
  props: { title: "Hi", ctaLabel: "Go", ctaHref: "https://example.com/go" },
};
const pinkButton = applyButtonTextColor(buttonSection, "#ff4fa3");
assert.equal(pinkButton.props.buttonTextColor, "#FF4FA3");
assert.notEqual(emailStructureKey([pinkButton]), emailStructureKey([buttonSection]));
assert.equal(applyButtonTextColor(buttonSection, "#123456"), buttonSection);

console.log("email editor field tests passed");
