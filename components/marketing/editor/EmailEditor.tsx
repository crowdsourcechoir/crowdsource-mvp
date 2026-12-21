"use client";

import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import EmailImageField from "@/components/marketing/EmailImageField";
import Inspector from "@/components/marketing/editor/Inspector";
import { editorPreviewHtml } from "@/components/marketing/editor/preview-bridge";
import { insertBlock, moveBlock } from "@/lib/marketing/editor/block-order";
import { applyButtonTextColor, applyFieldValue, applyHref, hrefFieldFor, moveButton } from "@/lib/marketing/editor/fields";
import { BUTTON_TEXT_COLORS, storedButtonTextColor } from "@/lib/marketing/render/button-color";
import { duplicateSection, newSection, sectionLabel } from "@/lib/marketing/editor/sections";
import type { EmailSection, ImageRef, SectionType } from "@/lib/marketing/document/types";
import { LOGO_WIDTHS } from "@/lib/marketing/render/brand";
import { isTextStyleRole, textRoleCss, type TextStyleRole } from "@/lib/marketing/render/section";
import type { EmailDesignTokens } from "@/lib/marketing/render/tokens";

type EventOption = { id: string; title: string; slug: string; date: string; venue: string };
type LayoutBox = { id: string; top: number; height: number };
type PickerGroup = { title: string; items: { type: SectionType; label: string; hint: string }[] };

const TEXT_STYLES: { id: TextStyleRole; label: string }[] = [
  { id: "title", label: "Title" },
  { id: "heading", label: "Heading" },
  { id: "heading2", label: "Heading 2" },
  { id: "heading3", label: "Heading 3" },
  { id: "kicker", label: "Kicker" },
  { id: "line", label: "Line" },
  { id: "paragraph", label: "Paragraph" },
];

const GROUPS: PickerGroup[] = [
  {
    title: "Blocks",
    items: [
      { type: "editorial_text", label: "Text", hint: "Heading and paragraphs" },
      { type: "full_bleed_image", label: "Image", hint: "A wide photo" },
      { type: "cta", label: "Button", hint: "One action" },
      { type: "divider", label: "Divider", hint: "A thin line" },
      { type: "two_column", label: "Columns", hint: "Two text columns" },
    ],
  },
  {
    title: "Layouts",
    items: [
      { type: "hero", label: "Hero", hint: "Title, photo, and button" },
      { type: "image_story", label: "Story", hint: "Photo beside text" },
      { type: "pull_quote", label: "Quote", hint: "A pull quote" },
      { type: "event", label: "Event", hint: "A Bloom" },
      { type: "song_garden_invitation", label: "Song Garden", hint: "An invitation" },
      { type: "artist_feature", label: "Artist", hint: "Name, role, and photo" },
      { type: "gallery", label: "Gallery", hint: "Up to three photos" },
    ],
  },
  {
    title: "More",
    items: [
      { type: "large_statement", label: "Statement", hint: "One large line" },
      { type: "spacer", label: "Spacer", hint: "Empty vertical space" },
      { type: "footer", label: "Footer", hint: "Address and unsubscribe" },
    ],
  },
];

function isBox(value: unknown): value is LayoutBox {
  if (!value || typeof value !== "object") return false;
  const box = value as LayoutBox;
  return typeof box.id === "string" && Number.isFinite(box.top) && Number.isFinite(box.height) && box.height >= 0 && box.height < 20000;
}

function scrollParent(node: HTMLElement | null): HTMLElement | null {
  let current = node?.parentElement ?? null;
  while (current) {
    const style = getComputedStyle(current);
    if (/(auto|scroll)/.test(style.overflowY) && current.scrollHeight > current.clientHeight) return current;
    current = current.parentElement;
  }
  return null;
}

function dropIndexForY(y: number, boxes: { top: number; height: number }[]): number {
  for (let index = 0; index < boxes.length; index += 1) {
    const box = boxes[index];
    if (!box) continue;
    if (y < box.top + box.height / 2) return index;
  }
  return boxes.length;
}

function defaultTextRole(field: string): TextStyleRole {
  if (field === "title") return "title";
  if (field === "heading" || field === "name" || field === "leftHeading" || field === "rightHeading" || field === "quote") return "heading";
  if (field === "eyebrow" || field === "role" || field === "attribution") return "kicker";
  return "paragraph";
}

function storedTextRole(section: EmailSection | undefined, field: string): string {
  const styles = section?.props.fieldStyles;
  if (!styles || typeof styles !== "object" || Array.isArray(styles)) return "";
  const role = (styles as Record<string, unknown>)[field];
  return typeof role === "string" ? role : "";
}

function applyFieldStyle(section: EmailSection, field: string, role: string | undefined): EmailSection {
  if (!role || !isTextStyleRole(role) || field === "body") return section;
  const current = section.props.fieldStyles;
  const styles = current && typeof current === "object" && !Array.isArray(current) ? { ...(current as Record<string, unknown>) } : {};
  if (styles[field] === role) return section;
  styles[field] = role;
  return { ...section, props: { ...section.props, fieldStyles: styles } };
}

function imageOf(props: Record<string, unknown>): ImageRef | null {
  const image = props.image;
  if (!image || typeof image !== "object") return null;
  const record = image as ImageRef;
  return typeof record.url === "string" ? record : null;
}

function storedPhotoLink(section: EmailSection): string {
  const image = imageOf(section.props);
  if (typeof image?.href === "string" && image.href.trim()) return image.href;
  if (typeof section.props.photoHref === "string") return section.props.photoHref;
  if (section.type === "full_bleed_image" && typeof section.props.href === "string") return section.props.href;
  return "";
}

