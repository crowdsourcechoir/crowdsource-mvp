import { NextResponse } from "next/server";
import { requireSupabaseAdmin } from "@/lib/sales/db/client";
import { AMPLIFY_CONFERENCES_2027_SEEDS } from "@/lib/sales/seed/amplify-conferences-2027";
import { BOOKING_AGENTS_SEEDS } from "@/lib/sales/seed/booking-agents";
import { ENTERTAINMENT_BOOKING_AGENCIES_SEEDS } from "@/lib/sales/seed/entertainment-booking-agencies";
import { EXPERIENTIAL_AGENCIES_SEEDS } from "@/lib/sales/seed/experiential-agencies";
import { ELEVATE_VIBE_CREATE_PROSPECTS } from "@/lib/sales/seed/elevate-vibe-create-prospects";
import { SEATTLE_FUNDRAISERS_2027_SEEDS } from "@/lib/sales/seed/seattle-fundraisers-2027";
import { seedAmplifyConferences2027 } from "@/lib/sales/seed/seed-amplify-conferences-2027";
import { seedBallardFcConversation } from "@/lib/sales/seed/ballard-fc-conversation";
import { seedBookingAgents } from "@/lib/sales/seed/seed-booking-agents";
import { seedEntertainmentBookingAgencies } from "@/lib/sales/seed/seed-entertainment-booking-agencies";
import { seedExperientialAgencies } from "@/lib/sales/seed/seed-experiential-agencies";
import { SEATTLE_SPORTS_PARTNERS } from "@/lib/sales/seed/seattle-sports-partners";
import { seedSeattleSportsPartners } from "@/lib/sales/seed/seed-seattle-sports-partners";
import { seedElevateVibeCreateProspects } from "@/lib/sales/seed/seed-elevate-vibe-create-prospects";
import { RESEND_FORWARD_SEED, seedResendForward } from "@/lib/sales/seed/resend-forward";
import { seedSeattleFundraisers2027 } from "@/lib/sales/seed/seed-seattle-fundraisers-2027";
import { WFEA_MEMBERS } from "@/lib/sales/seed/wfea-members";
import { seedWfeaMembers } from "@/lib/sales/seed/seed-wfea-members";
import {
  SEAHAWKS_SEED,
  seedOrgWithContacts,
  type SeedOrgWithContactsInput,
} from "@/lib/sales/seed/seed-org-with-contacts";
import { seedWorldHealthExpoContacts } from "@/lib/sales/seed/seed-world-health-expo-contacts";
import { EUDEMONIA_COMPARABLE_SEEDS } from "@/lib/sales/seed/eudemonia-comparables";
import { seedEudemoniaComparables } from "@/lib/sales/seed/seed-eudemonia-comparables";
import { seedElxAnnualCongress } from "@/lib/sales/seed/seed-elx-annual-congress";
import { seedFanaticsFest } from "@/lib/sales/seed/seed-fanatics-fest";
import { seedMicrosoftIgnite } from "@/lib/sales/seed/seed-microsoft-ignite";
import { seedVividPresents } from "@/lib/sales/seed/seed-vivid-presents";
import { seedAgencyPriority2027 } from "@/lib/sales/seed/seed-agency-priority-2027";
import { seedArtsWaWfea } from "@/lib/sales/seed/artswa-wfea";
import { seedEeFundraisingPartnership } from "@/lib/sales/seed/seed-ee-fundraising-partnership";
import { seedFigmaConfig2027 } from "@/lib/sales/seed/figma-config-2027";
import { seedSunoPartnership } from "@/lib/sales/seed/suno-partnership";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Upsert org + contacts (verified-format emails) and run pipeline into the approval queue.
 *
 * Body: full SeedOrgWithContactsInput, `{ preset: "seahawks" }`, `{ preset: "amplify-2027" }`,
 * `{ preset: "elevate-vibe-create" }`, `{ preset: "seattle-fundraisers-2027" }`,
 * `{ preset: "ballard-fc" }`, `{ preset: "resend-forward" }`, `{ preset: "wfea-members" }`,
 * `{ preset: "booking-agents" }`, `{ preset: "entertainment-booking-agencies" }`,
 * `{ preset: "experiential-agencies" }`, `{ preset: "world-health-expo" }`,
 * `{ preset: "seattle-sports-partners" }`, or `{ preset: "suno-partnership" }`.
 */
