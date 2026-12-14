"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { QueueItemDetail, QueueSidebarItem, RelationshipStage, ResearchFinding } from "@/lib/sales/types";
import { buildMailtoUrl, copyEmailToClipboard, launchMailto } from "@/lib/sales/outreach/mailto";
import { draftToEmailHtml, draftToPlainText, coalesceDraftBody, coalesceDraftSubject, isBlankEmailBody } from "@/lib/sales/outreach/email-body-format";
import { stripEmailSignature } from "@/lib/sales/outreach/signature";
import QueueEmailBodyEditor from "@/components/sales/QueueEmailBodyEditor";
import { contactRoleDescription, fallbackRoleDescription } from "@/lib/sales/contacts/role-description";
import { isGenericMailboxEmail } from "@/lib/sales/dedupe";
import { isOutboundEmailBlocked } from "@/lib/sales/outreach/send-blocklist";
import { FUNNEL_STAGES } from "@/lib/sales/funnel-labels";
import { isParkedOpportunity } from "@/lib/sales/follow-up/parked";
import { apiErrorFromBody, publicErrorMessage, readApiJson } from "@/lib/sales/http-error";
import type { SalesSearchHit } from "@/lib/sales/search/query";
import {
  QUEUE_CATEGORY_CHIPS,
  countQueueCategories,
  matchesQueueCategory,
  parseQueueCategory,
  queueCategoryLabel,
  type QueueCategoryFilter,
} from "@/lib/sales/queue/category";
import { pnwSportsPriorityLabel, type PnwSportsPriorityTier } from "@/lib/sales/queue/pnw-sports-priority";
import { queueSidebarPnwSportsTier } from "@/lib/sales/queue/sidebar";
import {
  QUEUE_FUNNEL_OPTIONS,
  funnelCountsFromStages,
  parseQueueFunnel,
  type QueueFunnelFilter,
} from "@/lib/sales/queue/funnel";
import { matchesWorkingQueue, salesTodayYmd } from "@/lib/sales/queue/priority";
import { sortQueueSidebarItems } from "@/lib/sales/queue/sidebar";
import {
  QUEUE_ADDED_OPTIONS,
  countQueueAdded,
  matchesQueueAdded,
  parseQueueAdded,
  queueItemAddedAt,
  type QueueAddedFilter,
} from "@/lib/sales/queue/added";
import {
  applySelectContactResponse,
  applySelectedContact,
  draftFromMutationPayload,
  isOpenDraftStatus,
  isSentDraftStatus,
  type QueueMutationPayload,
} from "@/lib/sales/queue/optimistic";
import EmailLaunchLink from "@/components/sales/EmailLaunchLink";
import AddOrganizationForm, { AddOrgPlusButton } from "@/components/sales/AddOrganizationForm";
import ScanBusinessCardModal, { ScanCardButton } from "@/components/sales/ScanBusinessCardModal";
import AddContactForm from "@/components/sales/AddContactForm";
import EditContactForm from "@/components/sales/EditContactForm";
import ContactLinkedinRow from "@/components/sales/ContactLinkedinRow";
import { linkedinStatusLabel, readLinkedinState } from "@/lib/sales/linkedin/state";
import SalesSearchBox from "@/components/sales/SalesSearchBox";
import FindMoreContactsForm from "@/components/sales/FindMoreContactsForm";
import QueueOrgWorkspace, { QueueOpportunityNotes } from "@/components/sales/QueueOrgWorkspace";
import GmailThreadLink from "@/components/sales/GmailThreadLink";
import FillQueueClient from "@/components/sales/FillQueueClient";
import QueueFilterSelect from "@/components/sales/QueueFilterSelect";
import { formatFollowUpDay } from "@/lib/sales/follow-up/calendar";
import { outreachLabel } from "@/lib/sales/outreach/contact-outreach";
import { isExternalSentDraft } from "@/lib/sales/outreach/external-sent";
import { parseQueueScope, QUEUE_SCOPE_CHIPS, type QueueScope } from "@/lib/sales/queue/scope";
import {
  QUEUE_CASH_WINDOW_OPTIONS,
  countCashNow,
  matchesQueueCashWindow,
  parseQueueCashWindow,
  type QueueCashWindow,
} from "@/lib/sales/queue/cash-window";
import {
  QUEUE_WORKSTREAM_OPTIONS,
  countQueueWorkstreams,
  matchesQueueWorkstream,
  parseQueueWorkstream,
  type QueueWorkstreamFilter,
} from "@/lib/sales/queue/workstream";
import {
  QUEUE_BUSINESS_OPTIONS,
  countQueueBusiness,
  matchesQueueBusiness,
  parseQueueBusiness,
  type QueueBusinessFilter,
} from "@/lib/sales/queue/business";
import {
  QUEUE_PRODUCT_OPTIONS,
  countQueueProducts,
  matchesQueueProduct,
  parseQueueProduct,
  type QueueProductFilter,
} from "@/lib/sales/queue/product";
import {
  QUEUE_DEAL_OPTIONS,
  countQueueDeals,
  matchesQueueDeal,
  parseQueueDeal,
  type QueueDealFilter,
} from "@/lib/sales/queue/deal-type";
import {
  QUEUE_VALUE_OPTIONS,
  countQueueValues,
  matchesQueueValue,
  parseQueueValue,
  type QueueValueFilter,
} from "@/lib/sales/queue/value";
import {
  QUEUE_SAVED_VIEWS,
  matchingSavedView,
  parseQueueSavedView,
  type QueueSavedViewKey,
} from "@/lib/sales/queue/saved-views";
import {
  BUSINESS_CATEGORIES,
  DEAL_TYPES,
  PRODUCTS,
  type BusinessCategoryKey,
  type DealTypeKey,
  type ProductExperienceKey,
} from "@/lib/sales/business-model";
import { formatUsd } from "@/lib/sales/engines";
import OpportunityPortfolioPanel from "@/components/sales/OpportunityPortfolioPanel";
import { confirmRareDelete } from "@/lib/confirm-rare-delete";

type ActionKey = "approve" | "approve_with_edits" | "reject" | "defer" | "request_more_research" | "mark_duplicate";

function ScoreBadge({ score }: { score: number }) {
  const color =
    score >= 70
      ? "border-[var(--csc-accent)]/50 text-[var(--csc-accent)]"
      : score >= 45
        ? "text-amber-400 border-amber-700"
        : "text-gray-400 border-gray-700";
  return <span className={`rounded-md border px-2 py-0.5 text-sm font-semibold ${color}`}>{score.toFixed(0)}</span>;
}

function findingForContact(
  findings: (ResearchFinding & { sourceUrl: string })[],
  contact: { fullName: string | null }
): (ResearchFinding & { sourceUrl: string }) | null {
  const name = (contact.fullName ?? "").trim();
  if (!name) return null;
  const first = name.split(/\s+/)[0];
  return (
    findings.find((f) => f.claimText.toLowerCase().includes(name.toLowerCase())) ??
    findings.find((f) => first.length > 2 && f.claimText.toLowerCase().includes(first.toLowerCase())) ??
    null
  );
}

