import type { Metadata } from "next";
import { Bebas_Neue, Manrope } from "next/font/google";
import GatherCaseStudy from "@/components/gather/GatherCaseStudy";
import { GATHER_META } from "@/lib/gather/content";

const display = Bebas_Neue({ weight: "400", subsets: ["latin"], display: "swap" });
const body = Manrope({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: GATHER_META.title,
  description: GATHER_META.description,
  openGraph: {
    title: GATHER_META.title,
    description: GATHER_META.description,
    images: [{ url: GATHER_META.ogImage }],
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: GATHER_META.title,
    description: GATHER_META.description,
    images: [GATHER_META.ogImage],
  },
};

export default function GatherPage() {
  return <GatherCaseStudy displayClassName={display.className} bodyClassName={body.className} />;
}
