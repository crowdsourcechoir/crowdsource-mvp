"use client";

import FanChantReport from "@/components/settings/FanChantReport";
import FanChantReview from "@/components/settings/FanChantReview";
import FanChantTeams from "@/components/settings/FanChantTeams";

export default function FanChantSettings() {
  return (
    <div className="space-y-5">
      <FanChantTeams />
      <FanChantReview />
      <FanChantReport />
    </div>
  );
}
