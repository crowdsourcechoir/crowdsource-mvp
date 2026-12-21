/**
 * Outreach and campaign mail go out through the Gmail API or Resend, which do not append
 * the account signature. The block is added once at send / draft-creation time, with
 * "Crowdsource Choir" hyperlinked to https://www.crowdsourcechoir.com in HTML email.
 */

const SIGNATURE_MARKER = "One of the Pacific Northwest's Most Talented Composers";
const SIGNATURE_HTML_RE = /One of the Pacific Northwest(?:'|&#39;|&apos;|\u2019)s Most Talented Composers/i;

export const WEBSITE_DISPLAY_URL = "www.crowdsourcechoir.com";
export const WEBSITE_HREF = "https://www.crowdsourcechoir.com";

export const EMAIL_SIGNATURE = [
  "--",
  "Joel DeJong",
  "Creator, Crowdsource Choir",
  "'One of the Pacific Northwest's Most Talented Composers'",
  "—American Songwriter",
].join("\n");

/** True when the body includes the press-quote signature block we used to embed. */
export function hasEmailSignature(body: string): boolean {
  return body.includes(SIGNATURE_MARKER) || SIGNATURE_HTML_RE.test(body);
}

/**
 * Removes a trailing Crowdsource Choir press-quote signature (with or without a bare URL line
 * or markdown link on Crowdsource Choir) after the "Best,\\nJoel" sign-off. Idempotent.
 */
export function stripEmailSignature(body: string): string {
  if (!body) return body;

  let next = body.replace(
    /(Creator, (?:\[Crowdsource Choir\]\([^)]+\)|Crowdsource Choir))\n(?:https?:\/\/)?(?:www\.)?crowdsourcechoir\.com(?:\/book)?\/?/gi,
    "Creator, Crowdsource Choir"
  );

  // "--\nJoel DeJong\nCreator, Crowdsource Choir\n'...'\n—American Songwriter" at end
  next = next.replace(
    /\n*\n--\nJoel DeJong\nCreator, (?:\[Crowdsource Choir\]\([^)]+\)|Crowdsource Choir)\n'One of the Pacific Northwest's Most Talented Composers'\n—American Songwriter\s*$/,
    ""
  );

  // Older variant that used {{sender_name}} / Joel DeJong on the Best line before the block
  next = next.replace(
    /\n*\n--\n[^\n]+\nCreator, (?:\[Crowdsource Choir\]\([^)]+\)|Crowdsource Choir)\n'One of the Pacific Northwest's Most Talented Composers'\n—American Songwriter\s*$/,
    ""
  );

  return next.replace(/[ \t]+$/gm, "").replace(/\n+$/, "");
}

/** Append Joel's plain-text signature once. A body that already contains the block is left as-is. */
export function ensureEmailSignature(body: string): string {
  const stripped = stripEmailSignature(body ?? "");
  if (hasEmailSignature(stripped)) return stripped.replace(/\s+$/, "");
  const base = stripped.replace(/\s+$/, "");
  if (!base) return EMAIL_SIGNATURE;
  return `${base}\n\n${EMAIL_SIGNATURE}`;
}

export type SignatureTone = { color: string; link: string };