export default function ApprovalQueueClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const category = parseQueueCategory(searchParams.get("category"));
  const scope = parseQueueScope(searchParams.get("scope"));
  const funnel = parseQueueFunnel(searchParams.get("funnel"));
  const added = parseQueueAdded(searchParams.get("added"));
  const cashWindow = parseQueueCashWindow(searchParams.get("cash"));
  const workstream = parseQueueWorkstream(searchParams.get("workstream"));
  const business = parseQueueBusiness(searchParams.get("business"));
  const product = parseQueueProduct(searchParams.get("product"));
  const deal = parseQueueDeal(searchParams.get("deal"));
  const value = parseQueueValue(searchParams.get("value"));
  const deepLinkItem = searchParams.get("item");
  const activeSavedView = matchingSavedView({
    scope,
    business,
    deal,
    value,
    cash: cashWindow,
    category,
    product,
  });
  const viewParam = parseQueueSavedView(searchParams.get("view"));
  const [sidebar, setSidebar] = useState<QueueSidebarItem[]>([]);
  const [detailsById, setDetailsById] = useState<Record<string, QueueItemDetail>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<{ id: string; message: string } | null>(null);
  const [detailNonce, setDetailNonce] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [editedSubject, setEditedSubject] = useState("");
  const [editedBody, setEditedBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [improving, setImproving] = useState(false);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const [gmailConnected, setGmailConnected] = useState(false);
  const [gmailEmail, setGmailEmail] = useState<string | null>(null);
  const [gmailSendEnabled, setGmailSendEnabled] = useState(false);
  const [sendConfirmOpen, setSendConfirmOpen] = useState(false);
  const [addOrgOpen, setAddOrgOpen] = useState(false);
  const [addOrgNote, setAddOrgNote] = useState<string | null>(null);
  const [scanCardOpen, setScanCardOpen] = useState(false);
  const [fillQueueOpen, setFillQueueOpen] = useState(false);
  const [jumpToQueueItemId, setJumpToQueueItemId] = useState<string | null>(null);
  const [findContactsOpen, setFindContactsOpen] = useState(false);
  const [findContactsNotice, setFindContactsNotice] = useState<{ itemId: string; message: string } | null>(null);
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [deletingOrg, setDeletingOrg] = useState(false);
  const [nudging, setNudging] = useState(false);
  const [funnelByStage, setFunnelByStage] = useState<Record<RelationshipStage, number>>({
    awareness: 0,
    interest: 0,
    purchase: 0,
    lost: 0,
    parked: 0,
  });
  const copyStatusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sendInFlight = useRef(false);
  const draftIdentityRef = useRef("");

  const showCopyStatus = useCallback((message: string) => {
    if (copyStatusTimer.current) clearTimeout(copyStatusTimer.current);
    setCopyStatus(message);
    copyStatusTimer.current = setTimeout(() => setCopyStatus(null), 6000);
  }, []);

  useEffect(() => {
    return () => {
      if (copyStatusTimer.current) clearTimeout(copyStatusTimer.current);
    };
  }, []);

  // One-shot deep link: /admin/sales/queue?view=commissioned_revenue
  useEffect(() => {
    if (!viewParam) return;
    applySavedView(viewParam);
    // applySavedView is stable enough via replaceFilters; clear ?view= so refresh doesn't re-apply.
    const params = new URLSearchParams(searchParams.toString());
    params.delete("view");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when viewParam appears
  }, [viewParam]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("scope", scope);
      if (funnel !== "all") params.set("funnel", funnel === "purchase" ? "won" : funnel);
      const res = await fetch(`/api/sales/queue?${params.toString()}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(30_000),
      });
      const data = await readApiJson(res);
      if (!res.ok) throw new Error(apiErrorFromBody(data, "Failed to load queue"));
      const body = data as {
        items?: QueueSidebarItem[];
        gmail?: { connected?: boolean; email?: string | null; sendsEnabled?: boolean; sendEnabled?: boolean };
        funnelByStage?: Record<RelationshipStage, number>;
      };
      setSidebar(body.items ?? []);
      if (body.funnelByStage) setFunnelByStage(body.funnelByStage);
      setDetailsById({});
      setGmailConnected(Boolean(body.gmail?.connected));
      setGmailEmail(body.gmail?.email ?? null);
      setGmailSendEnabled(Boolean(body.gmail?.sendsEnabled ?? body.gmail?.sendEnabled));
      setLoadError(null);
      setActionError(null);
      setDetailError(null);
      setEditingContactId(null);
      setSelectedIndex(0);
      setMobileDetailOpen(false);
      if (deepLinkItem) setJumpToQueueItemId(deepLinkItem);
    } catch (err) {
      setLoadError(publicErrorMessage(err, "Failed to load queue"));
    } finally {
      setLoading(false);
    }
  }, [scope, funnel, deepLinkItem]);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const todayYmd = salesTodayYmd();
    const filtered = sidebar.filter(
      (item) =>
        matchesQueueCategory(item, category) &&
        matchesWorkingQueue(item, funnel, todayYmd) &&
        matchesQueueAdded(queueItemAddedAt(item), added) &&
        matchesQueueCashWindow(item, cashWindow) &&
        matchesQueueWorkstream(item, workstream) &&
        matchesQueueBusiness(
          {
            businessCategory: item.businessCategory as BusinessCategoryKey,
            productExperience: item.productExperience,
            dealType: item.dealType,
            revenueEngine: item.revenueEngine,
            flagshipOffer: item.flagshipOffer,
            category: item.category,
            organizationTypeKey: item.organizationTypeKey,
            workstream: item.workstream,
            opportunityTitle: item.opportunityTitle,
          },
          business
        ) &&
        matchesQueueProduct(
          {
            productExperience: item.productExperience as ProductExperienceKey,
            businessCategory: item.businessCategory,
            dealType: item.dealType,
            revenueEngine: item.revenueEngine,
            flagshipOffer: item.flagshipOffer,
            category: item.category,
            workstream: item.workstream,
            opportunityTitle: item.opportunityTitle,
          },
          product
        ) &&
        matchesQueueDeal(
          {
            dealType: item.dealType as DealTypeKey,
            businessCategory: item.businessCategory,
            productExperience: item.productExperience,
            salesInitiative: item.salesInitiative,
            category: item.category,
            organizationTypeKey: item.organizationTypeKey,
            workstream: item.workstream,
          },
          deal
        ) &&
        matchesQueueValue(item.potentialAmount ?? item.suggestedFee, value)
    );
    const pinFocused = (rows: QueueSidebarItem[]) => {
      if (!deepLinkItem || rows.some((row) => row.queueItem.id === deepLinkItem)) return rows;
      const extra = sidebar.find((row) => row.queueItem.id === deepLinkItem);
      return extra ? [extra, ...rows] : rows;
    };
    if (added === "new") {
      return pinFocused([...filtered].sort((a, b) => {
        const aT = Date.parse(queueItemAddedAt(a) ?? "") || 0;
        const bT = Date.parse(queueItemAddedAt(b) ?? "") || 0;
        return bT - aT;
      }));
    }
    return pinFocused(sortQueueSidebarItems(filtered));
  }, [sidebar, category, funnel, added, cashWindow, workstream, business, product, deal, value, deepLinkItem]);
  const categoryCounts = useMemo(() => countQueueCategories(sidebar), [sidebar]);
  const funnelCounts = useMemo(() => funnelCountsFromStages(funnelByStage), [funnelByStage]);
  const addedCounts = useMemo(() => countQueueAdded(sidebar), [sidebar]);
  const cashCounts = useMemo(() => countCashNow(sidebar), [sidebar]);
  const workstreamCounts = useMemo(() => countQueueWorkstreams(sidebar), [sidebar]);
  const businessCounts = useMemo(() => countQueueBusiness(sidebar), [sidebar]);
  const productCounts = useMemo(() => countQueueProducts(sidebar), [sidebar]);
  const dealCounts = useMemo(() => countQueueDeals(sidebar), [sidebar]);
  const valueCounts = useMemo(
    () => countQueueValues(sidebar.map((item) => ({ potentialAmount: item.potentialAmount ?? item.suggestedFee }))),
    [sidebar]
  );

  const selected = visible[selectedIndex] ?? null;
  const selectedId = selected?.queueItem.id ?? null;
  const current = selectedId ? detailsById[selectedId] ?? null : null;

  const draftIdentity = `${current?.queueItem.id ?? ""}:${current?.draft?.id ?? ""}:${current?.contact?.id ?? ""}`;

  // Keep subject/body in sync when the active draft changes (manual contact switch or
  // post-send auto-advance). Must be an effect — syncing during render races TipTap's
  // contentKey update and leaves the previous contact's greeting on screen.
  useEffect(() => {
    if (draftIdentityRef.current === draftIdentity) return;
    draftIdentityRef.current = draftIdentity;
    if (current?.draft) {
      setEditedSubject(coalesceDraftSubject(current.draft.editedSubject, current.draft.aiSubject));
      setEditedBody(stripEmailSignature(coalesceDraftBody(current.draft.editedBody, current.draft.aiBody)));
    } else {
      setEditedSubject("");
      setEditedBody("");
    }
  }, [draftIdentity, current?.draft]);

  const replaceDetail = useCallback((itemId: string, next: QueueItemDetail) => {
    setDetailsById((prev) => ({ ...prev, [itemId]: next }));
  }, []);

  const dropQueueRow = useCallback((itemId: string) => {
    setSidebar((prev) => prev.filter((row) => row.queueItem.id !== itemId));
    setDetailsById((prev) => {
      const { [itemId]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  const dropOrganizationRows = useCallback((organizationId: string) => {
    setSidebar((prev) => prev.filter((row) => row.organizationId !== organizationId));
    setDetailsById((details) => {
      const next: typeof details = {};
      for (const [id, detail] of Object.entries(details)) {
        if (detail.organization?.id !== organizationId) next[id] = detail;
      }
      return next;
    });
  }, []);

  const deleteOrganization = useCallback(async () => {
    if (!current || busy || deletingOrg) return;
    if (!confirmRareDelete("organization", current.organization.name)) return;
    setDeletingOrg(true);
    setActionError(null);
    const organizationId = current.organization.id;
    const organizationName = current.organization.name;
    try {
      const res = await fetch(`/api/sales/organizations/${organizationId}`, { method: "DELETE" });
      const data = await readApiJson(res);
      if (!res.ok) throw new Error(apiErrorFromBody(data, "Could not delete organization"));
      dropOrganizationRows(organizationId);
      setMobileDetailOpen(false);
      showCopyStatus(`Deleted ${organizationName} from the queue.`);
    } catch (err) {
      setActionError(publicErrorMessage(err, "Could not delete organization"));
    } finally {
      setDeletingOrg(false);
    }
  }, [current, busy, deletingOrg, dropOrganizationRows, showCopyStatus]);

  useEffect(() => {
    if (selectedIndex >= visible.length) {
      setSelectedIndex(Math.max(0, visible.length - 1));
    }
  }, [visible.length, selectedIndex]);

  useEffect(() => {
    if (!selectedId || current) {
      setDetailLoading(false);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);
    void (async () => {
      try {
        const res = await fetch(`/api/sales/queue/${selectedId}`, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
        const data = await readApiJson(res);
        if (!res.ok) throw new Error(apiErrorFromBody(data, "Failed to load this organization"));
        if (cancelled) return;
        const detail = (data as { detail?: QueueItemDetail }).detail;
        if (!detail?.queueItem) throw new Error("Failed to load this organization");
        replaceDetail(selectedId, detail);
        setDetailError(null);
      } catch (err) {
        if (!cancelled) {
          setDetailError({
            id: selectedId,
            message: publicErrorMessage(err, "Failed to load this organization"),
          });
        }
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedId, current, replaceDetail, detailNonce]);

  useEffect(() => {
    setSendConfirmOpen(false);
    setFindContactsOpen(false);
    setEditingContactId(null);
  }, [current?.queueItem.id]);

  const selectItem = useCallback((index: number) => {
    setSendConfirmOpen(false);
    setFindContactsOpen(false);
    setEditingContactId(null);
    setSelectedIndex(index);
    setMobileDetailOpen(true);
  }, []);

  const pickFromSearch = useCallback(
    (hit: SalesSearchHit) => {
      if (hit.queueItemId) {
        const inVisible = visible.findIndex((row) => row.queueItem.id === hit.queueItemId);
        if (inVisible >= 0) {
          selectItem(inVisible);
          return;
        }
        if (sidebar.some((row) => row.queueItem.id === hit.queueItemId)) {
          setJumpToQueueItemId(hit.queueItemId);
          setCategory("all");
          return;
        }
        router.push(`/admin/sales/queue?scope=all&item=${encodeURIComponent(hit.queueItemId)}`);
        return;
      }
      router.push(`/admin/sales/organizations/${hit.organizationId}`);
    },
    [visible, sidebar, selectItem, router]
  );

  useEffect(() => {
    if (!jumpToQueueItemId) return;
    const idx = visible.findIndex((row) => row.queueItem.id === jumpToQueueItemId);
    if (idx >= 0) {
      selectItem(idx);
      setJumpToQueueItemId(null);
    }
  }, [jumpToQueueItemId, visible, selectItem]);

  const persistDraftSnapshot = useCallback(
    async (itemId: string, subject: string, body: string, draftId?: string | null) => {
      const cleanedEditedBody = stripEmailSignature(body);
      const res = await fetch(`/api/sales/queue/${itemId}/save-draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          editedSubject: subject,
          editedBody: cleanedEditedBody,
          ...(draftId ? { draftId } : {}),
        }),
      });
      const data = await readApiJson(res);
      if (!res.ok) throw new Error(apiErrorFromBody(data, "Save failed"));
    },
    []
  );

  const persistDraft = useCallback(async () => {
    if (!current?.draft || busy) return;
    if (isBlankEmailBody(editedBody) && !isBlankEmailBody(current.draft.aiBody)) return;
    await persistDraftSnapshot(current.queueItem.id, editedSubject, editedBody, current.draft.id);
  }, [current, busy, editedSubject, editedBody, persistDraftSnapshot]);

  const selectContact = useCallback(
    (contactId: string) => {
      if (!current || current.contact?.id === contactId) return;
      setSendConfirmOpen(false);
      setActionError(null);
      const itemId = current.queueItem.id;
      const prevSubject = editedSubject;
      const prevBody = editedBody;
      const prevDraftId = current.draft?.id ?? null;
      const switched = applySelectedContact(current, contactId);
      if (switched) {
        replaceDetail(itemId, switched);
        const d = switched.draft;
        if (d) {
          setEditedSubject(coalesceDraftSubject(d.editedSubject, d.aiSubject));
          setEditedBody(stripEmailSignature(coalesceDraftBody(d.editedBody, d.aiBody)));
        }
      }
      void (async () => {
        try {
          await persistDraftSnapshot(itemId, prevSubject, prevBody, prevDraftId).catch(() => undefined);
          const res = await fetch(`/api/sales/queue/${itemId}/select-contact`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contactId }),
          });
          const data = (await readApiJson(res)) as QueueMutationPayload;
          if (!res.ok) throw new Error(apiErrorFromBody(data, "Could not switch contact"));
          setDetailsById((prev) => {
            const item = prev[itemId];
            if (!item) return prev;
            return { ...prev, [itemId]: applySelectContactResponse(item, data, contactId) };
          });
          const d = draftFromMutationPayload(data);
          if (d) {
            setEditedSubject(coalesceDraftSubject(d.editedSubject, d.aiSubject));
            setEditedBody(stripEmailSignature(coalesceDraftBody(d.editedBody, d.aiBody)));
          }
        } catch (err) {
          setActionError(publicErrorMessage(err, "Could not switch contact"));
        }
      })();
    },
    [current, editedSubject, editedBody, persistDraftSnapshot, replaceDetail]
  );

  const executeDecision = useCallback(
    async (action: ActionKey) => {
      if (!current || busy || sendInFlight.current) return;

      const aiSubject = current.draft?.aiSubject ?? "";
      const aiBody = stripEmailSignature(current.draft?.aiBody ?? "");
      const cleanedEditedBody = stripEmailSignature(editedBody);
      const finalSubject = current.draft ? editedSubject : "";
      const finalBody = current.draft ? cleanedEditedBody : "";
      const differedFromAi =
        Boolean(current.draft) &&
        (finalSubject.trim() !== aiSubject.trim() || finalBody.trim() !== aiBody.trim());
      const isApprove = action === "approve" || action === "approve_with_edits";
      const effectiveAction: ActionKey =
        isApprove && differedFromAi ? "approve_with_edits" : action;

      if (
        !gmailConnected &&
        isApprove &&
        current.contact?.email &&
        current.draft &&
        !isOutboundEmailBlocked(current.contact.email)
      ) {
        const to = current.contact.email;
        const plainBody = draftToPlainText(finalBody);
        launchMailto(buildMailtoUrl(to, finalSubject, plainBody));
        copyEmailToClipboard(to, finalSubject, plainBody, draftToEmailHtml(finalBody)).catch(() => undefined);
      }
      if (isApprove && current.contact?.email && isOutboundEmailBlocked(current.contact.email)) {
        setActionError(`Hard block: will not send to ${current.contact.email}.`);
        setSendConfirmOpen(false);
        return;
      }

      if (isApprove) sendInFlight.current = true;
      setBusy(true);
      setSendConfirmOpen(false);
      setActionError(null);
      try {
        const res = await fetch(`/api/sales/queue/${current.queueItem.id}/decision`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: effectiveAction,
            notes: null,
            ...(isApprove ? { confirmed: true } : {}),
            ...(isApprove && current.draft
              ? { editedSubject: finalSubject, editedBody: finalBody }
              : {}),
          }),
        });
        const data = await readApiJson(res);
        if (!res.ok) throw new Error(apiErrorFromBody(data, "Decision failed"));
        const body = data as { remaining?: boolean; detail?: QueueItemDetail; gmail?: { sent?: boolean; email?: string } };
        if (body.gmail?.sent) showCopyStatus(`Sent via Gmail${body.gmail.email ? ` (${body.gmail.email})` : ""}`);
        if (body.remaining) {
          // Keep the org in To send while other contacts still have drafts — even if
          // the slim response omitted `detail` (clear cache so the item fetch reloads).
          if (body.detail) {
            // Reset identity so the draft-sync effect always reloads subject/body for the
            // next contact even if React batches oddly with the TipTap editor.
            draftIdentityRef.current = "";
            replaceDetail(current.queueItem.id, body.detail);
            const nextDraft = draftFromMutationPayload(body) ?? body.detail.draft ?? null;
            if (nextDraft) {
              setEditedSubject(coalesceDraftSubject(nextDraft.editedSubject, nextDraft.aiSubject));
              setEditedBody(stripEmailSignature(coalesceDraftBody(nextDraft.editedBody, nextDraft.aiBody)));
            }
          } else {
            draftIdentityRef.current = "";
            const keepId = current.queueItem.id;
            setDetailsById((prev) => {
              const { [keepId]: _removed, ...rest } = prev;
              return rest;
            });
            setDetailNonce((n) => n + 1);
          }
        } else {
          dropQueueRow(current.queueItem.id);
          setMobileDetailOpen(false);
        }
      } catch (err) {
        setActionError(publicErrorMessage(err, "Decision failed"));
      } finally {
        sendInFlight.current = false;
        setBusy(false);
      }
    },
    [current, busy, editedSubject, editedBody, showCopyStatus, gmailConnected, replaceDetail, dropQueueRow]
  );

  const requestSend = useCallback(() => {
    if (!current || busy || !current.draft) return;
    const alreadySent = (current.contactDrafts ?? []).some(
      (d) => d.contactId === current.contact?.id && isSentDraftStatus(d.status)
    );
    if (alreadySent) return;
    setSendConfirmOpen(true);
  }, [current, busy]);

  const draftNudge = useCallback(async () => {
    if (!current?.opportunity.id || !current.contact?.id || busy || nudging) return;
    setNudging(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/sales/opportunities/${current.opportunity.id}/nudge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactId: current.contact.id }),
      });
      const data = await readApiJson(res);
      if (!res.ok) throw new Error(apiErrorFromBody(data, "Could not draft follow-up"));
      const queueItemId = (data as { queueItemId?: string }).queueItemId;
      if (!queueItemId) throw new Error("Follow-up drafted but no queue item returned");
      showCopyStatus("Follow-up draft ready — review and send.");
      // Jump to the new pending nudge under To send (clear stage filter).
      const params = new URLSearchParams(searchParams.toString());
      params.delete("funnel");
      params.delete("scope");
      params.set("item", queueItemId);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      setJumpToQueueItemId(queueItemId);
      if (funnel === "all" && scope === "to_send") {
        await load();
      }
    } catch (err) {
      setActionError(publicErrorMessage(err, "Could not draft follow-up"));
    } finally {
      setNudging(false);
    }
  }, [current, busy, nudging, showCopyStatus, searchParams, router, pathname, funnel, scope, load]);

  const markContactVerified = useCallback(
    (contactId: string, options?: { force?: boolean }) => {
      if (!current || busy) return;
      setActionError(null);
      const itemId = current.queueItem.id;
      const snapshot = current;
      const force = Boolean(options?.force);
      const patchContact = <T extends { id: string; emailVerificationStatus: string }>(c: T): T =>
        c.id === contactId ? { ...c, emailVerificationStatus: "verified_deliverable" } : c;
      replaceDetail(itemId, {
        ...current,
        contacts: (current.contacts ?? []).map(patchContact),
        contact: current.contact ? patchContact(current.contact) : current.contact,
      });
      void (async () => {
        try {
          const res = await fetch(`/api/sales/contacts/${contactId}/verify`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(force ? { force: true } : {}),
          });
          const data = await readApiJson(res);
          if (!res.ok) throw new Error(apiErrorFromBody(data, "Could not verify contact"));
          const updated = (data as { contact?: typeof current.contact }).contact;
          if (updated) {
            replaceDetail(itemId, {
              ...snapshot,
              contacts: (snapshot.contacts ?? []).map((c) => (c.id === contactId ? { ...c, ...updated } : c)),
              contact:
                snapshot.contact?.id === contactId ? { ...snapshot.contact, ...updated } : snapshot.contact,
            });
          }
          if (force) showCopyStatus("Bounce overridden — address marked verified. You can send.");
        } catch (err) {
          replaceDetail(itemId, snapshot);
          setActionError(publicErrorMessage(err, "Could not verify contact"));
        }
      })();
    },
    [current, busy, replaceDetail, showCopyStatus]
  );

  const moveFunnel = useCallback(
    (stage: RelationshipStage) => {
      if (!current) return;
      const itemId = current.queueItem.id;
      const previous = current.opportunity.relationshipStage;
      const wasParked = isParkedOpportunity(current.opportunity);
      const nextMeta = { ...(current.opportunity.importMetadata ?? {}) };
      delete nextMeta.parkedFollowUp;
      delete nextMeta.followUpCalendarEventId;
      replaceDetail(itemId, {
        ...current,
        opportunity: { ...current.opportunity, relationshipStage: stage, importMetadata: nextMeta },
      });
      setSidebar((rows) =>
        rows.map((row) =>
          row.queueItem.id === itemId ? { ...row, relationshipStage: stage, parked: false } : row
        )
      );
      showCopyStatus(`Moved to ${FUNNEL_STAGES.find((s) => s.key === stage)?.label ?? stage}.`);
      void (async () => {
        try {
          const res = await fetch(`/api/sales/opportunities/${current.opportunity.id}/stage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ stage }),
          });
          const data = await readApiJson(res);
          if (!res.ok) throw new Error(apiErrorFromBody(data, "Could not move funnel"));
          // Lost / Won leave Follow-ups; refresh the due list so the card disappears.
          if (scope === "due" && stage !== "awareness" && stage !== "interest") {
            void load();
          }
        } catch (err) {
          replaceDetail(itemId, { ...current, opportunity: { ...current.opportunity, relationshipStage: previous } });
          setSidebar((rows) =>
            rows.map((row) =>
              row.queueItem.id === itemId ? { ...row, relationshipStage: previous, parked: wasParked } : row
            )
          );
          setActionError(publicErrorMessage(err, "Could not move funnel"));
        }
      })();
    },
    [current, showCopyStatus, replaceDetail, scope, load]
  );

  const improveDraft = useCallback(async () => {
    if (!current?.draft || busy || improving) return;
    setImproving(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/sales/queue/${current.queueItem.id}/improve-draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: editedSubject, body: draftToPlainText(editedBody) }),
      });
      const data = (await readApiJson(res)) as QueueMutationPayload;
      if (!res.ok) throw new Error(apiErrorFromBody(data, "Improve failed"));
      const saved = draftFromMutationPayload(data);
      if (!saved) throw new Error("Improve failed — no draft returned");
      replaceDetail(current.queueItem.id, { ...current, draft: saved });
      setEditedSubject(coalesceDraftSubject(saved.editedSubject, saved.aiSubject));
      setEditedBody(stripEmailSignature(coalesceDraftBody(saved.editedBody, saved.aiBody)));
      showCopyStatus("AI rewrite saved as a draft — not sent. Edit further if you want.");
    } catch (err) {
      setActionError(publicErrorMessage(err, "Improve failed"));
    } finally {
      setImproving(false);
    }
  }, [current, busy, improving, editedSubject, editedBody, showCopyStatus, replaceDetail]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (sendConfirmOpen) {
        if (e.key === "Escape") {
          e.preventDefault();
          setSendConfirmOpen(false);
        }
        return;
      }
      if (findContactsOpen) {
        if (e.key === "Escape") {
          e.preventDefault();
          setFindContactsOpen(false);
        }
        return;
      }
      const target = e.target as HTMLElement;
      if (target?.closest("input, textarea, select, [contenteditable='true'], .ProseMirror")) return;
      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(Math.max(0, visible.length - 1), i + 1));
        setMobileDetailOpen(true);
      } else if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(0, i - 1));
        setMobileDetailOpen(true);
      } else if (e.key === "Escape" && mobileDetailOpen) {
        e.preventDefault();
        setMobileDetailOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible.length, mobileDetailOpen, sendConfirmOpen, findContactsOpen]);

  useEffect(() => {
    if (jumpToQueueItemId) return;
    setSelectedIndex(0);
    setMobileDetailOpen(false);
  }, [category, scope, funnel, added, cashWindow, workstream, business, product, deal, value, jumpToQueueItemId]);

  function replaceFilters(mutate: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(searchParams.toString());
    mutate(params);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function setCategory(next: QueueCategoryFilter) {
    replaceFilters((params) => {
      if (next === "all") params.delete("category");
      else params.set("category", next);
    });
  }

  function setScope(next: QueueScope) {
    replaceFilters((params) => {
      if (next === "to_send") params.delete("scope");
      else params.set("scope", next);
      params.delete("item");
    });
  }

  function setFunnel(next: QueueFunnelFilter) {
    replaceFilters((params) => {
      if (next === "all") params.delete("funnel");
      else params.set("funnel", next === "purchase" ? "won" : next);
    });
  }

  function setAdded(next: QueueAddedFilter) {
    replaceFilters((params) => {
      if (next === "all") params.delete("added");
      else params.set("added", next);
    });
  }

  function setCashWindow(next: QueueCashWindow) {
    replaceFilters((params) => {
      if (next === "all") params.delete("cash");
      else params.set("cash", "now");
      // Cash-now spans to-send and follow-ups — show the full scoped list.
      if (next === "cash_now" && scope === "to_send") params.set("scope", "all");
    });
  }

  function setWorkstream(next: QueueWorkstreamFilter) {
    replaceFilters((params) => {
      if (next === "all") params.delete("workstream");
      else params.set("workstream", next);
    });
  }

  function setBusiness(next: QueueBusinessFilter) {
    replaceFilters((params) => {
      if (next === "all") params.delete("business");
      else params.set("business", next);
    });
  }

  function setProduct(next: QueueProductFilter) {
    replaceFilters((params) => {
      if (next === "all") params.delete("product");
      else params.set("product", next);
    });
  }

  function setDeal(next: QueueDealFilter) {
    replaceFilters((params) => {
      if (next === "all") params.delete("deal");
      else params.set("deal", next);
    });
  }

  function setValue(next: QueueValueFilter) {
    replaceFilters((params) => {
      if (next === "all") params.delete("value");
      else params.set("value", next);
    });
  }

  function applySavedView(key: QueueSavedViewKey) {
    const view = QUEUE_SAVED_VIEWS.find((v) => v.key === key);
    if (!view) return;
    replaceFilters((params) => {
      // Reset lenses this view owns, then apply its presets.
      params.delete("business");
      params.delete("product");
      params.delete("deal");
      params.delete("value");
      params.delete("cash");
      params.delete("category");
      params.delete("item");
      const p = view.params;
      if (p.scope === "to_send" || p.scope == null) params.delete("scope");
      else if (p.scope) params.set("scope", p.scope);
      if (p.category && p.category !== "all") params.set("category", p.category);
      if (p.product && p.product !== "all") params.set("product", p.product);
      if (p.business && p.business !== "all") params.set("business", p.business);
      if (p.deal && p.deal !== "all") params.set("deal", p.deal);
      if (p.value && p.value !== "all") params.set("value", p.value);
      if (p.cash === "cash_now") params.set("cash", "now");
    });
  }

  const pendingCount = visible.length;
  const selectedAlreadySent = Boolean(
    current &&
      (current.contactDrafts ?? []).some(
        (d) => d.contactId === current.contact?.id && isSentDraftStatus(d.status)
      )
  );
  const conversationThreadId =
    (current?.contact?.id ? current.contactOutreach?.[current.contact.id]?.gmailThreadId : null) ||
    current?.opportunity.gmailThreadId ||
    null;
  const conversationSnippet =
    (current?.contact?.id ? current.contactOutreach?.[current.contact.id]?.snippet : null) ||
    null;
  const externalSentDraft = isExternalSentDraft(current?.draft);
  const showSendableDraft = Boolean(
    current?.draft &&
      !externalSentDraft &&
      current.queueItem.status === "pending" &&
      !selectedAlreadySent
  );
  const canDraftNudge = Boolean(
    current?.contact?.id &&
      current.contact.email &&
      current.opportunity.lastOutboundAt &&
      current.opportunity.relationshipStage !== "purchase" &&
      current.opportunity.relationshipStage !== "lost" &&
      current.opportunity.relationshipStage !== "parked" &&
      !current.opportunity.importMetadata?.parkedFollowUp &&
      !showSendableDraft
  );

  const addOrgModal = (
    <AddOrganizationForm
      open={addOrgOpen}
      onClose={() => setAddOrgOpen(false)}
      onQueued={() => void load()}
      onFinished={(result) => {
        setAddOrgNote(result.message);
        if (!result.queueItemId) void load();
      }}
    />
  );
  const scanCardModal = (
    <ScanBusinessCardModal
      open={scanCardOpen}
      onClose={() => setScanCardOpen(false)}
      onSaved={(result) => {
        if (result.queueItemId) setJumpToQueueItemId(result.queueItemId);
        void load();
      }}
    />
  );

  const pageHeader = (
    <div className="mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <p className="csc-eyebrow">Prospecting</p>
        <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">Queue</h1>
        <p className="mt-1 max-w-xl text-sm text-gray-400">
          Anthem conferences lead, including ones that still need an email. Parked deals and future reminders stay off this list until their date.
        </p>
        {addOrgNote ? <p className="mt-2 text-sm text-[var(--csc-accent)]">{addOrgNote}</p> : null}
      </div>
      <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
        <SalesSearchBox onPick={pickFromSearch} />
        <ScanCardButton onClick={() => setScanCardOpen(true)} />
        <AddOrgPlusButton onClick={() => setAddOrgOpen(true)} />
      </div>
    </div>
  );

  const filterBar = (
    <div className="mb-4 space-y-3">
      <div className="-mx-3 flex items-center gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        {QUEUE_SAVED_VIEWS.map((view) => {
          const active = activeSavedView === view.key;
          return (
            <button
              key={view.key}
              type="button"
              title={view.description}
              onClick={() => applySavedView(view.key)}
              className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-[var(--csc-accent)]/60 bg-[var(--csc-accent)]/15 text-[var(--csc-accent)]"
                  : "border-white/15 bg-transparent text-gray-300 hover:border-[var(--csc-accent)] hover:text-white"
              }`}
            >
              {view.label}
            </button>
          );
        })}
      </div>
      <div className="-mx-3 flex items-center gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        <div className="flex shrink-0 items-center gap-2">
          <QueueFilterSelect
            label="Business"
            value={business}
            options={QUEUE_BUSINESS_OPTIONS.map((opt) => ({
              key: opt.key,
              label: opt.label,
              count: businessCounts[opt.key],
            }))}
            onChange={setBusiness}
          />
          <QueueFilterSelect
            label="Product"
            value={product}
            options={QUEUE_PRODUCT_OPTIONS.map((opt) => ({
              key: opt.key,
              label: opt.label,
              count: productCounts[opt.key],
            }))}
            onChange={setProduct}
          />
          <QueueFilterSelect
            label="Deal type"
            value={deal}
            options={QUEUE_DEAL_OPTIONS.map((opt) => ({
              key: opt.key,
              label: opt.label,
              count: dealCounts[opt.key],
            }))}
            onChange={setDeal}
          />
          <QueueFilterSelect
            label="Value"
            value={value}
            options={QUEUE_VALUE_OPTIONS.map((opt) => ({
              key: opt.key,
              label: opt.label,
              count: valueCounts[opt.key],
            }))}
            onChange={setValue}
          />
          <QueueFilterSelect
            label="Work"
            value={workstream}
            options={QUEUE_WORKSTREAM_OPTIONS.map((opt) => ({
              key: opt.key,
              label: opt.label,
              count: workstreamCounts[opt.key],
            }))}
            onChange={setWorkstream}
          />
          <QueueFilterSelect
            label="Timing"
            value={cashWindow}
            options={QUEUE_CASH_WINDOW_OPTIONS.map((opt) => ({
              key: opt.key,
              label: opt.label,
              count: cashCounts[opt.key],
            }))}
            onChange={setCashWindow}
          />
          <QueueFilterSelect
            label="Category"
            value={category}
            options={QUEUE_CATEGORY_CHIPS.map((chip) => ({
              key: chip.key,
              label: chip.label,
              count: categoryCounts[chip.key],
            }))}
            onChange={setCategory}
          />
          <QueueFilterSelect
            label="Funnel"
            value={funnel}
            options={QUEUE_FUNNEL_OPTIONS.map((opt) => ({
              key: opt.key,
              label: opt.label,
              count: funnelCounts[opt.key],
            }))}
            onChange={setFunnel}
          />
          <QueueFilterSelect
            label="Added"
            value={added}
            options={QUEUE_ADDED_OPTIONS.map((opt) => ({
              key: opt.key,
              label: opt.label,
              count: addedCounts[opt.key],
            }))}
            onChange={setAdded}
          />
          <QueueFilterSelect
            label="Queue"
            value={scope}
            options={QUEUE_SCOPE_CHIPS.map((chip) => ({
              key: chip.key,
              label: chip.label,
            }))}
            onChange={setScope}
          />
        </div>
        <button
          type="button"
          onClick={() => setFillQueueOpen((v) => !v)}
          className="shrink-0 rounded-lg border border-white/15 bg-transparent px-3 py-1.5 text-xs font-medium text-gray-300 transition-colors hover:border-[var(--csc-accent)] hover:text-white"
        >
          {fillQueueOpen ? "Hide fill queue" : "Fill queue"}
        </button>
      </div>
      {fillQueueOpen ? (
        <div className="rounded-xl border border-[var(--csc-row-divider)] bg-black">
          <FillQueueClient variant="panel" />
        </div>
      ) : null}
    </div>
  );

  if (loading) {
    return (
      <div className="w-full text-white">
        {pageHeader}
        {filterBar}
        {addOrgModal}
        {scanCardModal}
        <p className="text-gray-400">Loading queue…</p>
      </div>
    );
  }
  if (loadError) {
    return (
      <div className="w-full text-white">
        {pageHeader}
        {filterBar}
        {addOrgModal}
        {scanCardModal}
        <div className="rounded-xl border border-red-800 bg-red-950/40 p-6">
          <p className="text-red-300">{loadError}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 rounded-md border border-red-700 px-3 py-1.5 text-sm text-red-100 hover:bg-red-900/40"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (sidebar.length === 0) {
    return (
      <div className="w-full text-white">
        {pageHeader}
        {filterBar}
        {addOrgModal}
        {scanCardModal}
        <div className="rounded-xl border border-gray-800 bg-gray-900/40 p-8 text-center text-gray-400">
          Queue is empty. Add an organization with +, or use Fill queue to generate leads.
        </div>
      </div>
    );
  }

  return (
    <div className="w-full text-white">
      {pageHeader}
      {filterBar}
      {addOrgModal}
        {scanCardModal}
      {actionError && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-300">
          <p className="min-w-0 flex-1">{actionError}</p>
          {current?.contact?.id && /will bounce/i.test(actionError) ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => markContactVerified(current.contact!.id, { force: true })}
              className="shrink-0 rounded-lg border border-red-700/80 bg-black/40 px-3 py-1.5 text-xs font-semibold text-red-100 hover:border-red-500 hover:text-white disabled:opacity-50"
            >
              Override bounce
            </button>
          ) : null}
        </div>
      )}
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
      <div className={`rounded-xl border border-gray-800 ${mobileDetailOpen ? "hidden lg:block" : "block"}`}>
        <div className="border-b border-gray-800 px-4 py-3 text-sm text-gray-400">
          {funnel !== "all"
            ? `${pendingCount} in ${QUEUE_FUNNEL_OPTIONS.find((o) => o.key === funnel)?.label ?? funnel}`
            : scope === "due"
              ? `${pendingCount} follow-ups`
              : scope === "all"
                ? `${pendingCount} orgs`
                : category === "all" &&
                    added === "all" &&
                    product === "all" &&
                    business === "all" &&
                    deal === "all" &&
                    value === "all" &&
                    cashWindow === "all" &&
                    workstream === "all"
                  ? `${pendingCount} to work · Anthem conferences first`
                  : added === "new" && category === "all"
                    ? `${pendingCount} added in last 7 days`
                    : `${pendingCount} filtered · ${sidebar.length} total`}
        </div>
        {visible.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-gray-500">
            No matches for these filters.
          </p>
        ) : (
        <ul className="max-h-[75vh] overflow-y-auto overscroll-contain">
          {visible.map((item, i) => (
            <li key={item.queueItem.id}>
              <button
                type="button"
                onClick={() => selectItem(i)}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 border-b border-gray-800 px-4 py-3 text-left text-sm touch-manipulation ${
                  i === selectedIndex ? "bg-gray-800 text-white" : "text-gray-300 hover:bg-gray-900 active:bg-gray-800"
                }`}
              >
                <span className="min-w-0 flex-1 truncate">
                  <span className="block truncate font-medium">
                    {item.queueItem.kind === "nudge" && <span className="mr-1 text-amber-400">Nudge · </span>}
                    {item.organizationName}
                  </span>
                  <span className="block truncate text-xs text-gray-500">{item.opportunityTitle}</span>
                  <span className="mt-0.5 block truncate text-[11px] uppercase tracking-wide text-gray-600">
                    {item.needsContact ? (
                      <span className="text-[var(--csc-accent)]">Needs email · </span>
                    ) : null}
                    {(() => {
                      const pnwTier = queueSidebarPnwSportsTier(item) as PnwSportsPriorityTier;
                      const pnwLabel = pnwSportsPriorityLabel(pnwTier);
                      return pnwLabel ? (
                        <span className="text-[var(--csc-accent)]">{pnwLabel} · </span>
                      ) : null;
                    })()}
                    {item.businessCategory in BUSINESS_CATEGORIES
                      ? BUSINESS_CATEGORIES[item.businessCategory as BusinessCategoryKey].shortLabel
                      : queueCategoryLabel(parseQueueCategory(item.category))}
                    {item.productExperience in PRODUCTS
                      ? ` · ${PRODUCTS[item.productExperience as ProductExperienceKey].label}`
                      : ""}
                    {item.dealType in DEAL_TYPES
                      ? ` · ${DEAL_TYPES[item.dealType as DealTypeKey].shortLabel}`
                      : ""}
                    {item.editionBloom ? ` · ${item.editionBloom}` : ""}
                    {(item.potentialAmount ?? item.suggestedFee) != null
                      ? ` · ${formatUsd((item.potentialAmount ?? item.suggestedFee) as number)}`
                      : ""}
                    {item.qualificationScore >= 3 ? " · qualified" : item.qualificationScore > 0 ? ` · Q${item.qualificationScore}` : ""}
                    {item.eventDateEstimate ? ` · ${item.eventDateEstimate}` : ""}
                    {item.outreachKind === "replied" ? " · replied" : item.outreachKind === "sent" ? " · sent" : item.outreachKind === "bounced" ? " · bounced" : ""}
                    {item.followUpDue ? " · due" : item.nextFollowUpAt ? ` · ${formatFollowUpDay(item.nextFollowUpAt)}` : ""}
                  </span>
                </span>
                {item.totalScore != null ? (
                  <ScoreBadge score={item.totalScore} />
                ) : item.draftConfidence != null ? (
                  <span className="rounded-md border border-gray-700 px-2 py-0.5 text-xs text-gray-400">
                    {Math.round(item.draftConfidence * 100)}%
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
        )}
      </div>

      {(current || selected) && (
        <div className={`rounded-xl border border-gray-800 p-4 sm:p-6 ${mobileDetailOpen ? "block" : "hidden lg:block"}`}>
          <button
            type="button"
            onClick={() => setMobileDetailOpen(false)}
            className="mb-4 inline-flex items-center gap-1 rounded-md border border-gray-700 px-3 py-2 text-sm text-gray-200 touch-manipulation lg:hidden"
          >
            ← Back to queue
          </button>

          {!current && (
            <div>
              <h2 className="text-xl font-semibold text-white">{selected?.organizationName}</h2>
              <p className="text-sm text-gray-400">{selected?.opportunityTitle}</p>
              {detailLoading || detailError?.id !== selectedId ? (
                <p className="mt-4 text-sm text-gray-400">Loading contacts…</p>
              ) : (
                <div className="mt-4">
                  <p className="text-sm text-red-300">{detailError?.message ?? "Could not load this organization."}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailError(null);
                      setDetailNonce((n) => n + 1);
                    }}
                    className="mt-3 rounded-md border border-gray-700 px-3 py-1.5 text-sm text-gray-200 hover:bg-gray-800"
                  >
                    Retry
                  </button>
                </div>
              )}
            </div>
          )}

          {current && (
          <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-white">
                {current.queueItem.kind === "nudge" && (
                  <span className="mr-2 rounded-md border border-amber-700 px-2 py-0.5 text-xs font-medium text-amber-300">
                    Nudge
                  </span>
                )}
                {current.organization.name}
              </h2>
              <p className="text-sm text-gray-400">
                {current.organizationTypeLabel ?? "Type unknown"} · {current.opportunity.title}
                {current.opportunityTypeLabel ? ` (${current.opportunityTypeLabel})` : ""}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                {gmailConnected ? (
                  <>
                    Gmail {gmailEmail ? `(${gmailEmail})` : "connected"}
                    {!gmailSendEnabled ? " · sends paused" : ""}
                    {" · "}
                    <Link href="/admin/sales" className="underline">
                      settings
                    </Link>
                  </>
                ) : (
                  <>
                    Gmail not connected ·{" "}
                    <Link href="/admin/sales" className="underline">
                      Connect
                    </Link>
                  </>
                )}
              </p>
            </div>
            <div className="text-right">
              {current.score ? (
                <>
                  <ScoreBadge score={current.score.totalScore} />
                  <p className="mt-1 text-xs text-gray-500">confidence: {current.score.confidence}</p>
                </>
              ) : (
                <p className="text-sm text-gray-500">No score yet</p>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">Funnel</span>
            {FUNNEL_STAGES.map((s) => {
              const dealParked = isParkedOpportunity(current.opportunity);
              const active = !dealParked && current.opportunity.relationshipStage === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  disabled={busy}
                  aria-pressed={active}
                  onClick={() => {
                    if (!active) void moveFunnel(s.key);
                  }}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? "bg-[var(--csc-accent)] text-black"
                      : "border border-white/15 bg-transparent text-gray-300 hover:border-[var(--csc-accent)] hover:text-white"
                  } disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  {s.label}
                </button>
              );
            })}
            {isParkedOpportunity(current.opportunity) ? (
              <span className="rounded-full bg-[var(--csc-accent)] px-2.5 py-1 text-[11px] font-semibold text-black">
                Parked
              </span>
            ) : null}
          </div>

          <OpportunityPortfolioPanel
            opportunityId={current.opportunity.id}
            importMetadata={current.opportunity.importMetadata}
            showDealForecast
            showDealEconomics={current.opportunity.relationshipStage === "purchase"}
            onUpdated={({ importMetadata, revenueEngine, flagshipOffer, dealForecast }) => {
              replaceDetail(current.queueItem.id, {
                ...current,
                opportunity: { ...current.opportunity, importMetadata },
              });
              setSidebar((rows) =>
                rows.map((row) =>
                  row.queueItem.id === current.queueItem.id
                    ? {
                        ...row,
                        revenueEngine,
                        flagshipOffer,
                        potentialAmount: dealForecast.potentialAmount,
                      }
                    : row
                )
              );
            }}
          />

          {current.opportunity.id ? (
            <QueueOrgWorkspace
              organization={current.organization}
              opportunity={current.opportunity}
              onOrganizationSaved={(organization) => {
                replaceDetail(current.queueItem.id, {
                  ...current,
                  organization,
                });
              }}
              onFollowUpSaved={(nextFollowUpAt) => {
                replaceDetail(current.queueItem.id, {
                  ...current,
                  opportunity: { ...current.opportunity, nextFollowUpAt },
                });
              }}
              onParked={(update) => {
                replaceDetail(current.queueItem.id, {
                  ...current,
                  opportunity: {
                    ...current.opportunity,
                    nextFollowUpAt: update.nextFollowUpAt,
                    relationshipStage: update.relationshipStage ?? current.opportunity.relationshipStage,
                    importMetadata: update.importMetadata,
                  },
                });
                setSidebar((rows) =>
                  rows.map((row) =>
                    row.queueItem.id === current.queueItem.id
                      ? {
                          ...row,
                          parked: update.parked,
                          relationshipStage: update.relationshipStage ?? row.relationshipStage,
                          nextFollowUpAt: update.nextFollowUpAt,
                        }
                      : row
                  )
                );
                showCopyStatus(
                  update.parked
                    ? "Parked. The check-in is drafted and on your calendar. Nothing was emailed."
                    : "Returned to the pipeline."
                );
              }}
            />
          ) : null}

          <div className="mt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Contacts{(current.contacts?.length ?? 0) > 1 ? ` (${current.contacts.length})` : ""}
            </h3>
            {(current.contacts ?? []).length > 0 ? (
              <ul className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
                {(current.contacts ?? []).map((c) => {
                  const selected = current.contact?.id === c.id;
                  const sent = (current.contactDrafts ?? []).some(
                    (d) => d.contactId === c.id && isSentDraftStatus(d.status)
                  );
                  const outreach = current.contactOutreach?.[c.id];
                  const outreachChip = outreachLabel(outreach);
                  const hasDraft = !sent && !outreach?.sentAt && (current.contactDrafts ?? []).some(
                    (d) => d.contactId === c.id && isOpenDraftStatus(d.status)
                  );
                  const blurb = contactRoleDescription(c) ?? fallbackRoleDescription(c.roleTitle, c.email);
                  const source = findingForContact(current.findings ?? [], c);
                  if (editingContactId === c.id) {
                    return (
                      <li key={c.id} className="relative md:col-span-2 xl:col-span-3">
                        <EditContactForm
                          contact={c}
                          queueItemId={current.queueItem.id}
                          onCancel={() => setEditingContactId(null)}
                          onSaved={(detail, message) => {
                            setEditingContactId(null);
                            if (detail) {
                              draftIdentityRef.current = "";
                              replaceDetail(current.queueItem.id, detail);
                              const d = detail.draft;
                              if (d) {
                                setEditedSubject(coalesceDraftSubject(d.editedSubject, d.aiSubject));
                                setEditedBody(stripEmailSignature(coalesceDraftBody(d.editedBody, d.aiBody)));
                              }
                              if (detail.queueItem.id !== current.queueItem.id) {
                                setJumpToQueueItemId(detail.queueItem.id);
                                if (scope !== "all" && scope !== "to_send") setScope("to_send");
                              }
                            }
                            showCopyStatus(message);
                          }}
                        />
                      </li>
                    );
                  }
                  return (
                    <li key={c.id} className="relative">
                      <div
                        className={`rounded-lg border px-3 py-2 text-sm ${
                          selected
                            ? "border-[var(--csc-accent)]/50 bg-[var(--csc-accent)]/10 text-white"
                            : "border-white/10 bg-black text-gray-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            disabled={busy || selected || !c.email || c.emailVerificationStatus === "invalid"}
                            onClick={() => void selectContact(c.id)}
                            title={
                              !c.email
                                ? c.linkedinUrl
                                  ? "No email. Use the LinkedIn buttons below, or find an email first."
                                  : "Add an email before selecting this contact"
                                : c.emailVerificationStatus === "invalid"
                                  ? "Override bounce before selecting"
                                  : undefined
                            }
                            className="min-w-0 flex-1 text-left touch-manipulation disabled:opacity-100"
                          >
                            <span className="font-medium">
                              {c.fullName ?? "Unnamed"}
                              {outreachChip ? (
                                <span className={`ml-2 text-xs font-medium ${outreachChip.className}`}>{outreachChip.text}</span>
                              ) : sent ? (
                                <span className="ml-2 text-xs font-medium text-[var(--csc-accent)]">sent</span>
                              ) : hasDraft ? (
                                <span className="ml-2 text-xs text-gray-500">draft</span>
                              ) : null}
                              {c.emailVerificationStatus === "invalid" ? (
                                <span className="ml-2 text-xs font-medium text-red-400">bounce</span>
                              ) : !c.email ? (
                                c.linkedinUrl ? (
                                  <span
                                    className="ml-2 text-xs font-medium text-[var(--csc-accent)]"
                                    title="No email. Reach them on LinkedIn from the buttons below."
                                  >
                                    {linkedinStatusLabel(readLinkedinState(c.importMetadata))?.text ?? "LinkedIn route"}
                                  </span>
                                ) : (
                                  <span className="ml-2 text-xs font-medium text-amber-400">needs email</span>
                                )
                              ) : c.emailVerificationStatus === "risky" ? (
                                <span className="ml-2 text-xs font-medium text-amber-400" title="Hunter catch-all / accept_all — you decide">
                                  catch-all
                                </span>
                              ) : isGenericMailboxEmail(c.email) ? (
                                <span className="ml-2 text-xs font-medium text-[var(--csc-accent)]">inbox</span>
                              ) : null}
                            </span>
                            <span className="mt-0.5 block text-xs text-gray-400">{c.roleTitle ?? "unknown role"}</span>
                          </button>
                          <div className="flex shrink-0 items-start gap-1">
                            <button
                              type="button"
                              title="Edit contact"
                              aria-label={`Edit ${c.fullName ?? "contact"}`}
                              disabled={busy}
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingContactId(c.id);
                              }}
                              className="mt-0.5 rounded-md border border-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400 transition-colors hover:border-[var(--csc-accent)]/50 hover:text-[var(--csc-accent)] disabled:opacity-50"
                            >
                              Edit
                            </button>
                            {c.email ? (
                              c.emailVerificationStatus === "verified_deliverable" ? (
                                <span
                                  title="Verified"
                                  aria-label="Verified"
                                  className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center text-[var(--csc-accent)]"
                                >
                                  <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden>
                                    <path
                                      fillRule="evenodd"
                                      d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                                      clipRule="evenodd"
                                    />
                                  </svg>
                                </span>
                              ) : c.emailVerificationStatus === "invalid" ? (
                                <button
                                  type="button"
                                  title="Override bounce — mark verified and allow send"
                                  aria-label={`Override bounce for ${c.fullName ?? "contact"}`}
                                  disabled={busy}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    markContactVerified(c.id, { force: true });
                                  }}
                                  className="mt-0.5 shrink-0 rounded-full border border-red-700/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-300 hover:border-red-500 hover:text-red-100 disabled:opacity-50"
                                >
                                  Override
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  title="Mark verified"
                                  aria-label={`Mark ${c.fullName ?? "contact"} verified`}
                                  disabled={busy}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    markContactVerified(c.id);
                                  }}
                                  className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/15 text-gray-500 transition-colors hover:border-[var(--csc-accent)]/50 hover:text-[var(--csc-accent)] disabled:opacity-50"
                                >
                                  <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden>
                                    <path
                                      fillRule="evenodd"
                                      d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                                      clipRule="evenodd"
                                    />
                                  </svg>
                                </button>
                              )
                            ) : null}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busy || selected || !c.email || c.emailVerificationStatus === "invalid"}
                          onClick={() => void selectContact(c.id)}
                          className="mt-1 w-full text-left text-xs leading-snug text-gray-500 disabled:opacity-100"
                        >
                          {blurb}
                          <span className="mt-1 block text-gray-400">{c.email}</span>
                          {outreach?.snippet ? (
                            <span className="mt-1 block line-clamp-3 text-gray-300">{outreach.snippet}</span>
                          ) : null}
                          {outreach?.gmailThreadId || ((sent || outreach?.sentAt) && current.opportunity.gmailThreadId) ? (
                            <span className="mt-1 block" onClick={(e) => e.stopPropagation()}>
                              <GmailThreadLink
                                threadId={outreach?.gmailThreadId || current.opportunity.gmailThreadId || ""}
                                accountEmail={gmailEmail}
                                className="csc-link underline"
                              >
                                Open this thread
                              </GmailThreadLink>
                            </span>
                          ) : null}
                          {source?.sourceUrl && (
                            <a
                              href={source.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="mt-1 inline-block text-gray-500 underline"
                            >
                              source
                            </a>
                          )}
                        </button>
                        <ContactLinkedinRow
                          contact={c}
                          orgName={current.organization.name}
                          queueItemId={current.queueItem.id}
                          disabled={busy}
                          onMessage={showCopyStatus}
                          onContactUpdated={(updated, message) => {
                            replaceDetail(current.queueItem.id, {
                              ...current,
                              contacts: (current.contacts ?? []).map((x) => (x.id === updated.id ? updated : x)),
                              contact: current.contact?.id === updated.id ? updated : current.contact,
                            });
                            showCopyStatus(message);
                          }}
                          onFoundEmail={(detail, message) => {
                            if (detail) {
                              draftIdentityRef.current = "";
                              replaceDetail(current.queueItem.id, detail);
                              const d = detail.draft;
                              if (d) {
                                setEditedSubject(coalesceDraftSubject(d.editedSubject, d.aiSubject));
                                setEditedBody(stripEmailSignature(coalesceDraftBody(d.editedBody, d.aiBody)));
                              }
                              if (detail.queueItem.id !== current.queueItem.id) {
                                setJumpToQueueItemId(detail.queueItem.id);
                                if (scope !== "all" && scope !== "to_send") setScope("to_send");
                              }
                            }
                            showCopyStatus(message);
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-gray-500">No contact identified yet.</p>
            )}
            {current.queueItem.id ? (
              <div className="mt-3 flex flex-wrap items-start gap-2">
                <AddContactForm
                  itemId={current.queueItem.id}
                  onAdded={(detail, message) => {
                    if (detail) {
                      // Remount editor so the new contact's draft loads (same as after send-advance).
                      draftIdentityRef.current = "";
                      replaceDetail(current.queueItem.id, detail);
                      const d = detail.draft;
                      if (d) {
                        setEditedSubject(coalesceDraftSubject(d.editedSubject, d.aiSubject));
                        setEditedBody(stripEmailSignature(coalesceDraftBody(d.editedBody, d.aiBody)));
                      }
                      // If reopen landed on a different queue row id, jump to it.
                      if (detail.queueItem.id !== current.queueItem.id) {
                        setJumpToQueueItemId(detail.queueItem.id);
                        if (scope !== "all" && scope !== "to_send") setScope("to_send");
                      }
                    }
                    showCopyStatus(message);
                  }}
                />
                <FindMoreContactsForm
                  itemId={current.queueItem.id}
                  orgName={current.organization.name}
                  domainHint={current.organization.domain}
                  websiteUrl={current.organization.websiteUrl}
                  contactEmails={(current.contacts ?? []).map((contact) => contact.email)}
                  orgMetadata={current.organization.importMetadata}
                  dealHint={[current.opportunity.title, current.opportunity.eventOrInitiativeName, current.opportunity.description]
                    .filter(Boolean)
                    .join(" ")}
                  open={findContactsOpen}
                  onOpenChange={setFindContactsOpen}
                  onNotice={(message) => setFindContactsNotice({ itemId: current.queueItem.id, message })}
                  onFound={(detail, message, meta) => {
                    const targetId = meta?.targetQueueItemId;
                    const noticeId = targetId && targetId !== current.queueItem.id ? targetId : current.queueItem.id;
                    setFindContactsNotice({ itemId: noticeId, message });
                    if (detail && targetId && targetId !== current.queueItem.id) {
                      replaceDetail(targetId, detail);
                      if (scope !== "all") setScope("all");
                      setJumpToQueueItemId(targetId);
                      const d = detail.draft;
                      if (d) {
                        setEditedSubject(coalesceDraftSubject(d.editedSubject, d.aiSubject));
                        setEditedBody(stripEmailSignature(coalesceDraftBody(d.editedBody, d.aiBody)));
                      }
                    } else if (detail) {
                      replaceDetail(current.queueItem.id, detail);
                      const d = detail.draft;
                      if (d) {
                        setEditedSubject(coalesceDraftSubject(d.editedSubject, d.aiSubject));
                        setEditedBody(stripEmailSignature(coalesceDraftBody(d.editedBody, d.aiBody)));
                      }
                    }
                  }}
                />
                {findContactsNotice && findContactsNotice.itemId === current.queueItem.id ? (
                  <p className="basis-full rounded-lg border border-[var(--csc-accent)]/40 bg-[var(--csc-accent)]/10 px-3 py-2 text-sm text-white">
                    {findContactsNotice.message}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          {conversationThreadId ? (
            <div className="mt-4 rounded-xl border border-[var(--csc-accent)]/30 bg-black p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="csc-eyebrow">Gmail thread</h3>
                  {conversationSnippet ? (
                    <p className="mt-2 line-clamp-4 text-sm text-gray-200">{conversationSnippet}</p>
                  ) : (
                    <p className="mt-2 text-sm text-gray-400">
                      {current.contact?.fullName
                        ? `Conversation with ${current.contact.fullName}`
                        : "Open the thread in Gmail to review and reply."}
                    </p>
                  )}
                </div>
                <GmailThreadLink
                  threadId={conversationThreadId}
                  accountEmail={gmailEmail}
                  className="inline-flex shrink-0 items-center justify-center rounded-lg border border-white/15 bg-transparent px-3 py-1.5 text-xs font-medium text-[var(--csc-accent)] transition-colors hover:border-[var(--csc-accent)] hover:bg-[var(--csc-accent)]/10"
                >
                  Open Gmail
                </GmailThreadLink>
              </div>
            </div>
          ) : null}

          {current.brief && (
            <div className="mt-4 rounded-lg border border-gray-800 bg-gray-900/40 p-3">
              <p className="text-sm text-gray-100">{current.brief.summary}</p>
            </div>
          )}

          {showSendableDraft ? (
          <div className="mt-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Draft email</h3>
              <div className="flex items-center gap-2">
                {current.draft && current.contact?.email && (
                  <EmailLaunchLink
                    to={current.contact.email}
                    subject={editedSubject || current.draft.aiSubject}
                    body={editedBody || current.draft.aiBody}
                  />
                )}
                <button
                  type="button"
                  disabled={busy || improving || !current.draft}
                  onClick={() => void improveDraft()}
                  className="rounded-md border border-[var(--csc-accent)]/40 px-2 py-1 text-xs text-[var(--csc-accent)] hover:bg-[var(--csc-accent)]/10 disabled:opacity-50"
                >
                  {improving ? "Improving…" : "Improve with AI"}
                </button>
              </div>
            </div>
            {current.draft ? (
              <div className="mt-2 space-y-2">
                <input
                  key={`subject-${draftIdentity}`}
                  value={editedSubject}
                  onChange={(e) => setEditedSubject(e.target.value)}
                  onBlur={() => void persistDraft().catch(() => undefined)}
                  className="w-full rounded-md border border-gray-700 bg-black px-3 py-2 text-sm font-medium text-white"
                />
                <QueueEmailBodyEditor
                  key={draftIdentity}
                  value={editedBody}
                  contentKey={draftIdentity}
                  onChange={setEditedBody}
                  onBlur={() => void persistDraft().catch(() => undefined)}
                  disabled={busy || improving}
                  improving={improving}
                  onImprove={() => void improveDraft()}
                />
              </div>
            ) : (
              <p className="mt-1 text-sm text-gray-500">No draft yet.</p>
            )}
          </div>
          ) : conversationThreadId ? (
            <div className="mt-4 space-y-2">
              <p className="text-sm text-gray-500">
                Already emailed — open the thread in Gmail, or draft a follow-up here.
              </p>
              {canDraftNudge ? (
                <button
                  type="button"
                  disabled={busy || nudging || deletingOrg}
                  onClick={() => void draftNudge()}
                  className="rounded-lg border border-[var(--csc-accent)]/50 bg-[var(--csc-accent)]/10 px-4 py-2 text-sm font-semibold text-[var(--csc-accent)] hover:bg-[var(--csc-accent)]/20 disabled:opacity-50"
                >
                  {nudging ? "Drafting follow-up…" : "Draft follow-up"}
                </button>
              ) : null}
            </div>
          ) : externalSentDraft ? (
            <div className="mt-4 space-y-2">
              <p className="text-sm text-gray-500">
                Recorded as already emailed outside this app. Draft a follow-up to try again from here.
              </p>
              {canDraftNudge ? (
                <button
                  type="button"
                  disabled={busy || nudging || deletingOrg}
                  onClick={() => void draftNudge()}
                  className="rounded-lg border border-[var(--csc-accent)]/50 bg-[var(--csc-accent)]/10 px-4 py-2 text-sm font-semibold text-[var(--csc-accent)] hover:bg-[var(--csc-accent)]/20 disabled:opacity-50"
                >
                  {nudging ? "Drafting follow-up…" : "Draft follow-up"}
                </button>
              ) : null}
            </div>
          ) : (
          <div className="mt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Draft email</h3>
            <p className="mt-1 text-sm text-gray-500">No draft yet.</p>
            {canDraftNudge ? (
              <button
                type="button"
                disabled={busy || nudging || deletingOrg}
                onClick={() => void draftNudge()}
                className="mt-3 rounded-lg border border-[var(--csc-accent)]/50 bg-[var(--csc-accent)]/10 px-4 py-2 text-sm font-semibold text-[var(--csc-accent)] hover:bg-[var(--csc-accent)]/20 disabled:opacity-50"
              >
                {nudging ? "Drafting follow-up…" : "Draft follow-up"}
              </button>
            ) : null}
          </div>
          )}

          {current.opportunity.id ? (
            <div className="mt-4">
              <QueueOpportunityNotes opportunityId={current.opportunity.id} />
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {showSendableDraft ? (
                <button
                  type="button"
                  disabled={busy || deletingOrg || !current.draft || !current.contact?.email || selectedAlreadySent}
                  onClick={requestSend}
                  className="rounded-lg bg-[var(--csc-accent)] px-5 py-2 text-sm font-semibold text-black hover:opacity-90 disabled:opacity-50"
                >
                  Send
                </button>
              ) : null}
              {copyStatus && <span className="text-xs text-[var(--csc-accent)]">{copyStatus}</span>}
              <Link
                href={`/admin/sales/organizations/${current.organization.id}`}
                className="text-xs text-gray-500 underline"
              >
                Organization
              </Link>
            </div>
            <button
              type="button"
              disabled={busy || deletingOrg}
              onClick={() => void deleteOrganization()}
              className="text-xs font-medium text-red-300/90 underline hover:text-red-200 disabled:opacity-50"
            >
              {deletingOrg ? "Deleting…" : "Delete organization"}
            </button>
          </div>
          </>
          )}
        </div>
      )}

      {sendConfirmOpen && current && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="send-confirm-title"
        >
          <div className="w-full max-w-md rounded-xl border border-gray-700 bg-gray-950 p-5 shadow-xl">
            <h2 id="send-confirm-title" className="text-lg font-semibold text-white">
              Do you really want to send?
            </h2>
            <p className="mt-2 text-sm text-gray-300">
              This will email{" "}
              <span className="font-medium text-white">{current.contact?.fullName ?? "the selected contact"}</span>
              {current.contact?.email ? (
                <>
                  {" "}
                  at <span className="text-[var(--csc-accent)]">{current.contact.email}</span>
                </>
              ) : null}
              {gmailConnected && gmailSendEnabled
                ? " from your connected Gmail."
                : gmailConnected
                  ? " — Gmail sends are paused, so this will not go out via Gmail."
                  : " (opens your mail app / copies the draft — Gmail not connected)."}
            </p>
            <p className="mt-2 text-xs text-gray-500">Cancel keeps you browsing. Nothing sends until you confirm.</p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setSendConfirmOpen(false)}
                className="rounded-lg border border-gray-600 px-4 py-2 text-sm font-medium text-gray-200 hover:bg-gray-900 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || !current.draft || !current.contact?.email || selectedAlreadySent}
                onClick={() => void executeDecision("approve")}
                className="rounded-lg bg-[var(--csc-accent)] px-4 py-2 text-sm font-semibold text-black hover:opacity-90 disabled:opacity-50"
              >
                Yes, send now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </div>
  );
}
