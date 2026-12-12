import SettingsSubpage from "@/components/settings/SettingsSubpage";
import FanChantSettings from "@/components/settings/FanChantSettings";
import { getSettingsCard } from "@/lib/settings/catalog";

export default function FanChantSettingsPage() {
  const card = getSettingsCard("fan-chant");

  return (
    <SettingsSubpage
      eyebrow="Workspace"
      title={card?.title ?? "Fan Chant"}
      description="The presentation walks a team through Fan Chant. The demo is the Chant Garden a fan uses. The share line, countdown, and take length are set here."
    >
      <FanChantSettings />
    </SettingsSubpage>
  );
}