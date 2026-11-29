import type { Metadata } from "next";
import { Bebas_Neue, Manrope } from "next/font/google";
import CrowdsourceChoirSite from "@/components/websites/CrowdsourceChoirSite";

const display = Bebas_Neue({ weight: "400", subsets: ["latin"], display: "swap" });
const body = Manrope({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Crowdsource Choir — Signature Anthem Experiences",
  description:
    "Premium participatory Anthem Experiences for conferences, sports, fundraisers, and brand activations. Make the moment undeniable.",
  openGraph: {
    title: "Crowdsource Choir — Signature Anthem Experiences",
    description:
      "Turn large gatherings into choirs with an original Anthem made from your people’s voices.",
    images: [{ url: "/pitch/library/wide-crowd.jpg" }],
  },
  robots: { index: false, follow: false },
};

export default function CrowdsourceChoirWebsitePage() {
  return <CrowdsourceChoirSite displayClassName={display.className} bodyClassName={body.className} />;
}
