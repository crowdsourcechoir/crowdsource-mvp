import type { QueueSidebarItem } from "../types";
import { pnwSportsPriorityTier } from "./pnw-sports-priority";
import { compareQueueWork, salesTodayYmd } from "./priority";

export function queueSidebarSortScore(item: Pick<QueueSidebarItem, "totalScore" | "draftConfidence">): number {
  if (item.totalScore != null) return item.totalScore;
  if (item.draftConfidence != null) return item.draftConfidence * 100;
  return -1;
}

export function queueSidebarPnwSportsTier(item: QueueSidebarItem): number {
  if (item.pnwSportsPriorityTier != null) return item.pnwSportsPriorityTier;
  return pnwSportsPriorityTier({
    organizationName: item.organizationName,
    opportunityTitle: item.opportunityTitle,
    category: item.category,
    opportunityTypeKey: item.opportunityTypeKey,
    organizationTypeKey: item.organizationTypeKey,
    productExperience: item.productExperience,
    locationCity: item.locationCity,
    locationRegion: item.locationRegion,
  });
}

/**
 * Anthem conferences first (by fee, then score), then other Anthem, then Fan Chant.
 * Seattle sports only break ties inside Fan Chant. A future operator pin orders
 * rows inside the same band; a past pin does not jump the list.
 */
export function sortQueueSidebarItems(items: QueueSidebarItem[], todayYmd = salesTodayYmd()): QueueSidebarItem[] {
  return [...items].sort((a, b) =>
    compareQueueWork(
      {
        ...a,
        pnwSportsPriorityTier: queueSidebarPnwSportsTier(a),
      },
      {
        ...b,
        pnwSportsPriorityTier: queueSidebarPnwSportsTier(b),
      },
      todayYmd
    )
  );
}
