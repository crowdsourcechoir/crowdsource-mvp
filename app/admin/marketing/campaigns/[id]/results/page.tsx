import MarketingCampaignResultsClient from "@/components/marketing/MarketingCampaignResultsClient";

export default async function MarketingCampaignResultsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="w-full text-white">
      <MarketingCampaignResultsClient campaignId={id} />
    </div>
  );
}
