import SettingsSubpage from "@/components/settings/SettingsSubpage";
import FanChantSettings from "@/components/settings/FanChantSettings";
import { getSettingsCard } from "@/lib/settings/catalog";

export default function FanChantSettingsPage() {
  const card = getSettingsCard("fan-chant");

  return (
    <SettingsSubpage
      eyebrow="Workspace"
      title={card?.title ?? "Fan Chant"}
      description="Pick a garden, edit its password and look, then review the chants waiting to go on screen."
    >
      <FanChantSettings />
    </SettingsSubpage>
  );
}