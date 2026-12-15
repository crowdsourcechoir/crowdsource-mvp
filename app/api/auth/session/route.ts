import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { hasRootAuthPasswordConfigured } from "@/lib/root-page-auth";
import { homePath, navAccess } from "@/lib/operators/access";
import { readActorFromCookies } from "@/lib/operators/current";
import { checkSessionVersion } from "@/lib/operators/session-check";
import { OPERATOR_COOKIE } from "@/lib/operators/session";

export async function GET() {
  if (!(await hasRootAuthPasswordConfigured())) {
    return NextResponse.json({
      ok: true,
      role: "owner",
      home: "/admin/gardens",
      nav: {
        gardens: true,
        blooms: true,
        composer: true,
        fanChant: true,
        sales: true,
        marketing: true,
        websites: true,
        live: true,
        settings: true,
      },
    });
  }
  const actor = await readActorFromCookies();
  if (!actor) return NextResponse.json({ ok: false }, { status: 401 });
  if (!actor.legacy && actor.id !== "legacy-owner") {
    const check = await checkSessionVersion(actor.id, actor.sessionVersion);
    if (check.state === "reject") {
      (await cookies()).set(OPERATOR_COOKIE, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });
      return NextResponse.json({ ok: false }, { status: 401 });
    }
  }
  return NextResponse.json({
    ok: true,
    role: actor.role,
    name: actor.name,
    email: actor.email,
    home: homePath(actor),
    nav: actor.legacy
      ? {
          gardens: true,
          blooms: true,
          composer: true,
          fanChant: true,
          sales: true,
          marketing: true,
          websites: true,
          live: true,
          settings: true,
        }
      : navAccess(actor),
    legacy: actor.legacy,
  });
}