export async function POST(request: Request) {
  try {
    requireSupabaseAdmin();
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Database not configured." }, { status: 503 });
  }

  try {
    const body = (await request.json()) as SeedOrgWithContactsInput & {
      preset?: string;
      remintTyler?: boolean;
      force?: boolean;
    };

    if (body?.preset === "amplify-2027") {
      const result = await seedAmplifyConferences2027({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "amplify-2027",
        seedCount: AMPLIFY_CONFERENCES_2027_SEEDS.length,
        ...result,
      });
    }

    if (body?.preset === "elevate-vibe-create") {
      const result = await seedElevateVibeCreateProspects({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "elevate-vibe-create",
        seedCount: ELEVATE_VIBE_CREATE_PROSPECTS.length,
        ...result,
      });
    }

    if (body?.preset === "seattle-fundraisers-2027") {
      const result = await seedSeattleFundraisers2027({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "seattle-fundraisers-2027",
        seedCount: SEATTLE_FUNDRAISERS_2027_SEEDS.length,
        ...result,
      });
    }

    if (body?.preset === "ballard-fc") {
      const result = await seedBallardFcConversation({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "ballard-fc",
        ...result,
      });
    }

    if (body?.preset === "resend-forward") {
      const result = await seedResendForward({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "resend-forward",
        seedCount: 1,
        seed: RESEND_FORWARD_SEED.name,
        ...result,
      });
    }

    if (body?.preset === "wfea-members") {
      const result = await seedWfeaMembers({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "wfea-members",
        seedCount: WFEA_MEMBERS.length,
        ...result,
      });
    }

    if (body?.preset === "booking-agents") {
      const result = await seedBookingAgents({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "booking-agents",
        seedCount: BOOKING_AGENTS_SEEDS.length,
        ...result,
      });
    }

    if (body?.preset === "entertainment-booking-agencies") {
      const result = await seedEntertainmentBookingAgencies({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "entertainment-booking-agencies",
        seedCount: ENTERTAINMENT_BOOKING_AGENCIES_SEEDS.length,
        ...result,
      });
    }

    if (body?.preset === "experiential-agencies") {
      const result = await seedExperientialAgencies({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "experiential-agencies",
        seedCount: EXPERIENTIAL_AGENCIES_SEEDS.length,
        ...result,
      });
    }

    if (body?.preset === "seattle-sports-partners") {
      const result = await seedSeattleSportsPartners({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "seattle-sports-partners",
        seedCount: SEATTLE_SPORTS_PARTNERS.length,
        ...result,
      });
    }

    if (body?.preset === "world-health-expo") {
      const result = await seedWorldHealthExpoContacts({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "world-health-expo",
        ...result,
      });
    }

    if (body?.preset === "eudemonia-comparables") {
      const result = await seedEudemoniaComparables({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "eudemonia-comparables",
        seedCount: EUDEMONIA_COMPARABLE_SEEDS.length,
        ...result,
      });
    }

    if (body?.preset === "elx-annual-congress") {
      const result = await seedElxAnnualCongress({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "elx-annual-congress",
        ...result,
      });
    }

    if (body?.preset === "microsoft-ignite") {
      const result = await seedMicrosoftIgnite({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "microsoft-ignite",
        ...result,
      });
    }

    if (body?.preset === "fanatics-fest") {
      const result = await seedFanaticsFest({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "fanatics-fest",
        ...result,
      });
    }

    if (body?.preset === "agency-priority-2027") {
      const result = await seedAgencyPriority2027({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "agency-priority-2027",
        ...result,
      });
    }

    if (body?.preset === "vivid-presents") {
      const result = await seedVividPresents({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "vivid-presents",
        ...result,
      });
    }

    if (body?.preset === "artswa-wfea") {
      const result = await seedArtsWaWfea({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "artswa-wfea",
        ...result,
      });
    }

    if (body?.preset === "ee-fundraising-partnership") {
      const result = await seedEeFundraisingPartnership({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "ee-fundraising-partnership",
        seedCount: 1,
        ...result,
      });
    }

    if (body?.preset === "figma-config-2027") {
      const result = await seedFigmaConfig2027({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "figma-config-2027",
        seedCount: 1,
        ...result,
      });
    }

    if (body?.preset === "suno-partnership") {
      const result = await seedSunoPartnership({ force: Boolean(body.force) });
      return NextResponse.json({
        preset: "suno-partnership",
        seedCount: 1,
        ...result,
      });
    }

    const input: SeedOrgWithContactsInput =
      body?.preset === "seahawks"
        ? {
            ...SEAHAWKS_SEED,
            runPipeline: body.runPipeline !== false,
            forceManualQueue: Boolean(body.forceManualQueue),
            reopenDecided: Boolean(body.reopenDecided),
            remintApprovedEmails: Array.isArray(body.remintApprovedEmails)
              ? body.remintApprovedEmails
              : body.remintTyler
                ? ["tylerc@seahawks.com"]
                : undefined,
            manualQueueTitle: body.manualQueueTitle,
            manualQueueDescription: body.manualQueueDescription,
            manualEventName: body.manualEventName,
          }
        : body;

    if (!input?.name || !input?.websiteUrl || !Array.isArray(input.contacts)) {
      return NextResponse.json(
        {
          error:
            "Provide { preset: 'seahawks' }, { preset: 'amplify-2027' }, { preset: 'elevate-vibe-create' }, { preset: 'seattle-fundraisers-2027' }, { preset: 'ballard-fc' }, { preset: 'resend-forward' }, { preset: 'wfea-members' }, { preset: 'booking-agents' }, { preset: 'entertainment-booking-agencies' }, { preset: 'experiential-agencies' }, { preset: 'world-health-expo' }, { preset: 'seattle-sports-partners' }, { preset: 'suno-partnership' }, or { name, websiteUrl, contacts[] }",
        },
        { status: 400 }
      );
    }

    const result = await seedOrgWithContacts(input);
    const stages = result.pipeline?.stagesRun ?? [];
    const queueStage = stages.find((s) => s.stage === "queue");

    return NextResponse.json({
      organizationId: result.organization.id,
      organizationName: result.organization.name,
      created: result.created,
      contactsCreated: result.contactsCreated,
      contactsUpdated: result.contactsUpdated,
      contactCount: result.contacts.length,
      contacts: result.contacts.map((c) => ({
        id: c.id,
        fullName: c.fullName,
        roleTitle: c.roleTitle,
        email: c.email,
        emailVerificationStatus: c.emailVerificationStatus,
      })),
      pipeline: result.pipeline
        ? {
            status: result.pipeline.status,
            opportunityIds: result.pipeline.opportunityIds,
            queueStage,
            stagesRun: result.pipeline.stagesRun,
          }
        : null,
      manualEnqueue: result.manualEnqueue,
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Server error" }, { status: 500 });
  }
}
