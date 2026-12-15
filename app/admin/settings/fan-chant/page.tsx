import SettingsSubpage from "@/components/settings/SettingsSubpage";
import FanChantSettings from "@/components/settings/FanChantSettings";
import { getSettingsCard } from "@/lib/settings/catalog";

export default function FanChantSettingsPage() {
  const card = getSettingsCard("fan-chant");

  return (
    <SettingsSubpage
      eyebrow="Workspace"
      title={card?.title ?? "Fan Chant"}
      description="Each team has its own garden. A chant stays off that garden until it is approved here. The generic demo stays at /fan-chant/play."
    >
      <FanChantSettings />
    </SettingsSubpage>
  );
}