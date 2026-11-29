import Link from "next/link";
import {
  WEBSITES,
  websiteCategoryLabel,
  websiteStatusLabel,
  websiteUrls,
} from "@/lib/websites/catalog";

export default function WebsitesAdminPage() {
  return (
    <div className="w-full text-white">
      <div className="mb-6 sm:mb-8">
        <p className="csc-eyebrow">Public surfaces</p>
        <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">Websites</h1>
        <p className="mt-2 max-w-2xl text-sm text-gray-400">
          Multiple domains, one workspace. Each site can answer on several URLs; open a row to manage
          hosts, audience focus, and the public preview.
        </p>
      </div>

      <div className="csc-list">
        {WEBSITES.map((site) => {
          const urls = websiteUrls(site);
          return (
            <Link key={site.id} href={`/admin/websites/${site.id}`} className="csc-list-row">
              <span className="min-w-0">
                <span className="block text-sm font-medium text-white">{site.name}</span>
                <span className="mt-1 block text-xs text-[var(--csc-accent)]">{site.domain}</span>
                <span className="mt-1 block text-xs text-gray-400">
                  {websiteCategoryLabel(site.category)} · {site.primaryAudience}
                </span>
                {urls.length > 1 ? (
                  <span className="mt-1 block truncate text-xs text-gray-500">
                    Also: {urls.filter((url) => url !== site.domain).join(", ")}
                  </span>
                ) : null}
                <span className="mt-1 block text-xs text-gray-500">{site.blurb}</span>
              </span>
              <span className="shrink-0 text-xs text-[var(--csc-accent)]">
                {websiteStatusLabel(site.status)}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
