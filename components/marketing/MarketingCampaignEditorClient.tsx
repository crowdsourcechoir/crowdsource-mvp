"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import EmailEditor from "@/components/marketing/editor/EmailEditor";
import { emailStructureKey } from "@/lib/marketing/editor/structure-key";
import type { EmailSection } from "@/lib/marketing/document/types";
import { DEFAULT_EMAIL_TOKENS, type EmailDesignTokens } from "@/lib/marketing/render/tokens";
import { normalizeMarketingEmail } from "@/lib/marketing/ids";
import { withSettingsIdentity } from "@/lib/marketing/settings-identity";
import type { MarketingCampaign, MarketingEmail, MarketingSegment, MarketingSettings } from "@/lib/marketing/types";

type EventOption = { id: string; title: string; slug: string; date: string; venue: string };
type TemplateOption = { id: string; name: string };
type SegmentOption = MarketingSegment & { counts?: { matched: number; sendable: number } };
type SaveState = "saved" | "saving" | "error" | "idle";

function withEditableBody(sections: EmailSection[]): EmailSection[] {
  return sections.map((section) => {
    if (section.type !== "editorial_text" || section.props.body) return section;
    const text = typeof section.props.text === "string" ? section.props.text : "";
    const paragraphs = text.split(/\n\n+/).filter(Boolean);
    return {
      ...section,
      props: {
        ...section.props,
        text: "",
        body: {
          type: "doc",
          content: (paragraphs.length ? paragraphs : [""]).map((paragraph) => ({
            type: "paragraph",
            content: paragraph ? [{ type: "text", text: paragraph }] : [],
          })),
        },
      },
    };
  });
}

function draftKey(input: {
  name: string;
  subject: string;
  previewText: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  segmentId: string;
  sections: EmailSection[];
  showSignature: boolean;
  signatureHtml: string;
  showLogo: boolean;
  logoWidth: number;
}): string {
  return JSON.stringify(input);
}

