"use client";

import { useState } from "react";
import {
  CROWDSOURCE_CHOIR_LOGO,
  LOGO_LIBRARY,
  logoLabelFromFilename,
  type PitchLogo,
  type PitchLogoTone,
} from "@/lib/pitches/logo-library";
import { SettingsButton } from "@/components/settings/ui";

export default function PitchLogosSection({
  logos,
  selectedId,
  onSelect,
  onLogosChange,
  disabled = false,
}: {
  logos?: readonly PitchLogo[];
  /** When provided, clicking a logo selects it for the current pitch. */
  selectedId?: string;
  onSelect?: (logoId: string) => void;
  onLogosChange?: (logos: PitchLogo[]) => void;
  disabled?: boolean;
}) {
  const items = logos && logos.length > 0 ? logos : LOGO_LIBRARY;
  const [uploading, setUploading] = useState(false);
  const [uploadTone, setUploadTone] = useState<PitchLogoTone>("light");
  const [note, setNote] = useState<string | null>(null);

  const selected = selectedId
    ? items.find((item) => item.id === selectedId) ?? CROWDSOURCE_CHOIR_LOGO
    : null;

  async function uploadLogo(file: File) {
    setUploading(true);
    setNote(null);
    try {
      const prepRes = await fetch("/api/pitches/logos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "prepare",
          name: file.name,
          contentType: file.type,
          size: file.size,
        }),
      });
      const prep = await prepRes.json();
      if (!prepRes.ok) throw new Error(prep.error ?? "Could not prepare logo upload");

      const put = await fetch(prep.upload.signedUrl, {
        method: "PUT",
        headers: { "Content-Type": prep.upload.contentType },
        body: file,
      });
      if (!put.ok) throw new Error("Logo upload failed");

      const saveRes = await fetch("/api/pitches/logos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          label: logoLabelFromFilename(file.name),
          src: prep.upload.publicUrl,
          tone: uploadTone,
        }),
      });
      const saved = await saveRes.json();
      if (!saveRes.ok) throw new Error(saved.error ?? "Could not register logo");
      if (Array.isArray(saved.logos)) {
        onLogosChange?.(saved.logos as PitchLogo[]);
      }
      if (saved.logo?.id && onSelect) {
        onSelect(String(saved.logo.id));
      }
      setNote(`Added ${saved.logo?.label ?? "logo"} to master logos.`);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Could not upload logo");
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="border-b border-[var(--csc-row-divider)] py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="csc-eyebrow">Logos</p>
          <p className="mt-1 text-xs text-white/60">
            {selected
              ? selected.coBrandCrowdsourceChoir && selected.id !== CROWDSOURCE_CHOIR_LOGO.id
                ? `Upper-left: ${selected.label} (large) · Right (under Play): Crowdsource Choir`
                : "Upper-left: Crowdsource Choir"
              : "Master brand and product marks shared across pitches. Choosing a product mark places it large in the upper-left and aligns Crowdsource Choir on the right beneath Play."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SettingsButton
            variant={uploadTone === "light" ? "primary" : "ghost"}
            title="Uploaded file has white or light ink for dark backgrounds"
            disabled={uploading || disabled}
            onClick={() => setUploadTone("light")}
          >
            Light ink
          </SettingsButton>
          <SettingsButton
            variant={uploadTone === "dark" ? "primary" : "ghost"}
            title="Uploaded file has black or dark ink"
            disabled={uploading || disabled}
            onClick={() => setUploadTone("dark")}
          >
            Dark ink
          </SettingsButton>
          <label className="csc-link cursor-pointer text-xs font-semibold">
            {uploading ? "Uploading…" : "Upload logo"}
            <input
              type="file"
              accept="image/png,image/svg+xml,image/webp,image/gif"
              className="sr-only"
              disabled={uploading || disabled}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void uploadLogo(file);
              }}
            />
          </label>
        </div>
      </div>

      <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
        {items.map((item) => {
          const isSelected = selectedId ? item.id === selectedId : false;
          const swatchBg = item.tone === "dark" ? "bg-white/95" : "bg-black";
          const tileContent = (
            <>
              <span
                className={`flex h-16 w-36 items-center justify-center overflow-hidden border-2 px-3 py-2 transition-colors ${swatchBg}`}
                style={{
                  borderColor: isSelected ? "var(--csc-accent)" : "var(--csc-row-divider)",
                }}
              >
                <img
                  src={item.src}
                  alt={item.alt}
                  className="max-h-full max-w-full object-contain"
                />
              </span>
              <span
                className={`mt-1 block truncate text-[11px] leading-tight ${
                  isSelected ? "font-semibold text-[var(--csc-accent)]" : "text-white/75"
                }`}
              >
                {item.label}
              </span>
            </>
          );

          if (onSelect) {
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                aria-label={`Use ${item.label} logo`}
                aria-pressed={isSelected}
                title={item.label}
                onClick={() => onSelect(item.id)}
                className="w-36 shrink-0 text-left disabled:cursor-not-allowed disabled:opacity-50"
              >
                {tileContent}
              </button>
            );
          }

          return (
            <div key={item.id} className="w-36 shrink-0">
              {tileContent}
            </div>
          );
        })}
      </div>

      {note ? <p className="mt-2 text-xs text-[var(--csc-accent)]">{note}</p> : null}
    </section>
  );
}
