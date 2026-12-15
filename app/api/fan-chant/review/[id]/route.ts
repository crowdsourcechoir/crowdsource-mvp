import { NextResponse } from "next/server";
import { creativeStatusFrom, type CreativeStatus } from "@/lib/fan-chant/logic";
import { moderateChant, setCreativeStatus } from "@/lib/fan-chant/store";
import { signedInOwner } from "@/lib/operators/current";

export const dynamic = "force-dynamic";

const ACTIONS = ["approve", "reject", "remove", "restore", "feature", "unfeature"] as const;

export async function PATCH(request: Request, context: { params: { id: string } }) {
  if (!(await signedInOwner())) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    action?: unknown;
    reason?: unknown;
    creativeStatus?: unknown;
  };
  try {
    if (body.creativeStatus) {
      const status = creativeStatusFrom(body.creativeStatus);
      if (status !== body.creativeStatus) {
        return NextResponse.json({ error: "That production status is not one this garden uses." }, { status: 400 });
      }
      const chant = await setCreativeStatus(context.params.id, status as CreativeStatus);
      if (!chant) return NextResponse.json({ error: "That chant is gone." }, { status: 404 });
      if (!body.action) return NextResponse.json({ chant });
    }
    const action = ACTIONS.find((item) => item === body.action);
    if (!action) return NextResponse.json({ error: "Choose what to do with this chant." }, { status: 400 });
    const chant = await moderateChant(context.params.id, action, typeof body.reason === "string" ? body.reason : "");
    if (!chant) return NextResponse.json({ error: "That chant is gone." }, { status: 404 });
    return NextResponse.json({ chant });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not update that chant.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
