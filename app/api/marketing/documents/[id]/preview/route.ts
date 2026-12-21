import { NextResponse } from "next/server";
import { withMarketingAuth } from "@/lib/marketing/auth";
import { getWorkingDocument } from "@/lib/marketing/db/documents";
import { getMarketingSettings } from "@/lib/marketing/db/settings";
import { getEventForMarketingBlock } from "@/lib/marketing/events-readonly";
import { parseEmailDocument } from "@/lib/marketing/document/schema";
import type { EmailDocument } from "@/lib/marketing/document/types";
import { compileEmailDocument } from "@/lib/marketing/render/compile";
import { adaptDarkInk, applyLightScheme } from "@/lib/marketing/render/light-scheme";
import type { EventBlockData } from "@/lib/marketing/render/event-data";
import { personalizeEmail } from "@/lib/marketing/render/personalize";
import { resolveEmailTokens } from "@/lib/marketing/render/tokens";
import { ensureMarketingSignature, ensureMarketingSignatureHtml, markEditorSignature } from "@/lib/sales/outreach/signature";

export const dynamic = "force-dynamic";

function baseUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL.replace(/\/$/, "")}`;
  return "https://app.crowdsourcechoir.com";
}

function propString(props: Record<string, unknown>, key: string): string {
  const value = props[key];
  return typeof value === "string" ? value : "";
}

async function resolveEvents(document: EmailDocument, origin: string): Promise<Record<string, EventBlockData>> {
  const events: Record<string, EventBlockData> = {};
  for (const section of document.sections) {
    if (section.type !== "event") continue;
    const eventId = propString(section.props, "eventId");
    if (!eventId) continue;
    const resolved = await getEventForMarketingBlock(eventId, origin);
    if (resolved) events[section.id] = resolved;
  }
  return events;
}

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  return withMarketingAuth(async () => {
    const { id } = await ctx.params;
    const loaded = await getWorkingDocument(id);
    if (!loaded) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const body = (await request.json().catch(() => null)) as {
      sections?: unknown;
      previewText?: unknown;
      editor?: unknown;
      showSignature?: unknown;
      signatureHtml?: unknown;
      showLogo?: unknown;
      logoWidth?: unknown;
      scheme?: unknown;
    } | null;
    const document =
      body && Array.isArray(body.sections)
        ? parseEmailDocument({
            ...loaded.document,
            sections: body.sections,
            ...(typeof body.showLogo === "boolean" ? { showLogo: body.showLogo } : {}),
            ...(typeof body.logoWidth === "number" ? { logoWidth: body.logoWidth } : {}),
          })
        : loaded.document;
    const previewText = typeof body?.previewText === "string" ? body.previewText : loaded.previewText;
    const settings = await getMarketingSettings();
    const origin = baseUrl();
    const tokens = resolveEmailTokens(loaded.tokens);
    const scheme = body?.scheme === "light" ? "light" : "dark";
    const compiled = compileEmailDocument({
      document,
      tokens,
      previewText,
      companyName: settings.companyName,
      physicalAddress: settings.physicalAddress,
      eventsBySectionId: await resolveEvents(document, origin),
      annotate: body?.editor === true,
      scheme,
      includeLightScheme: false,
    });
    if (!compiled.ok) {
      return NextResponse.json({ html: "", text: compiled.text, errors: compiled.errors }, { status: 422 });
    }
    const personalized = personalizeEmail(
      compiled,
      {
        first_name: null,
        display_name: null,
        city: null,
        email: "preview@example.com",
        unsubscribe_url: `${origin}/api/marketing/unsubscribe?email=preview@example.com`,
      },
      loaded.document.personalization
    );
    const showSignature = typeof body?.showSignature === "boolean" ? body.showSignature : document.showSignature !== false;
    const signatureHtml = typeof body?.signatureHtml === "string" ? body.signatureHtml : document.signatureHtml;
    const signed = showSignature ? ensureMarketingSignatureHtml(personalized.html, undefined, signatureHtml) : personalized.html;
    const html = scheme === "light" ? applyLightScheme(signed, tokens) : adaptDarkInk(signed);
    const text = showSignature ? ensureMarketingSignature(personalized.text, signatureHtml) : personalized.text;
    return NextResponse.json({
      html: body?.editor === true ? markEditorSignature(html) : html,
      text,
      errors: compiled.warnings,
    });
  });
}
