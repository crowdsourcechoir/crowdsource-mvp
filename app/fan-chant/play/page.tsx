import type { Metadata } from "next";
import { demoUnlocked } from "@/lib/fan-chant/access";
import FanChantDemo from "./FanChantDemo";
import PasswordGate from "./PasswordGate";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Fan Chant demo",
  robots: { index: false, follow: false },
};

export default async function FanChantPlayPage() {
  if (!(await demoUnlocked())) return <PasswordGate />;
  return <FanChantDemo />;
}