export default function MarketingCampaignEditorClient({ campaignId }: { campaignId: string }) {
  const [campaign, setCampaign] = useState<MarketingCampaign | null>(null);
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [designSystemId, setDesignSystemId] = useState("");
  const [email, setEmail] = useState<MarketingEmail | null>(null);
  const [sections, setSections] = useState<EmailSection[]>([]);
  const [showSignature, setShowSignature] = useState(true);
  const [signatureHtml, setSignatureHtml] = useState("");
  const [showLogo, setShowLogo] = useState(true);
  const [logoWidth, setLogoWidth] = useState(220);
  const [tokens, setTokens] = useState<EmailDesignTokens>(DEFAULT_EMAIL_TOKENS);
  const [segments, setSegments] = useState<SegmentOption[]>([]);
  const [settings, setSettings] = useState<MarketingSettings | null>(null);
  const [events, setEvents] = useState<EventOption[]>([]);
  const [templates, setTemplates] = useState<TemplateOption[]>([]);
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewNote, setPreviewNote] = useState<string | null>(null);
  const [previewEpoch, setPreviewEpoch] = useState(0);
  const [mobile, setMobile] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [scheme, setScheme] = useState<"dark" | "light">("dark");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [testOpen, setTestOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [testTo, setTestTo] = useState("");
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const previewRequest = useRef(0);
  const past = useRef<{ sections: EmailSection[]; showSignature: boolean; signatureHtml: string; showLogo: boolean; logoWidth: number }[]>([]);
  const future = useRef<{ sections: EmailSection[]; showSignature: boolean; signatureHtml: string; showLogo: boolean; logoWidth: number }[]>([]);
  const sectionsRef = useRef(sections);
  const showSignatureRef = useRef(showSignature);
  const signatureHtmlRef = useRef(signatureHtml);
  const showLogoRef = useRef(showLogo);
  const logoWidthRef = useRef(logoWidth);
  const gesture = useRef<string | null>(null);
  const savedKey = useRef("");
  const fromEmailRef = useRef("");
  const ready = useRef(false);
  sectionsRef.current = sections;
  showSignatureRef.current = showSignature;
  signatureHtmlRef.current = signatureHtml;
  showLogoRef.current = showLogo;
  logoWidthRef.current = logoWidth;

  const load = useCallback(async () => {
    const res = await fetch(`/api/marketing/campaigns/${campaignId}`, { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Failed to load campaign");
    const nextSections = withEditableBody(Array.isArray(data.document?.sections) ? data.document.sections : []);
    const nextShowSignature = data.document?.showSignature !== false;
    const nextSignatureHtml = typeof data.document?.signatureHtml === "string" ? data.document.signatureHtml : "";
    const nextShowLogo = data.document?.showLogo !== false;
    const nextLogoWidth = typeof data.document?.logoWidth === "number" ? data.document.logoWidth : 220;
    const loadedSettings = (data.settings ?? null) as MarketingSettings | null;
    const rawEmail = (data.emails?.[0] ?? null) as MarketingEmail | null;
    const nextEmail = rawEmail ? withSettingsIdentity(rawEmail, loadedSettings) : null;
    setCampaign(data.campaign);
    setDocumentId(typeof data.documentId === "string" ? data.documentId : null);
    setDesignSystemId(typeof data.document?.designSystemId === "string" ? data.document.designSystemId : "");
    setEmail(nextEmail);
    setSections(nextSections);
    setShowSignature(nextShowSignature);
    setSignatureHtml(nextSignatureHtml);
    setShowLogo(nextShowLogo);
    setLogoWidth(nextLogoWidth);
    setSegments(data.segments ?? []);
    setSettings(loadedSettings);
    fromEmailRef.current = nextEmail?.fromEmail || "";
    setTestTo((current) => current || fromEmailRef.current);
    savedKey.current = draftKey({
      name: data.campaign?.name ?? "",
      subject: nextEmail?.subject ?? "",
      previewText: nextEmail?.previewText ?? "",
      fromName: nextEmail?.fromName ?? "",
      fromEmail: nextEmail?.fromEmail ?? "",
      replyTo: nextEmail?.replyTo ?? "",
      segmentId: nextEmail?.segmentId ?? "",
      sections: nextSections,
      showSignature: nextShowSignature,
      signatureHtml: nextSignatureHtml,
      showLogo: nextShowLogo,
      logoWidth: nextLogoWidth,
    });
    ready.current = true;
    setSaveState("saved");
  }, [campaignId]);

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Failed to load"));
    fetch("/api/marketing/events", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setEvents(data.events ?? []))
      .catch(() => setEvents([]));
    fetch("/api/marketing/design", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.tokens) setTokens(data.tokens);
      })
      .catch(() => setTokens(DEFAULT_EMAIL_TOKENS));
    fetch("/api/marketing/templates", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setTemplates(data.templates ?? []))
      .catch(() => setTemplates([]));
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (typeof data.email === "string" && data.email.includes("@")) {
          const address = data.email;
          setTestTo((current) => (!current || current === fromEmailRef.current ? address : current));
        }
      })
      .catch(() => undefined);
    fetch("/api/marketing/segments", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.segments)) setSegments(data.segments);
      })
      .catch(() => undefined);
  }, [load]);

  const structureKey = useMemo(() => emailStructureKey(sections), [sections]);

  useEffect(() => {
    if (!documentId) return;
    const requestId = ++previewRequest.current;
    const timer = window.setTimeout(() => {
      fetch(`/api/marketing/documents/${documentId}/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sections: sectionsRef.current,
          previewText: email?.previewText ?? "",
          editor: !previewMode,
          showSignature,
          signatureHtml: signatureHtmlRef.current,
          showLogo,
          logoWidth,
          scheme,
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (requestId !== previewRequest.current) return;
          if (typeof data.html === "string" && data.html) {
            setPreviewHtml(data.html);
            setPreviewNote(null);
            return;
          }
          const errors = Array.isArray(data.errors) ? data.errors.filter((item: unknown) => typeof item === "string") : [];
          if (errors.length) setPreviewNote(errors.join(" "));
        })
        .catch(() => undefined);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [documentId, structureKey, previewEpoch, previewMode, email?.previewText, showSignature, showLogo, logoWidth, scheme]);

  const currentKey = campaign && email
    ? draftKey({
        name: campaign.name,
        subject: email.subject,
        previewText: email.previewText,
        fromName: email.fromName,
        fromEmail: email.fromEmail,
        replyTo: email.replyTo ?? "",
        segmentId: email.segmentId ?? "",
        sections,
        showSignature,
        signatureHtml,
        showLogo,
        logoWidth,
      })
    : "";

  const save = useCallback(
    async (key: string): Promise<string | null> => {
      if (!email || !campaign) return null;
      setSaveState("saving");
      setSaveError(null);
      try {
        const res = await fetch(`/api/marketing/campaigns/${campaignId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: campaign.name,
            emailId: email.id,
            subject: email.subject,
            previewText: email.previewText,
            fromName: email.fromName,
            fromEmail: email.fromEmail,
            replyTo: email.replyTo,
            segmentId: email.segmentId,
            sections,
            showSignature,
            signatureHtml,
            showLogo,
            logoWidth,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Save failed");
        if (key === currentKey) {
          savedKey.current = key;
          setSaveState("saved");
          if (typeof data.documentId === "string") setDocumentId(data.documentId);
        }
        return typeof data.documentId === "string" ? data.documentId : documentId;
      } catch (err) {
        setSaveState("error");
        setSaveError(err instanceof Error ? err.message : "Save failed");
        return null;
      }
    },
    [campaign, campaignId, currentKey, documentId, email, sections, showSignature, signatureHtml, showLogo, logoWidth]
  );

  useEffect(() => {
    if (!ready.current || !currentKey || currentKey === savedKey.current || busy) return;
    const handle = window.setTimeout(() => {
      void save(currentKey);
    }, 800);
    return () => window.clearTimeout(handle);
  }, [busy, currentKey, save]);

  function snapshot() {
    return {
      sections: sectionsRef.current,
      showSignature: showSignatureRef.current,
      signatureHtml: signatureHtmlRef.current,
      showLogo: showLogoRef.current,
      logoWidth: logoWidthRef.current,
    };
  }

  function remember() {
    past.current.push(snapshot());
    if (past.current.length > 50) past.current.shift();
    future.current = [];
  }

  function changeSignature(next: boolean) {
    if (next === showSignatureRef.current) return;
    remember();
    gesture.current = null;
    setShowSignature(next);
  }

  function editSignature(html: string) {
    if (html === signatureHtmlRef.current) return;
    if (gesture.current !== "signature") {
      remember();
      gesture.current = "signature";
    }
    setSignatureHtml(html);
  }

  function changeLogo(next: boolean) {
    if (next === showLogoRef.current) return;
    remember();
    gesture.current = null;
    setShowLogo(next);
  }

  function changeLogoWidth(next: number) {
    if (next === logoWidthRef.current) return;
    remember();
    gesture.current = null;
    setLogoWidth(next);
  }

  function editSections(key: string, next: EmailSection[]) {
    if (gesture.current !== key) {
      remember();
      gesture.current = key;
    }
    setSections(next);
  }

  function commitSections(next: EmailSection[]) {
    if (next === sectionsRef.current) return;
    remember();
    gesture.current = null;
    setSections(next);
    setPreviewEpoch((epoch) => epoch + 1);
  }

  function undo() {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(snapshot());
    gesture.current = null;
    setSections(prev.sections);
    setShowSignature(prev.showSignature);
    setSignatureHtml(prev.signatureHtml);
    setShowLogo(prev.showLogo);
    setLogoWidth(prev.logoWidth);
    setPreviewEpoch((epoch) => epoch + 1);
  }

  function redo() {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(snapshot());
    gesture.current = null;
    setSections(next.sections);
    setShowSignature(next.showSignature);
    setSignatureHtml(next.signatureHtml);
    setShowLogo(next.showLogo);
    setLogoWidth(next.logoWidth);
    setPreviewEpoch((epoch) => epoch + 1);
  }

  async function runAction(action: "test" | "send") {
    if (!email) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const savedDocumentId = await save(currentKey);
      if (!savedDocumentId) return;
      const res = await fetch(`/api/marketing/emails/${email.id}/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, to: testTo, confirmPhrase }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Action failed");
      if (action === "test") {
        setMessage(data.via === "gmail" ? `Test sent from Google (${data.providerMessageId})` : `Test sent (${data.providerMessageId})`);
      } else if (typeof data.remaining === "number" && data.remaining > 0) {
        setMessage(`Mailing ${data.sent} of ${data.queued}. ${data.remaining} still in the queue.`);
        setReviewOpen(false);
        await load();
      } else {
        setMessage(`Sent ${data.sent}/${data.queued} (skipped ${data.skipped})`);
        setReviewOpen(false);
        await load();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function duplicateThis() {
    const saved = await save(currentKey);
    if (!saved) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/marketing/campaigns/${campaignId}/duplicate`, { method: "POST" });
      const data = await res.json();
      if (!res.ok || typeof data.campaign?.id !== "string") throw new Error(data.error ?? "Could not duplicate");
      window.location.href = `/admin/marketing/campaigns/${data.campaign.id}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not duplicate");
      setBusy(false);
    }
  }

  async function saveTemplate(name: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/marketing/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, sections, designSystemId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not save template");
      setTemplates((current) => [data.template, ...current]);
      setMessage("Template saved");
      setTemplateOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save template");
    } finally {
      setBusy(false);
    }
  }

  async function applyTemplate(templateId: string) {
    if (sections.length > 0 && !window.confirm("Replace the current email with this template? The sections on the canvas will be replaced.")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/marketing/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "apply", templateId, campaignId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not apply template");
      commitSections(withEditableBody(data.document.sections ?? []));
      setMessage("Template applied");
      setTemplateOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not apply template");
    } finally {
      setBusy(false);
    }
  }

  const segment = segments.find((item) => item.id === email?.segmentId);
  const segmentLabel = segment?.name ?? "No audience";
  const sendable = segment?.counts?.sendable;

  if (!campaign || !email) {
    return <p className="text-sm text-white/60">{error || "Loading campaign…"}</p>;
  }

  const fromLine = email.fromEmail || settings?.fromEmail || "";
  const replyLine = email.replyTo || "";
  const issues = [
    !email.subject.trim() ? "Subject is empty." : "",
    !normalizeMarketingEmail(fromLine) ? "From email must be a full address, like hello@crowdsourcechoir.com." : "",
    replyLine && !normalizeMarketingEmail(replyLine) ? "Reply-to must be a full email address." : "",
    !email.segmentId ? "No audience is selected." : "",
    settings && !settings.sendsEnabled ? "List sending is paused. A test can still be sent." : "",
    previewNote ?? "",
  ].filter(Boolean);

  return (
    <div className="pb-16">
      <header className="sticky top-0 z-30 -mx-3 mb-4 flex flex-wrap items-center gap-2 border-b border-white/10 bg-black/95 px-3 py-2 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <a href="/admin/marketing/campaigns" className="text-sm text-white/70 hover:text-white">
          Back
        </a>
        <input
          aria-label="Campaign name"
          value={campaign.name}
          onChange={(event) => setCampaign({ ...campaign, name: event.target.value })}
          className="min-w-[8rem] flex-1 bg-transparent text-sm text-white outline-none"
        />
        <span className="text-xs text-white/50">
          {saveState === "saving" ? "Saving" : saveState === "error" ? "Not saved" : saveState === "saved" ? "All changes saved" : "Draft"}
        </span>
        {saveState === "error" ? (
          <button type="button" className="text-xs text-[var(--csc-accent)]" onClick={() => void save(currentKey)}>
            Retry
          </button>
        ) : null}
        <div className="flex rounded-md border border-white/15 p-0.5 text-sm">
          <button type="button" aria-pressed={!mobile} className={`rounded px-2 py-1 ${mobile ? "text-white/60" : "bg-white/10 text-white"}`} onClick={() => setMobile(false)}>
            Desktop
          </button>
          <button type="button" aria-pressed={mobile} className={`rounded px-2 py-1 ${mobile ? "bg-white/10 text-white" : "text-white/60"}`} onClick={() => setMobile(true)}>
            Mobile
          </button>
        </div>
        <div className="flex rounded-md border border-white/15 p-0.5 text-sm">
          <button type="button" aria-pressed={scheme === "dark"} className={`rounded px-2 py-1 ${scheme === "dark" ? "bg-white/10 text-white" : "text-white/60"}`} onClick={() => setScheme("dark")}>
            Black
          </button>
          <button type="button" aria-pressed={scheme === "light"} className={`rounded px-2 py-1 ${scheme === "light" ? "bg-white/10 text-white" : "text-white/60"}`} onClick={() => setScheme("light")}>
            White
          </button>
        </div>
        <button type="button" className="rounded-md px-2 py-1 text-sm text-white/80 hover:text-white" onClick={() => setPreviewMode((value) => !value)}>
          {previewMode ? "Edit" : "Preview"}
        </button>
        <button type="button" aria-label="Undo" className="rounded-md px-2 py-1 text-sm text-white/80" onClick={undo}>
          Undo
        </button>
        <button type="button" aria-label="Redo" className="rounded-md px-2 py-1 text-sm text-white/80" onClick={redo}>
          Redo
        </button>
        <button type="button" className="rounded-md px-2 py-1 text-sm text-white" onClick={() => setTestOpen(true)}>
          Send test
        </button>
        <button type="button" className="rounded-md bg-[var(--csc-accent)] px-2 py-1 text-sm text-black" onClick={() => setReviewOpen(true)}>
          {email.stats.sent > 0 ? "Send the rest" : "Review & send"}
        </button>
        <button type="button" className="rounded-md px-2 py-1 text-sm text-white/70" onClick={() => setMoreOpen((open) => !open)}>
          More
        </button>
      </header>
      {email.stats.lastError ? <p className="mb-3 text-sm text-red-300">{email.stats.lastError}</p> : null}
      {moreOpen ? (
        <div className="mb-3 flex flex-wrap gap-3 text-sm">
          <button type="button" className="text-white/80" onClick={() => void duplicateThis()}>
            Duplicate campaign
          </button>
          <button type="button" className="text-white/80" onClick={() => setTemplateOpen(true)}>
            Templates
          </button>
        </div>
      ) : null}
      <label className="mb-4 block">
        <span className="csc-eyebrow">Subject</span>
        <input
          aria-label="Email subject"
          value={email.subject}
          placeholder="Add subject"
          onChange={(event) => setEmail({ ...email, subject: event.target.value })}
          className="mt-1 w-full border-b border-white/15 bg-transparent py-2 text-lg text-white outline-none placeholder:text-white/35 focus:border-[var(--csc-accent)]"
        />
      </label>
      <div className="mb-4">
        <button type="button" className="text-left text-sm text-white/70" onClick={() => setDetailsOpen((open) => !open)}>
          <span className="text-white/50">Message details</span>
          <span className="mx-2 text-white/30">·</span>
          <span className="text-white">{email.subject || "No subject"}</span>
          <span className="mx-2 text-white/30">·</span>
          <span>{email.fromName || "No sender"}</span>
          <span className="mx-2 text-white/30">·</span>
          <span>{segmentLabel}</span>
          {settings && !settings.sendsEnabled ? <span className="ml-2 text-white/50">List sending paused</span> : null}
        </button>
        {detailsOpen ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Preview text" value={email.previewText} onChange={(value) => setEmail({ ...email, previewText: value })} />
            <Field label="From name" value={email.fromName} onChange={(value) => setEmail({ ...email, fromName: value })} />
            <Field label="From email" value={email.fromEmail} onChange={(value) => setEmail({ ...email, fromEmail: value })} />
            <Field label="Reply-to" value={email.replyTo ?? ""} onChange={(value) => setEmail({ ...email, replyTo: value || null })} />
            <label className="text-sm text-white/70">
              Audience
              <select
                value={email.segmentId ?? ""}
                onChange={(event) => setEmail({ ...email, segmentId: event.target.value || null })}
                className="mt-1 w-full rounded-md border border-white/15 bg-black px-2 py-1.5 text-white"
              >
                <option value="">Select audience…</option>
                {segments.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                    {item.counts ? ` (${item.counts.sendable})` : ""}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-sm text-white/50 sm:col-span-2">
              {email.status === "sent" ? "Sent" : "Draft"}
              {settings && !settings.sendsEnabled ? ". List sending is paused. A test can still be sent." : ". List sending is on."}
            </p>
          </div>
        ) : null}
      </div>
      <EmailEditor
        sections={sections}
        tokens={tokens}
        events={events}
        previewHtml={previewHtml}
        mobile={mobile}
        previewMode={previewMode}
        scheme={scheme}
        showSignature={showSignature}
        showLogo={showLogo}
        logoWidth={logoWidth}
        onChange={commitSections}
        onEdit={editSections}
        onShowSignature={changeSignature}
        onSignatureHtml={editSignature}
        onShowLogo={changeLogo}
        onLogoWidth={changeLogoWidth}
        onUndo={undo}
        onRedo={redo}
      />
      {previewNote && !previewMode ? <p className="mt-3 text-sm text-red-300">{previewNote}</p> : null}
      {message ? <p className="mt-3 text-sm text-[var(--csc-accent)]">{message}</p> : null}
      {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
      {saveError ? <p className="mt-3 text-sm text-red-300">{saveError}</p> : null}

      {testOpen ? (
        <Dialog title="Send test" onClose={() => setTestOpen(false)}>
          <p className="mb-3 text-sm text-white/60">This sends a copy of the current email. It does not mail the audience.</p>
          <Field label="Send test to" value={testTo} onChange={setTestTo} />
          {message ? <p className="mt-2 text-sm text-[var(--csc-accent)]">{message}</p> : null}
          {error ? <p className="mt-2 text-sm text-red-300">{error}</p> : null}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="px-3 py-1.5 text-sm text-white/70" onClick={() => setTestOpen(false)}>
              {message ? "Close" : "Cancel"}
            </button>
            <button type="button" disabled={busy || !testTo.trim()} className="rounded-md bg-[var(--csc-accent)] px-3 py-1.5 text-sm text-black disabled:opacity-40" onClick={() => void runAction("test")}>
              {busy ? "Sending" : "Send test"}
            </button>
          </div>
        </Dialog>
      ) : null}

      {reviewOpen ? (
        <Dialog title="Review and send" onClose={() => setReviewOpen(false)}>
          <dl className="space-y-2 text-sm">
            <Row label="Subject" value={email.subject || "No subject"} />
            <Row label="From" value={`${email.fromName || settings?.fromName || ""} <${email.fromEmail || settings?.fromEmail || ""}>`} />
            <Row label="Reply-to" value={email.replyTo || email.fromEmail || settings?.replyTo || settings?.fromEmail || "Same as from"} />
            <Row label="Audience" value={segmentLabel} />
            <Row label="Recipients" value={typeof sendable === "number" ? String(sendable) : "Counted when sending"} />
          </dl>
          {issues.length ? (
            <ul className="mt-3 list-disc pl-5 text-sm text-white/70">
              {issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          ) : null}
          <p className="mt-3 text-sm text-white/50">Inbox apps may substitute fonts. Links, images, and section order match this preview.</p>
          {email.stats.sent > 0 ? (
            <p className="mt-3 text-sm text-white">
              {email.stats.sent} already mailed. This sends only to people who have not received it.
            </p>
          ) : null}
          {!settings?.sendsEnabled ? (
            <p className="mt-3 text-sm text-white">List sending is paused in Settings. Test sending stays available. Bulk delivery stays off until sending is resumed.</p>
          ) : null}
          <label className="mt-4 block text-sm text-white/70">
            Type SEND to confirm
            <input value={confirmPhrase} onChange={(event) => setConfirmPhrase(event.target.value)} className="mt-1 w-full rounded-md border border-white/15 bg-transparent px-2 py-1.5 text-white" />
          </label>
          {error ? <p className="mt-2 text-sm text-red-300">{error}</p> : null}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="px-3 py-1.5 text-sm text-white/70" onClick={() => setReviewOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              disabled={busy || confirmPhrase.trim().toUpperCase() !== "SEND" || !settings?.sendsEnabled}
              className="rounded-md bg-[var(--csc-accent)] px-3 py-1.5 text-sm text-black disabled:opacity-40"
              onClick={() => void runAction("send")}
            >
              {busy ? "Sending" : "Send now"}
            </button>
          </div>
        </Dialog>
      ) : null}

      {templateOpen ? (
        <Dialog title="Templates" onClose={() => setTemplateOpen(false)}>
          <p className="mb-2 text-sm text-white/60">Applying a template replaces the sections on the canvas.</p>
          <ul className="max-h-48 space-y-1 overflow-auto">
            {templates.map((template) => (
              <li key={template.id}>
                <button type="button" className="text-sm text-white hover:text-[var(--csc-accent)]" onClick={() => void applyTemplate(template.id)}>
                  {template.name}
                </button>
              </li>
            ))}
          </ul>
          <TemplateSave disabled={busy} onSave={saveTemplate} />
        </Dialog>
      ) : null}
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm text-white/70">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded-md border border-white/15 bg-transparent px-2 py-1.5 text-white" />
    </label>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <dt className="w-24 text-white/45">{label}</dt>
      <dd className="text-white">{value}</dd>
    </div>
  );
}

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-4 sm:items-center">
      <div role="dialog" aria-label={title} className="w-full max-w-md rounded-md border border-white/15 bg-black p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base text-white">{title}</h2>
          <button type="button" className="text-sm text-white/60" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function TemplateSave({ disabled, onSave }: { disabled: boolean; onSave: (name: string) => void }) {
  const [name, setName] = useState("");
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="mt-4 text-sm text-[var(--csc-accent)]" onClick={() => setAsking(true)}>
        Save as template
      </button>
    );
  }
  return (
    <form
      className="mt-4 flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) return;
        onSave(name.trim());
        setName("");
        setAsking(false);
      }}
    >
      <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Template name" className="min-w-0 flex-1 rounded-md border border-white/15 bg-transparent px-2 py-1 text-sm text-white" />
      <button type="submit" disabled={disabled || !name.trim()} className="rounded-md bg-[var(--csc-accent)] px-2 py-1 text-sm text-black disabled:opacity-40">
        Save
      </button>
    </form>
  );
}
