import MarketingCampaignEditorClient from "@/components/marketing/MarketingCampaignEditorClient";

export default async function MarketingCampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="w-full text-white">
      <MarketingCampaignEditorClient campaignId={id} />
    </div>
  );
}
