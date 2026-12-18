import { siteUrl } from "../../site-url";
import { escapeHtml } from "./html";

export const CHOIR_LOGO_PATH = "/logo.png";
export const CHOIR_LOGO_ALT = "Crowdsource Choir";

export function choirLogoUrl(): string {
  return `${siteUrl()}${CHOIR_LOGO_PATH}`;
}

export const LOGO_WIDTHS = [120, 180, 220, 320] as const;
export const DEFAULT_LOGO_WIDTH = 220;

export function logoWidthOf(value: unknown): number {
  return typeof value === "number" && (LOGO_WIDTHS as readonly number[]).includes(value) ? value : DEFAULT_LOGO_WIDTH;
}

/** Wordmark at the top of a compiled email. Omitted options keep the original 220px markup. */
export function choirLogoMjml(background: string, options?: { width?: number; mark?: boolean }): string {
  const width = logoWidthOf(options?.width ?? DEFAULT_LOGO_WIDTH);
  const mark = options?.mark ? ' css-class="csc-sec-logo"' : "";
  const src = escapeHtml(choirLogoUrl());
  const home = escapeHtml(siteUrl());
  return `<mj-section background-color="${escapeHtml(background)}" padding="28px 20px 8px"${mark}><mj-column><mj-image src="${src}" alt="${CHOIR_LOGO_ALT}" href="${home}" width="${width}px" align="center" padding="0" /></mj-column></mj-section>`;
}
