import { NextResponse } from "next/server";
import { unsubscribeByEmail } from "@/lib/marketing/db/people";
import { unsubscribePerson } from "@/lib/marketing/send/effects";
import { verifyUnsubscribeToken } from "@/lib/marketing/unsubscribe";

export const dynamic = "force-dynamic";

function page(message: string, status = 200, title = status === 200 ? "Unsubscribed" : "Unsubscribe"): NextResponse {
  return new NextResponse(
    `<!doctype html><html><body style="background:#000;color:#fff;font-family:sans-serif;padding:40px"><h1 style="color:#CFFF81">${title}</h1><p>${message}</p></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

async function unsubscribeAddress(email: string): Promise<NextResponse> {
  if (email.trim().toLowerCase() === "preview@example.com") {
    return page("This link does not name a subscriber.", 200, "Unsubscribe");
  }
  try {
    const person = await unsubscribeByEmail(email);
    if (!person || person.status === "subscribed") return page("We could not update your subscription.", 500);
    return page("You have been unsubscribed.");
  } catch {
    return page("We could not update your subscription.", 500);
  }
}

async function finish(request: Request, legacyEmail: string | null) {
  const url = new URL(request.url);
  const previewEmail = url.searchParams.get("email") ?? legacyEmail;
  if (url.searchParams.get("preview") === "test") {
    if (previewEmail) return unsubscribeAddress(previewEmail);
    return page("This link does not name a subscriber.", 200, "Unsubscribe");
  }
  const token = url.searchParams.get("token");
  if (token) {
    const claim = verifyUnsubscribeToken(token, process.env.MARKETING_UNSUBSCRIBE_SECRET?.trim() ?? "");
    if (!claim) return page("This unsubscribe link is not valid.", 400);
    if (claim.kind === "test") return unsubscribeAddress(claim.email);
    try {
      const removed = await unsubscribePerson(claim.personId, claim.subscriptionId);
      if (!removed) return page("That address is not on the list.", 200, "Unsubscribe");
    } catch {
      return page("We could not update your subscription.", 500);
    }
    return page("You have been unsubscribed.");
  }
  if (!legacyEmail) return new NextResponse("Missing email.", { status: 400, headers: { "Content-Type": "text/plain" } });
  return unsubscribeAddress(legacyEmail);
}

export async function GET(request: Request) {
  return finish(request, new URL(request.url).searchParams.get("email"));
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("token") || url.searchParams.get("preview") === "test") return finish(request, null);
  const contentType = request.headers.get("content-type") ?? "";
  let email: string | null = url.searchParams.get("email");
  if (contentType.includes("application/json")) {
    const body = (await request.json().catch(() => null)) as { email?: string } | null;
    email = body?.email ?? email;
  } else if (contentType.includes("form")) {
    const form = await request.formData().catch(() => null);
    const value = form?.get("email");
    if (typeof value === "string") email = value;
  }
  return finish(request, email);
}