export default function EmailEditor({
  sections,
  tokens,
  events,
  previewHtml,
  mobile,
  previewMode,
  scheme,
  showSignature,
  showLogo,
  logoWidth,
  onChange,
  onEdit,
  onShowSignature,
  onSignatureHtml,
  onShowLogo,
  onLogoWidth,
  onUndo,
  onRedo,
}: {
  sections: EmailSection[];
  tokens: EmailDesignTokens;
  events: EventOption[];
  previewHtml: string;
  mobile: boolean;
  previewMode: boolean;
  scheme: "light" | "dark";
  showSignature: boolean;
  showLogo: boolean;
  logoWidth: number;
  onChange: (sections: EmailSection[]) => void;
  onEdit: (key: string, sections: EmailSection[]) => void;
  onShowSignature: (show: boolean) => void;
  onSignatureHtml: (html: string) => void;
  onShowLogo: (show: boolean) => void;
  onLogoWidth: (width: number) => void;
  onUndo: () => void;
  onRedo: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(sections[0]?.id ?? null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [pickerAt, setPickerAt] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [boxes, setBoxes] = useState<LayoutBox[]>([]);
  const [frameHeight, setFrameHeight] = useState(720);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [format, setFormat] = useState<{ sectionId: string; field: string } | null>(null);
  const [styleRole, setStyleRole] = useState("");
  const [textLink, setTextLink] = useState("");
  const [linkDraft, setLinkDraft] = useState(false);
  const [keepColor, setKeepColor] = useState(false);
  const [link, setLink] = useState<{ sectionId: string; field: string; href: string; label: string; x: number; y: number; width: number } | null>(null);
  const [buttonEdit, setButtonEdit] = useState<{ sectionId: string; field: string; href: string } | null>(null);
  const [imageEditor, setImageEditor] = useState<{ sectionId: string; index: number } | null>(null);
  const dragId = useRef<string | null>(null);
  const dropIndexRef = useRef<number | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const selected = sections.find((section) => section.id === selectedId) ?? null;
  const footerCount = sections.filter((section) => section.type === "footer").length;
  const width = mobile ? 375 : tokens.emailWidth;
  const placed = sections.flatMap((section) => {
    const box = boxes.find((item) => item.id === section.id);
    return box ? [{ ...box, type: section.type }] : [];
  });
  const signatureBox = showSignature ? boxes.find((box) => box.id === "signature") ?? null : null;
  const logoBox = showLogo ? boxes.find((box) => box.id === "logo") ?? null : null;
  const formatSection = format ? sections.find((section) => section.id === format.sectionId) : undefined;
  const shownRole = isTextStyleRole(styleRole)
    ? styleRole
    : isTextStyleRole(storedTextRole(formatSection, format?.field ?? ""))
      ? (storedTextRole(formatSection, format?.field ?? "") as TextStyleRole)
      : defaultTextRole(format?.field ?? "");

  useEffect(() => {
    setBoxes([]);
  }, [previewHtml]);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as {
        source?: string;
        type?: string;
        height?: number;
        boxes?: unknown;
        sectionId?: string;
        field?: string;
        text?: string;
        html?: string;
        href?: string | null;
        rich?: boolean;
        style?: string;
        index?: number;
        x?: number;
        y?: number;
        width?: number;
      };
      if (!data || data.source !== "csc-email-preview") return;
      if (data.type === "hover") {
        setHoveredId(data.sectionId || null);
        return;
      }
      if (data.type === "layout") {
        if (typeof data.height === "number" && data.height > 0) setFrameHeight(Math.min(data.height, 20000));
        if (Array.isArray(data.boxes)) setBoxes(data.boxes.filter(isBox));
        return;
      }
      if (data.type === "escape") {
        setLink(null);
        setLinkDraft(false);
        setButtonEdit(null);
        setPickerAt(null);
        setMoreOpen(false);
        return;
      }
      if (data.type === "style") {
        setStyleRole(data.style || "");
        return;
      }
      if (data.type === "undo") {
        onUndo();
        return;
      }
      if (data.type === "redo") {
        onRedo();
        return;
      }
      if (data.type === "image" && data.sectionId) {
        setSelectedId(data.sectionId);
        setImageEditor({ sectionId: data.sectionId, index: data.index ?? 0 });
        setLink(null);
        setButtonEdit(null);
        return;
      }
      if (!data.sectionId) return;
      setSelectedId(data.sectionId);
      if (data.type === "select") {
        setMoreOpen(false);
        setPickerAt(null);
        if (!data.field) {
          setFormat(null);
          setLink(null);
          setButtonEdit(null);
        }
      }
      if (data.type === "select" && data.field) {
        const buttonField = data.field === "ctaLabel" || data.field === "label";
        const hrefField = hrefFieldFor(data.field);
        if (buttonField) {
          const section = sections.find((item) => item.id === data.sectionId);
          const href = hrefField && section ? String(section.props[hrefField] ?? data.href ?? "") : String(data.href ?? "");
          setButtonEdit({ sectionId: data.sectionId, field: hrefField ?? data.field, href });
          setFormat(null);
          setLink(null);
          setLinkDraft(false);
        } else {
          setButtonEdit(null);
          if (hrefField || data.href != null) {
            const section = sections.find((item) => item.id === data.sectionId);
            const href = hrefField && section ? String(section.props[hrefField] ?? data.href ?? "") : String(data.href ?? "");
            const frame = iframeRef.current?.getBoundingClientRect();
            setLink({
              sectionId: data.sectionId,
              field: hrefField ?? data.field,
              href,
              label: data.field,
              x: (frame?.left ?? 8) + (typeof data.x === "number" ? data.x : 8),
              y: (frame?.top ?? 8) + (typeof data.y === "number" ? data.y : 8),
              width: typeof data.width === "number" ? data.width : 0,
            });
          } else setLink(null);
          if (data.field === "unsubscribeLabel") setLink(null);
          setFormat(data.field === "image" ? null : { sectionId: data.sectionId, field: data.field });
          setStyleRole(data.style || "");
          setLinkDraft(false);
        }
      }
      if ((data.type === "input" || data.type === "commit") && data.field) {
        const raw = data.rich || data.field === "body" || data.field === "text" || data.field === "bio" || data.field === "unsubscribeLabel" || data.field === "companyName" || data.field === "physicalAddress" || data.field === "signature" ? data.html || data.text || "" : data.text || "";
        if (data.field === "signature") {
          onSignatureHtml(raw);
          return;
        }
        const next = sections.map((section) =>
          section.id === data.sectionId ? applyFieldStyle(applyFieldValue(section, data.field!, raw), data.field!, data.style) : section
        );
        onEdit(`${data.sectionId}:${data.field}`, next);
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onEdit, onRedo, onSignatureHtml, onUndo, sections]);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-editor-menu]")) return;
      setMoreOpen(false);
      setPickerAt(null);
    }
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && (target.closest("input, textarea, select") || target.isContentEditable)) return;
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) onRedo();
        else onUndo();
        return;
      }
      if (!selectedId || previewMode) return;
      if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
        event.preventDefault();
        moveSelected(event.key === "ArrowUp" ? -1 : 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function tellFrame(message: Record<string, unknown>) {
    iframeRef.current?.contentWindow?.postMessage({ source: "csc-email-editor", ...message }, "*");
  }

  useEffect(() => {
    if (previewMode) return;
    tellFrame({ type: "select", id: selectedId });
  }, [previewHtml, previewMode, selectedId]);

  function updateSelected(next: EmailSection) {
    onChange(sections.map((section) => (section.id === next.id ? next : section)));
  }

  function moveSelected(direction: -1 | 1) {
    if (!selectedId) return;
    const index = sections.findIndex((section) => section.id === selectedId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= sections.length) return;
    const next = sections.slice();
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(target, 0, item);
    onChange(next);
  }

  function insert(type: SectionType, index: number) {
    const created = newSection(type);
    onChange(insertBlock(sections, created, index));
    setSelectedId(created.id);
    setPickerAt(null);
    setSettingsOpen(false);
  }

  function markDrop(index: number) {
    dropIndexRef.current = index;
    setDropIndex((current) => (current === index ? current : index));
  }

  function clearDrag() {
    dragId.current = null;
    dropIndexRef.current = null;
    setDragging(false);
    setDropIndex(null);
  }

  function dropAt(index: number) {
    const id = dragId.current;
    clearDrag();
    if (!id) return;
    onChange(moveBlock(sections, id, index));
  }

  function beginDrag(event: DragEvent, id: string) {
    dragId.current = id;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
    window.requestAnimationFrame(() => setDragging(true));
  }

  function indexFromEvent(event: DragEvent<HTMLElement>): number {
    const frame = frameRef.current;
    if (!frame || placed.length === 0) return sections.length;
    const y = event.clientY - frame.getBoundingClientRect().top;
    return dropIndexForY(y, placed);
  }

  function autoScroll(clientY: number) {
    const edge = 80;
    const scroller = scrollParent(frameRef.current) ?? document.scrollingElement;
    if (!scroller) return;
    const top = scroller instanceof HTMLElement ? scroller.getBoundingClientRect().top : 0;
    const bottom = scroller instanceof HTMLElement ? scroller.getBoundingClientRect().bottom : window.innerHeight;
    if (clientY < top + edge) scroller.scrollTop -= 18;
    else if (clientY > bottom - edge) scroller.scrollTop += 18;
  }

  const barTop =
    dropIndex == null
      ? null
      : placed.length === 0
        ? 24
        : dropIndex <= 0
          ? Math.max(0, (placed[0]?.top ?? 0) - 2)
          : dropIndex >= placed.length
            ? (placed[placed.length - 1]?.top ?? 0) + (placed[placed.length - 1]?.height ?? 0) - 2
            : (placed[dropIndex]?.top ?? 0) - 2;

  const imageSection = imageEditor ? sections.find((section) => section.id === imageEditor.sectionId) ?? null : null;

  function applyStyle(role: string) {
    if (!format || !isTextStyleRole(role)) return;
    setStyleRole(role);
    setMoreOpen(false);
    setPickerAt(null);
    tellFrame({ type: "command", name: "style", value: role, css: textRoleCss(role, tokens) });
  }

  function applyColor(value: string) {
    tellFrame({ type: "command", name: "color", value: value === "default" ? "" : value, pin: keepColor && value !== "default" });
  }

  function shiftButton(direction: -1 | 1) {
    if (!buttonEdit) return;
    const section = sections.find((item) => item.id === buttonEdit.sectionId);
    if (!section) return;
    if (section.type === "cta") {
      moveSelected(direction);
      return;
    }
    const next = moveButton(section, direction);
    if (next === section) return;
    onChange(sections.map((item) => (item.id === section.id ? next : item)));
  }

  function applyButtonHref(href: string) {
    if (!buttonEdit) return;
    const next = href.trim();
    if (next === buttonEdit.href) return;
    onChange(sections.map((section) => (section.id === buttonEdit.sectionId ? applyHref(section, buttonEdit.field, next) : section)));
    setButtonEdit({ ...buttonEdit, href: next });
  }

  function applyButtonColor(color: string) {
    if (!buttonEdit) return;
    const section = sections.find((item) => item.id === buttonEdit.sectionId);
    if (!section) return;
    const next = applyButtonTextColor(section, color);
    if (next === section) return;
    onChange(sections.map((item) => (item.id === section.id ? next : item)));
  }

  return (
    <div className="relative rounded-md bg-[#1c1c1c] py-6 pl-48 pr-6">
      <div
        ref={frameRef}
        data-email-preview
        className="relative mx-auto bg-black shadow-[0_0_0_1px_rgba(255,255,255,0.28)]"
        style={{ width, height: previewHtml ? frameHeight : 480 }}
        onDragOver={(event) => {
          if (previewMode) return;
          event.preventDefault();
          autoScroll(event.clientY);
          markDrop(indexFromEvent(event));
        }}
        onDrop={(event) => {
          if (previewMode) return;
          event.preventDefault();
          dropAt(indexFromEvent(event));
        }}
      >
        {previewHtml ? (
          <iframe
            ref={iframeRef}
            title="Email"
            srcDoc={editorPreviewHtml(previewHtml, !previewMode, scheme)}
            sandbox="allow-scripts"
            className="block h-full w-full border-0 bg-black"
            onLoad={() => {
              if (!previewMode) tellFrame({ type: "select", id: selectedId });
            }}
          />
        ) : (
          <p className="px-6 pt-16 text-center text-sm text-white/60">The email appears here.</p>
        )}
        {previewMode ? null : (
          <div className="pointer-events-none absolute inset-0">
            {placed.map((box) => {
              const sectionIndex = sections.findIndex((section) => section.id === box.id);
              const active = selectedId === box.id;
              return (
                <div key={box.id} className="absolute inset-x-0" style={{ top: box.top, height: box.height }}>
                  <div
                    className={`pointer-events-none absolute -inset-px ${active ? "shadow-[0_0_0_1px_var(--csc-accent)]" : ""}`}
                  />
                  {active ? (
                    <SectionBar
                      label={sectionLabel(box.type)}
                      above={box.top >= 40}
                      spacing={sections[sectionIndex]?.spacing ?? "medium"}
                      menuOpen={moreOpen}
                      canDelete={!(box.type === "footer" && footerCount <= 1)}
                      onDragStart={(event) => beginDrag(event, box.id)}
                      onDragEnd={() => {
                        const index = dropIndexRef.current;
                        if (index == null) clearDrag();
                        else dropAt(index);
                      }}
                      onToggleMenu={() => setMoreOpen((open) => !open)}
                      onMove={moveSelected}
                      onDuplicate={() => {
                        const source = sections[sectionIndex];
                        if (!source) return;
                        const copy = duplicateSection(source);
                        onChange(insertBlock(sections, copy, sectionIndex + 1));
                        setSelectedId(copy.id);
                        setMoreOpen(false);
                      }}
                      onSettings={() => {
                        setSettingsOpen(true);
                        setMoreOpen(false);
                      }}
                      onDelete={() => {
                        const next = sections.filter((section) => section.id !== box.id);
                        onChange(next);
                        setSelectedId(next[Math.max(0, sectionIndex - 1)]?.id ?? null);
                        setMoreOpen(false);
                      }}
                      onSpacing={(spacing) => {
                        const source = sections[sectionIndex];
                        if (!source) return;
                        updateSelected({ ...source, spacing });
                      }}
                      tools={
                        buttonEdit?.sectionId === box.id ? (
                          <ButtonBar
                            key={`${buttonEdit.sectionId}:${buttonEdit.href}`}
                            href={buttonEdit.href}
                            color={storedButtonTextColor(sections.find((section) => section.id === buttonEdit.sectionId)?.props ?? {})}
                            onHref={applyButtonHref}
                            onColor={applyButtonColor}
                            onMove={shiftButton}
                          />
                        ) : format?.sectionId === box.id ? (
                          <TextTools
                            role={shownRole}
                            linkOpen={linkDraft}
                            linkValue={textLink}
                            colors={tokens.colors}
                            onStyle={applyStyle}
                            onColor={applyColor}
                            keepColor={keepColor}
                            onKeepColor={() => {
                              const next = !keepColor;
                              setKeepColor(next);
                              tellFrame({ type: "command", name: "keep", pin: next });
                            }}
                            headingEmpty={(() => {
                              const section = sections.find((item) => item.id === box.id);
                              return Boolean(section && "heading" in section.props && !String(section.props.heading ?? "").trim());
                            })()}
                            onHeading={() => tellFrame({ type: "focus", id: box.id, field: "heading" })}
                            onCommand={(name, href) => tellFrame(href ? { type: "command", name, href } : { type: "command", name })}
                            onToggleLink={() => setLinkDraft((open) => !open)}
                            onLinkValue={setTextLink}
                            onCloseLink={() => setLinkDraft(false)}
                          />
                        ) : null
                      }
                    />
                  ) : (
                    <div className={`pointer-events-auto absolute -left-11 top-0 ${hoveredId === box.id ? "opacity-100" : "opacity-0"}`}>
                      <DragHandle
                        label={sectionLabel(box.type)}
                        onDragStart={(event) => beginDrag(event, box.id)}
                        onDragEnd={() => {
                          const index = dropIndexRef.current;
                          if (index == null) clearDrag();
                          else dropAt(index);
                        }}
                      />
                    </div>
                  )}
                  <AddSlot
                    index={sectionIndex}
                    revealed={active || hoveredId === box.id || sections[sectionIndex - 1]?.id === selectedId || sections[sectionIndex - 1]?.id === hoveredId}
                    open={pickerAt === sectionIndex}
                    onOpen={() => setPickerAt(pickerAt === sectionIndex ? null : sectionIndex)}
                    onInsert={(type) => insert(type, sectionIndex)}
                  />
                </div>
              );
            })}
            {logoBox ? (
              <div className="absolute inset-x-0" style={{ top: logoBox.top, height: Math.max(logoBox.height, 28) }}>
                {selectedId === "logo" ? <div className="pointer-events-none absolute -inset-px shadow-[0_0_0_1px_var(--csc-accent)]" /> : null}
                {selectedId === "logo" ? (
                  <div data-editor-menu className="pointer-events-auto absolute z-20 flex flex-col items-end gap-1" style={{ top: 0, right: "100%", marginRight: 8 }}>
                    <div className="flex rounded-md border border-white/15 bg-[#1c1c1c] p-0.5" role="group" aria-label="Logo size">
                      {LOGO_WIDTHS.map((size) => (
                        <button
                          key={size}
                          type="button"
                          aria-pressed={logoWidth === size}
                          title={`${size}px logo`}
                          className={`px-1.5 py-0.5 text-xs ${logoWidth === size ? "text-[var(--csc-accent)]" : "text-white/55"}`}
                          onClick={() => onLogoWidth(size)}
                        >
                          {size === 120 ? "S" : size === 180 ? "M" : size === 220 ? "L" : "XL"}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="rounded-md border border-white/15 bg-[#1c1c1c] px-2 py-1 text-xs text-white"
                      onClick={() => {
                        onShowLogo(false);
                        setSelectedId(sections[0]?.id ?? null);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
            {!showLogo ? (
              <button
                type="button"
                data-editor-menu
                className="pointer-events-auto absolute z-20 rounded-md border border-white/15 bg-[#1c1c1c] px-2 py-1 text-xs text-white"
                style={{ top: 8, right: "100%", marginRight: 8 }}
                onClick={() => onShowLogo(true)}
              >
                Add logo
              </button>
            ) : null}
            {signatureBox ? (
              <div className="absolute inset-x-0" style={{ top: signatureBox.top, height: Math.max(signatureBox.height, 28) }}>
                {selectedId === "signature" ? (
                  <div className="pointer-events-none absolute -inset-px shadow-[0_0_0_1px_var(--csc-accent)]" />
                ) : null}
                <button
                  type="button"
                  data-editor-menu
                  className="pointer-events-auto absolute right-0 z-40 -top-8 rounded-md border border-white/15 bg-[#1c1c1c] px-2 py-1 text-xs text-white"
                  onClick={() => {
                    onShowSignature(false);
                    setSelectedId(sections[sections.length - 1]?.id ?? null);
                    setMoreOpen(false);
                    setPickerAt(null);
                  }}
                >
                  Delete signature
                </button>
              </div>
            ) : null}
            {dragging ? <div className="pointer-events-auto absolute inset-0 z-20" /> : null}
            {dragging && barTop != null ? (
              <div className="pointer-events-none absolute inset-x-4 z-30 h-0.5 bg-[var(--csc-accent)]" style={{ top: barTop }} />
            ) : null}
          </div>
        )}
      </div>
      {previewMode ? null : (
        <div data-editor-menu className="mx-auto mt-3 flex justify-center" style={{ width }}>
          <button type="button" className="text-sm text-[var(--csc-accent)]" onClick={() => setPickerAt(pickerAt === sections.length ? null : sections.length)}>
            + Add section
          </button>
        </div>
      )}
      {pickerAt === sections.length ? (
        <div className="mx-auto mt-2" style={{ width }}>
          <SectionPicker onInsert={(type) => insert(type, sections.length)} />
        </div>
      ) : null}
      {link && !previewMode ? (
        <LinkPopover
          link={link}
          onCancel={() => setLink(null)}
          onApply={(href) => {
            onChange(sections.map((section) => (section.id === link.sectionId ? applyHref(section, link.field, href) : section)));
            setLink(null);
          }}
        />
      ) : null}
      {settingsOpen && selected && !previewMode ? (
        <aside className="mx-auto mt-4 rounded-md border border-white/15 p-4" style={{ width }}>
          <p className="mb-3 text-sm text-white/70">{sectionLabel(selected.type)} settings</p>
          <Inspector
            section={selected}
            events={events}
            onlyFooter={footerCount <= 1}
            showActions={false}
            showMedia={selected.type === "gallery"}
            onChange={updateSelected}
            onDuplicate={() => undefined}
            onRemove={() => undefined}
          />
        </aside>
      ) : null}
      {imageSection && imageEditor ? (
        <ImageDialog
          section={imageSection}
          index={imageEditor.index}
          onClose={() => setImageEditor(null)}
          onChange={updateSelected}
        />
      ) : null}
    </div>
  );
}

function DragHandle({
  label,
  onDragStart,
  onDragEnd,
}: {
  label: string;
  onDragStart: (event: DragEvent<HTMLButtonElement>) => void;
  onDragEnd: () => void;
}) {
  return (
    <button
      type="button"
      draggable
      aria-label={`Drag ${label}`}
      title="Drag to move"
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className="flex h-7 w-7 cursor-grab items-center justify-center rounded-md border border-white/20 bg-[#1c1c1c] text-xs text-white active:cursor-grabbing"
    >
      ::
    </button>
  );
}

const SPACING_PRESETS = [
  { id: "small", label: "S" },
  { id: "medium", label: "M" },
  { id: "large", label: "L" },
  { id: "xl", label: "XL" },
] as const;

function SectionBar({
  label,
  above,
  spacing,
  menuOpen,
  canDelete,
  onDragStart,
  onDragEnd,
  onToggleMenu,
  onMove,
  onDuplicate,
  onSettings,
  onDelete,
  onSpacing,
  tools,
}: {
  label: string;
  above: boolean;
  spacing: EmailSection["spacing"];
  menuOpen: boolean;
  canDelete: boolean;
  onDragStart: (event: DragEvent<HTMLButtonElement>) => void;
  onDragEnd: () => void;
  onToggleMenu: () => void;
  onMove: (direction: -1 | 1) => void;
  onDuplicate: () => void;
  onSettings: () => void;
  onDelete: () => void;
  onSpacing: (spacing: EmailSection["spacing"]) => void;
  tools?: ReactNode;
}) {
  return (
    <div data-editor-menu className="pointer-events-auto absolute z-20 flex w-44 flex-col items-end gap-1" style={{ top: above ? 0 : 8, right: "100%", marginRight: 8 }}>
      <div className="relative flex items-center gap-1">
      <DragHandle label={label} onDragStart={onDragStart} onDragEnd={onDragEnd} />
      <div className="flex rounded-md border border-white/15 bg-[#1c1c1c] p-0.5" role="group" aria-label="Section padding">
        {SPACING_PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={spacing === item.id}
            title={`${item.label === "S" ? "Small" : item.label === "M" ? "Medium" : item.label === "L" ? "Large" : "Extra large"} padding`}
            className={`px-1.5 py-0.5 text-xs ${spacing === item.id ? "text-[var(--csc-accent)]" : "text-white/55"}`}
            onClick={() => onSpacing(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <button type="button" aria-label={`${label} actions`} title={label} aria-expanded={menuOpen} className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-[#1c1c1c] text-white" onClick={onToggleMenu}>
        ···
      </button>
      {menuOpen ? (
        <div className="absolute right-0 top-9 z-40 w-36 rounded-md border border-white/15 bg-[#1c1c1c] py-1 text-sm shadow-lg">
          <MenuItem label="Move up" onClick={() => onMove(-1)} />
          <MenuItem label="Move down" onClick={() => onMove(1)} />
          <MenuItem label="Duplicate" onClick={onDuplicate} />
          <MenuItem label="Settings" onClick={onSettings} />
          <MenuItem label="Delete" onClick={onDelete} disabled={!canDelete} />
        </div>
      ) : null}
      </div>
      {tools}
    </div>
  );
}

function MenuItem({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} className="block w-full px-3 py-1.5 text-left text-white/80 hover:bg-white/10 disabled:opacity-40" onClick={onClick}>
      {label}
    </button>
  );
}

function LinkPopover({
  link,
  onApply,
  onCancel,
}: {
  link: { href: string; x: number; y: number; width: number };
  onApply: (href: string) => void;
  onCancel: () => void;
}) {
  const [href, setHref] = useState(link.href);
  const done = useRef(false);
  const left = Math.max(8, Math.min(link.x + link.width + 8, window.innerWidth - 280));
  const top = Math.max(8, Math.min(link.y, window.innerHeight - 52));
  function commit(next: string) {
    if (done.current) return;
    done.current = true;
    const value = next.trim();
    if (value === link.href) onCancel();
    else onApply(value);
  }
  return (
    <form
      className="fixed z-40 flex items-center gap-2 rounded-md border border-white/15 bg-[#1c1c1c] px-2 py-1.5 text-sm shadow-lg"
      style={{ left, top }}
      onSubmit={(event) => {
        event.preventDefault();
        commit(href);
      }}
    >
      <input
        autoFocus
        aria-label="Link destination"
        value={href}
        placeholder="https://"
        onChange={(event) => setHref(event.target.value)}
        onBlur={() => commit(href)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          done.current = true;
          onCancel();
        }}
        className="w-52 bg-transparent text-white outline-none"
      />
      {href.trim() ? (
        <a className="text-[var(--csc-accent)]" href={href.trim()} target="_blank" rel="noreferrer" onMouseDown={(event) => event.preventDefault()}>
          Open
        </a>
      ) : null}
    </form>
  );
}

function AddSlot({
  index,
  revealed,
  open,
  onOpen,
  onInsert,
}: {
  index: number;
  revealed: boolean;
  open: boolean;
  onOpen: () => void;
  onInsert: (type: SectionType) => void;
}) {
  return (
    <div data-editor-menu className={`pointer-events-auto absolute inset-x-0 -top-4 z-10 flex h-8 items-center justify-center ${revealed || open ? "opacity-100" : "opacity-0 hover:opacity-100 focus-within:opacity-100"}`}>
      <button type="button" aria-label={`Add section before ${index + 1}`} title="Add section" className="flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-[#1c1c1c] text-sm text-white/80 hover:text-[var(--csc-accent)]" onClick={onOpen}>
        +
      </button>
      {open ? (
        <div className="absolute top-6 z-20 w-80">
          <SectionPicker onInsert={onInsert} />
        </div>
      ) : null}
    </div>
  );
}

function SectionSketch({ type }: { type: SectionType }) {
  const bar = "h-1 rounded-sm bg-white/25";
  const line = "h-1 rounded-sm bg-white/15";
  const photo = "rounded-sm bg-white/20";
  const button = "h-2 w-8 rounded-sm bg-[var(--csc-accent)]";
  if (type === "full_bleed_image" || type === "gallery") {
    return (
      <span className={`grid h-10 gap-1 ${type === "gallery" ? "grid-cols-3" : "grid-cols-1"}`}>
        <span className={photo} />
        {type === "gallery" ? (
          <>
            <span className={photo} />
            <span className={photo} />
          </>
        ) : null}
      </span>
    );
  }
  if (type === "divider") return <span className="flex h-10 items-center"><span className="h-px w-full bg-white/40" /></span>;
  if (type === "spacer") return <span className="block h-10" />;
  if (type === "cta") return <span className="flex h-10 items-center"><span className={button} /></span>;
  if (type === "two_column") {
    return (
      <span className="grid h-10 grid-cols-2 gap-1">
        <span className="space-y-1"><span className={`block ${bar}`} /><span className={`block ${line}`} /></span>
        <span className="space-y-1"><span className={`block ${bar}`} /><span className={`block ${line}`} /></span>
      </span>
    );
  }
  if (type === "image_story" || type === "artist_feature") {
    return (
      <span className="grid h-10 grid-cols-[1.2fr_1fr] gap-1">
        <span className={type === "artist_feature" ? "h-6 w-6 rounded-full bg-white/20" : photo} />
        <span className="space-y-1"><span className={`block ${bar}`} /><span className={`block ${line}`} /></span>
      </span>
    );
  }
  return (
    <span className="flex h-10 flex-col justify-center gap-1">
      <span className={`block w-4/5 ${bar}`} />
      {type === "large_statement" ? null : <span className={`block w-full ${line}`} />}
      {type === "hero" || type === "song_garden_invitation" || type === "event" ? <span className={button} /> : null}
    </span>
  );
}

function SectionPicker({ onInsert }: { onInsert: (type: SectionType) => void }) {
  return (
    <div className="max-h-80 overflow-auto rounded-md border border-white/15 bg-black p-3 text-left shadow-xl">
      {GROUPS.map((group) => (
        <div key={group.title} className="mb-3 last:mb-0">
          <p className="mb-1 text-xs text-white/45">{group.title}</p>
          <div className="grid grid-cols-2 gap-1">
            {group.items.map((item) => (
              <button
                key={item.type}
                type="button"
                onClick={() => onInsert(item.type)}
                className="rounded-md border border-white/10 px-2 py-1.5 text-left hover:border-[var(--csc-accent)]"
              >
                <SectionSketch type={item.type} />
                <span className="mt-1 block text-sm text-white">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function ButtonBar({
  href,
  color,
  onHref,
  onColor,
  onMove,
}: {
  href: string;
  color: string | null;
  onHref: (href: string) => void;
  onColor: (color: string) => void;
  onMove: (direction: -1 | 1) => void;
}) {
  const [value, setValue] = useState(href);
  return (
    <div
      data-editor-menu
      className="flex w-full flex-col gap-1 rounded-md border border-white/15 bg-black px-1.5 py-1"
      onMouseDown={(event) => {
        const target = event.target;
        if (target instanceof Element && target.closest("input")) return;
        event.preventDefault();
      }}
    >
      <input
        aria-label="Button link"
        value={value}
        placeholder="https://"
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => onHref(value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          onHref(value);
        }}
        className="w-full bg-transparent px-1 py-1 text-xs text-white outline-none"
      />
      <div className="flex flex-wrap items-center gap-1 px-1 py-0.5" role="group" aria-label="Button text color">
        {BUTTON_TEXT_COLORS.map((item) => {
          const selected = color?.toLowerCase() === item.hex.toLowerCase();
          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              aria-pressed={selected}
              title={item.label}
              onClick={() => onColor(item.hex)}
              className={`h-5 w-5 rounded-full border ${selected ? "border-white" : "border-white/30"}`}
              style={{ background: item.hex }}
            />
          );
        })}
      </div>
      <div className="flex">
        <ToolbarButton label="Move button up" onClick={() => onMove(-1)}>
          Up
        </ToolbarButton>
        <ToolbarButton label="Move button down" onClick={() => onMove(1)}>
          Down
        </ToolbarButton>
      </div>
    </div>
  );
}

function TextTools({
  role,
  linkOpen,
  linkValue,
  colors,
  headingEmpty,
  keepColor,
  onStyle,
  onColor,
  onKeepColor,
  onHeading,
  onCommand,
  onToggleLink,
  onLinkValue,
  onCloseLink,
}: {
  role: string;
  linkOpen: boolean;
  linkValue: string;
  colors: { ink: string; brand: string; muted: string };
  headingEmpty: boolean;
  keepColor: boolean;
  onStyle: (role: string) => void;
  onColor: (value: string) => void;
  onKeepColor: () => void;
  onHeading: () => void;
  onCommand: (name: string, href?: string) => void;
  onToggleLink: () => void;
  onLinkValue: (value: string) => void;
  onCloseLink: () => void;
}) {
  return (
    <div
      data-editor-menu
      className="flex w-full flex-col gap-1 rounded-md border border-white/15 bg-black px-1.5 py-1"
      onMouseDown={(event) => {
        const target = event.target;
        if (target instanceof Element && target.closest("select, input")) return;
        event.preventDefault();
      }}
    >
      <select
        aria-label="Text style"
        title="Recipients may see Impact or Courier New if a brand font is missing"
        value={role}
        onChange={(event) => onStyle(event.target.value)}
        className="rounded border border-white/15 bg-black px-1 py-0.5 text-[11px] text-white/80"
      >
        {TEXT_STYLES.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
      </select>
      <div className="flex flex-wrap">
        <ToolbarButton label="Bulleted list" onClick={() => onCommand("list")}>
          List
        </ToolbarButton>
        <ToolbarButton label="Bold" onClick={() => onCommand("bold")}>
          Bold
        </ToolbarButton>
        <ToolbarButton label="Italic" onClick={() => onCommand("italic")}>
          Italic
        </ToolbarButton>
      </div>
      {headingEmpty ? (
        <div className="flex">
          <ToolbarButton label="Add heading" onClick={onHeading}>
            Heading
          </ToolbarButton>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-1 px-1 py-0.5" role="group" aria-label="Text color">
        {[
          { label: "Lime", hex: "#CFFF81" },
          { label: "Purple", hex: "#6D28D9" },
          { label: "Pink", hex: "#FF4FA3" },
          { label: "Black", hex: "#000000" },
          { label: "White", hex: colors.ink },
          { label: "Muted", hex: colors.muted },
        ].map((item) => (
          <button
            key={item.label}
            type="button"
            aria-label={item.label}
            title={item.label}
            onClick={() => onColor(item.hex)}
            className="h-5 w-5 rounded-full border border-white/30"
            style={{ background: item.hex }}
          />
        ))}
        <ToolbarButton label="Default color" onClick={() => onColor("default")}>
          Default
        </ToolbarButton>
        <button
          type="button"
          aria-label="Keep color"
          aria-pressed={keepColor}
          title="Keep this color on black and white"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onKeepColor}
          className={`rounded-md px-2 py-1 ${keepColor ? "bg-white/15 text-white" : "text-white/80 hover:bg-white/10 hover:text-white"}`}
        >
          Keep
        </button>
        <ToolbarButton label="Link" onClick={onToggleLink}>
          Link
        </ToolbarButton>
      </div>
      {linkOpen ? (
        <input
          aria-label="Text link"
          value={linkValue}
          placeholder="https:// then Enter"
          onChange={(event) => onLinkValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              onCloseLink();
              return;
            }
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (!linkValue.trim()) onCommand("unlink");
            else onCommand("link", linkValue.trim());
            onCloseLink();
          }}
          className="w-full rounded-md border border-white/15 bg-transparent px-1 py-1 text-xs text-white"
        />
      ) : null}
    </div>
  );
}

function ToolbarButton({ label, onClick, children }: { label: string; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="rounded-md px-2 py-1 text-white/80 hover:bg-white/10 hover:text-white"
    >
      {children}
    </button>
  );
}

function ImageDialog({
  section,
  index,
  onClose,
  onChange,
}: {
  section: EmailSection;
  index: number;
  onClose: () => void;
  onChange: (section: EmailSection) => void;
}) {
  const gallery = section.type === "gallery";
  const images = Array.isArray(section.props.images) ? (section.props.images as ImageRef[]) : [];
  const image = gallery ? images[index] ?? null : imageOf(section.props);
  const link = gallery ? (typeof image?.href === "string" ? image.href : "") : storedPhotoLink(section);
  function write(next: ImageRef | null) {
    if (gallery) {
      const copy = images.slice();
      if (!next) copy.splice(index, 1);
      else copy[index] = next;
      onChange({ ...section, props: { ...section.props, images: copy.filter((item) => item?.url) } });
      return;
    }
    const props: Record<string, unknown> = { ...section.props, image: next, photoHref: next?.href ?? "" };
    if (section.type === "full_bleed_image") props.href = next?.href ?? null;
    onChange({ ...section, props });
  }
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-md border border-white/15 bg-black p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm text-white">Image</p>
          <button type="button" className="text-sm text-white/60" onClick={onClose}>
            Close
          </button>
        </div>
        <EmailImageField
          imageUrl={image?.url ?? ""}
          onChange={(next) => {
            if (!next.imageUrl) {
              write(null);
              return;
            }
            write({
              assetId: next.assetId,
              url: next.imageUrl,
              alt: next.alt || image?.alt || "",
              ratio: image?.ratio ?? "landscape",
              href: image?.href ?? null,
            });
          }}
        />
        <label className="mt-3 block text-sm text-white/70">
          Alt text
          <input
            value={image?.alt ?? ""}
            onChange={(event) => image && write({ ...image, alt: event.target.value })}
            className="mt-1 w-full rounded-md border border-white/15 bg-transparent px-2 py-1 text-white"
          />
        </label>
        <label className="mt-3 block text-sm text-white/70">
          Destination link
          <input
            value={link}
            onChange={(event) => image && write({ ...image, href: event.target.value })}
            placeholder="https://"
            className="mt-1 w-full rounded-md border border-white/15 bg-transparent px-2 py-1 text-white"
          />
        </label>
        <label className="mt-3 block text-sm text-white/70">
          Size
          <select
            value={image?.ratio ?? "landscape"}
            onChange={(event) => image && write({ ...image, ratio: event.target.value as ImageRef["ratio"] })}
            className="mt-1 w-full rounded-md border border-white/15 bg-black px-2 py-1 text-white"
          >
            <option value="landscape">Landscape</option>
            <option value="square">Square</option>
            <option value="portrait">Portrait</option>
          </select>
        </label>
        <details className="mt-3 text-sm text-white/60">
          <summary>Advanced image URL</summary>
          <input
            value={image?.url ?? ""}
            onChange={(event) =>
              write(
                event.target.value
                  ? { assetId: image?.assetId ?? null, url: event.target.value, alt: image?.alt ?? "", ratio: image?.ratio ?? "landscape", href: image?.href ?? null }
                  : null
              )
            }
            className="mt-2 w-full rounded-md border border-white/15 bg-transparent px-2 py-1 text-white"
          />
        </details>
      </div>
    </div>
  );
}