function luminance(hex: string): number | null {
  const raw = hex.replace("#", "");
  const full = raw.length === 3 ? raw.split("").map((part) => part + part).join("") : raw;
  if (full.length !== 6) return null;
  const channel = (start: number) => Number.parseInt(full.slice(start, start + 2), 16) / 255;
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

/** Light type on a dark email. Light emails keep the default dark type. */
export function signatureToneForHtml(html: string): SignatureTone | undefined {
  const match = /background-color:\s*(#[0-9a-fA-F]{3,8})/i.exec(html);
  if (!match?.[1]) return undefined;
  const value = luminance(match[1]);
  if (value == null || value >= 0.45) return undefined;
  return { color: "#f4f4f5", link: "#CFFF81" };
}

/** HTML form of the signature with "Crowdsource Choir" linked to https://www.crowdsourcechoir.com. */
export function emailSignatureHtml(tone?: SignatureTone): string {
  const color = tone?.color ?? "#222222";
  const link = tone?.link ?? "#1a73e8";
  const lines = [
    "--",
    "Joel DeJong",
    `Creator, <a href="${WEBSITE_HREF}" style="color:${link};text-decoration:underline">Crowdsource Choir</a>`,
    "&#39;One of the Pacific Northwest&#39;s Most Talented Composers&#39;",
    "&mdash;American Songwriter",
  ].join("<br>");
  const margin = tone ? "16px" : "24px";
  return `<p style="margin:${margin} 0 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.45;color:${color};">${lines}</p>`;
}

/** Keep signature edits to line breaks, links, and email text colors. */
export function cleanSignatureHtml(raw: string): string {
  let html = raw
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<\/?(?:script|style|iframe|object)[^>]*>/gi, "")
    .replace(/<\/(?:p|div)>/gi, "<br>")
    .replace(/<(?:p|div)\b[^>]*>/gi, "");
  html = html.replace(/<(?!\/?(?:br|span|a|strong|b|em|i|u)\b)[^>]*>/gi, "");
  html = html.replace(/<span\b([^>]*)>/gi, (_full, attrs: string) => {
    const color = /data-csc-color="([^"]+)"/i.exec(attrs)?.[1] ?? "";
    const pin = /data-csc-pin=/i.test(attrs) ? ' data-csc-pin="1"' : "";
    return color ? `<span data-csc-color="${color}"${pin} style="color:${color}">` : "";
  });
  html = html.replace(/<a\b([^>]*)>/gi, (_full, attrs: string) => {
    const href = /href="([^"]*)"/i.exec(attrs)?.[1] ?? "";
    const color = /data-csc-color="([^"]+)"/i.exec(attrs)?.[1] ?? /(?:^|[^-a-z])color\s*:\s*([^;"']+)/i.exec(attrs)?.[1] ?? "";
    if (!/^https?:\/\//i.test(href) && !/^mailto:/i.test(href)) return "";
    const paint = color ? ` data-csc-color="${color}" style="color:${color};text-decoration:underline"` : ' style="text-decoration:underline"';
    return `<a href="${href}"${paint}>`;
  });
  return html.replace(/(<br>\s*)+$/i, "").trim();
}

export function signaturePlainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&mdash;/g, "—")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Campaign signature. A saved edit replaces the default block for this email only. */
export function marketingSignatureHtml(tone?: SignatureTone, custom?: string): string {
  const cleaned = custom?.trim() ? cleanSignatureHtml(custom) : "";
  if (!cleaned) return emailSignatureHtml(tone);
  const color = tone?.color ?? "#222222";
  const margin = tone ? "16px" : "24px";
  return `<p data-csc-signature="1" style="margin:${margin} 0 0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.45;color:${color};">${cleaned}</p>`;
}

export function ensureMarketingSignatureHtml(html: string, tone?: SignatureTone, custom?: string): string {
  const cleaned = custom?.trim() ? cleanSignatureHtml(custom) : "";
  if (!cleaned) return ensureEmailSignatureHtml(html, tone);
  const chosen = tone ?? (html ? signatureToneForHtml(html) : undefined);
  const block = marketingSignatureHtml(chosen, cleaned);
  if (!html) return block;
  if (/data-csc-signature="1"/i.test(html) || hasEmailSignature(html)) {
    return html.replace(/<p\b[^>]*(?:data-csc-signature="1"|American Songwriter)[\s\S]*?<\/p>/i, block);
  }
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${block}</body>`);
  return `${html}${block}`;
}

export function ensureMarketingSignature(body: string, custom?: string): string {
  const cleaned = custom?.trim() ? cleanSignatureHtml(custom) : "";
  if (!cleaned) return ensureEmailSignature(body);
  const plain = signaturePlainText(cleaned);
  const stripped = stripEmailSignature(body ?? "");
  if (stripped.includes(plain)) return stripped.replace(/\s+$/, "");
  const base = stripped.replace(/\s+$/, "");
  if (!base) return plain;
  return `${base}\n\n${plain}`;
}

/** Marks the appended signature so the email editor can select, recolor, and delete it. Sends stay unmarked. */
export function markEditorSignature(html: string): string {
  return html.replace(
    /<p(?:\s+data-csc-signature="1")? style="(margin:(?:16|24)px 0 0;font-family:Arial,Helvetica,sans-serif;)/,
    '<p class="csc-sec-signature csc-edit" data-csc-section="signature" data-csc-field="signature" data-csc-rich="1" style="$1'
  );
}

export function ensureEmailSignatureHtml(html: string, tone?: SignatureTone): string {
  const chosen = tone ?? (html ? signatureToneForHtml(html) : undefined);
  if (!html) return emailSignatureHtml(chosen);
  if (hasEmailSignature(html)) {
    const link = chosen?.link ?? "#1a73e8";
    return html.replace(
      /Creator,\s*(?!<a\b)Crowdsource Choir/gi,
      `Creator, <a href="${WEBSITE_HREF}" style="color:${link};text-decoration:underline">Crowdsource Choir</a>`
    );
  }
  const block = emailSignatureHtml(chosen);
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${block}</body>`);
  return `${html}${block}`;
}
