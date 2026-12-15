import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { decideAccess } from "@/lib/operators/access";
import { checkSessionVersion } from "@/lib/operators/session-check";
import { OPERATOR_COOKIE, readActorToken, sessionSecret } from "@/lib/operators/session";
import { getWebsiteByHost, isWebsiteHostPassthrough } from "@/lib/websites/catalog";

async function actorStillValid(token: string) {
  const actor = await readActorToken(token);
  if (!actor) return null;
  if (actor.legacy || actor.id === "legacy-owner") return actor;
  const check = await checkSessionVersion(actor.id, actor.sessionVersion);
  if (check.state === "reject") return null;
  return actor;
}

function isPrefetch(request: NextRequest): boolean {
  // Next strips Next-Router-Prefetch before middleware. The nav also sets prefetch={false}.
  const purpose = `${request.headers.get("purpose") || ""} ${request.headers.get("sec-purpose") || ""}`.toLowerCase();
  return purpose.includes("prefetch") || request.headers.get("x-middleware-prefetch") === "1";
}

/** Auth redirects must not be stored. A cached 307 to `/` makes Settings loop back to the gate. */
function redirectTo(request: NextRequest, to: string, clearCookie: boolean) {
  const url = request.nextUrl.clone();
  url.pathname = to.split("?")[0] || "/";
  const query = to.includes("?") ? to.slice(to.indexOf("?") + 1) : "";
  url.search = query ? `?${query}` : "";
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Vary", "Cookie");
  response.headers.set("x-middleware-cache", "no-cache");
  if (clearCookie) {
    response.cookies.set(OPERATOR_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
  }
  return response;
}

function requestHost(request: NextRequest): string {
  return request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
}

/** Marketing hosts from the Websites catalog rewrite `/` onto their preview path. */
function rewriteWebsiteHost(request: NextRequest): NextResponse | null {
  const { pathname } = request.nextUrl;
  if (isWebsiteHostPassthrough(pathname)) return null;
  const site = getWebsiteByHost(requestHost(request));
  if (!site) return null;
  if (pathname === "/" || pathname === "") {
    const url = request.nextUrl.clone();
    url.pathname = site.previewPath;
    return NextResponse.rewrite(url);
  }
  return null;
}

export async function middleware(request: NextRequest) {
  const hostRewrite = rewriteWebsiteHost(request);
  if (hostRewrite) return hostRewrite;

  const { pathname, searchParams } = request.nextUrl;
  if (!sessionSecret() && !(process.env.ROOT_PAGE_PASSWORD?.trim())) {
    return NextResponse.next();
  }

  const decisionPreview = decideAccess(pathname, request.method, searchParams, null);
  if (decisionPreview.kind === "public") return NextResponse.next();

  const token = request.cookies.get(OPERATOR_COOKIE)?.value;
  const actor = token ? await actorStillValid(token) : null;
  const decision = decideAccess(pathname, request.method, searchParams, actor);

  if (decision.kind === "public" || decision.kind === "allow") return NextResponse.next();
  if (decision.kind === "redirect") {
    // A prefetch that is answered with a redirect gets stored as the page.
    // The next click on Settings then opens the gate instead of Settings.
    if (isPrefetch(request)) {
      const skipped = new NextResponse(null, { status: 204 });
      skipped.headers.set("Cache-Control", "private, no-store");
      skipped.headers.set("x-middleware-cache", "no-cache");
      return skipped;
    }
    const signedOut = Boolean(token) && !actor;
    return redirectTo(request, decision.to, signedOut);
  }
  return NextResponse.json({ error: decision.status === 401 ? "Sign in required." : "You do not have access to that." }, { status: decision.status });
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp4|webm)$).*)"],
};
