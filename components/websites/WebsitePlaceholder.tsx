import Link from "next/link";

type WebsitePlaceholderProps = {
  name: string;
  domain: string;
  blurb: string;
  focus: string;
  displayClassName: string;
  bodyClassName: string;
};

export default function WebsitePlaceholder({
  name,
  domain,
  blurb,
  focus,
  displayClassName,
  bodyClassName,
}: WebsitePlaceholderProps) {
  return (
    <div className={`min-h-dvh bg-black text-white ${bodyClassName}`}>
      <div className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-end px-5 pb-16 pt-24 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[var(--csc-accent,#CFFF81)]">
          Draft site
        </p>
        <h1 className={`mt-4 text-5xl leading-none sm:text-7xl ${displayClassName}`}>{name}</h1>
        <p className="mt-2 text-sm text-white/50">{domain}</p>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/75">{blurb}</p>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/55">{focus}</p>
        <p className="mt-10 text-sm text-white/45">
          Managed in{" "}
          <Link href="/admin/websites" className="text-[var(--csc-accent,#CFFF81)] hover:underline">
            Websites
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
