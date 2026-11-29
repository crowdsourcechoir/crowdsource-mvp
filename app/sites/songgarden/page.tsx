import type { Metadata } from "next";
import { Bebas_Neue, Manrope } from "next/font/google";
import { notFound } from "next/navigation";
import WebsitePlaceholder from "@/components/websites/WebsitePlaceholder";
import { getWebsite } from "@/lib/websites/catalog";

const display = Bebas_Neue({ weight: "400", subsets: ["latin"], display: "swap" });
const body = Manrope({ subsets: ["latin"], display: "swap" });

const site = getWebsite("songgarden");

export const metadata: Metadata = {
  title: site ? `${site.name} — draft` : "Song Garden",
  description: site?.blurb,
  robots: { index: false, follow: false },
};

export default function SongGardenWebsitePage() {
  if (!site) notFound();
  return (
    <WebsitePlaceholder
      name={site.name}
      domain={site.domain}
      blurb={site.blurb}
      focus={site.focus}
      displayClassName={display.className}
      bodyClassName={body.className}
    />
  );
}
