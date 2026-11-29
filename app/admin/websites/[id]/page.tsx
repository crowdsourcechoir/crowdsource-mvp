import Link from "next/link";
import { notFound } from "next/navigation";
import { getWebsite, websiteStatusLabel } from "@/lib/websites/catalog";

export default function WebsiteDetailPage({ params }: { params: { id: string } }) {
  const site = getWebsite(params.id);
  if (!site) notFound();

  return (
    <div className="w-full text-white">
      <div className="mb-6 sm:mb-8">
        <Link href="/admin/websites" className="csc-link text-sm">
          ← Websites
        </Link>
        <p className="csc-eyebrow mt-4">Website</p>
        <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">{site.name}</h1>
        <p className="mt-2 max-w-2xl text-sm text-gray-400">{site.blurb}</p>
      </div>

      <div className="csc-list">
        <div className="csc-list-row">
          <span>
            <span className="block text-xs text-gray-500">Domain</span>
            <span className="mt-1 block text-sm text-white">{site.domain}</span>
          </span>
        </div>
        <div className="csc-list-row">
          <span>
            <span className="block text-xs text-gray-500">Status</span>
            <span className="mt-1 block text-sm text-white">{websiteStatusLabel(site.status)}</span>
          </span>
        </div>
        <div className="csc-list-row">
          <span>
            <span className="block text-xs text-gray-500">Primary audience</span>
            <span className="mt-1 block text-sm text-white">{site.primaryAudience}</span>
          </span>
        </div>
        <div className="csc-list-row">
          <span>
            <span className="block text-xs text-gray-500">Current focus</span>
            <span className="mt-1 block text-sm text-gray-300">{site.focus}</span>
          </span>
        </div>
        <div className="csc-list-row">
          <span>
            <span className="block text-xs text-gray-500">Public preview</span>
            <span className="mt-1 block text-sm text-white">{site.previewPath}</span>
          </span>
          <Link href={site.previewPath} className="csc-link text-sm" target="_blank" rel="noreferrer">
            Open preview
          </Link>
        </div>
      </div>
    </div>
  );
}
