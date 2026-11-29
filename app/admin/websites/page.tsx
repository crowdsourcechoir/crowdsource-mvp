import Link from "next/link";
import { WEBSITES, websiteStatusLabel } from "@/lib/websites/catalog";

export default function WebsitesAdminPage() {
  return (
    <div className="w-full text-white">
      <div className="mb-6 sm:mb-8">
        <p className="csc-eyebrow">Public surfaces</p>
        <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">Websites</h1>
        <p className="mt-2 max-w-2xl text-sm text-gray-400">
          Marketing sites stewarded in OCTO. Open a site to review audience focus and launch the
          public preview.
        </p>
      </div>

      <div className="csc-list">
        {WEBSITES.map((site) => (
          <Link key={site.id} href={`/admin/websites/${site.id}`} className="csc-list-row">
            <span>
              <span className="block text-sm font-medium text-white">{site.name}</span>
              <span className="mt-1 block text-xs text-gray-400">
                {site.domain} · {site.primaryAudience}
              </span>
              <span className="mt-1 block text-xs text-gray-500">{site.blurb}</span>
            </span>
            <span className="text-xs text-[var(--csc-accent)]">{websiteStatusLabel(site.status)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
