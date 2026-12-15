import Link from "next/link";
import FanChantTeams from "@/components/settings/FanChantTeams";

export default function FanChantGardenPage({ params }: { params: { id: string } }) {
  return (
    <div className="w-full space-y-4 text-white">
      <Link href="/admin/fan-chant" className="csc-link text-sm">
        ← Fan Chant
      </Link>
      <FanChantTeams teamId={params.id} />
    </div>
  );
}
