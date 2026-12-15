"use client";

import { useEffect, useRef, useState } from "react";
import type { TextBlockType } from "@/lib/pitches/structure";

export type AddBlockChoice = TextBlockType | "list" | "table" | "photo" | "video" | "divider";

export const ADD_BLOCK_CHOICES: ReadonlyArray<{ choice: AddBlockChoice; label: string }> = [
  { choice: "title", label: "Title" },
  { choice: "kicker", label: "Kicker" },
  { choice: "heading", label: "Heading" },
  { choice: "heading2", label: "Heading 2" },
  { choice: "heading3", label: "Heading 3" },
  { choice: "line", label: "Line" },
  { choice: "paragraph", label: "Paragraph" },
  { choice: "divider", label: "Divider" },
  { choice: "list", label: "List" },
  { choice: "table", label: "Table" },
  { choice: "photo", label: "Photo" },
  { choice: "video", label: "Video" },
];

export function AddBlockMenu({
  label = "Add block",
  compact = false,
  forceOpen = false,
  placement = "up",
  onClose,
  onChoose,
}: {
  label?: string;
  compact?: boolean;
  forceOpen?: boolean;
  placement?: "up" | "down";
  onClose?: () => void;
  onChoose: (choice: AddBlockChoice) => void;
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(forceOpen);

  useEffect(() => {
    if (forceOpen) setOpen(true);
  }, [forceOpen]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      const details = detailsRef.current;
      if (!details?.open) return;
      if (!details.contains(event.target as Node)) details.open = false;
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  return (
    <details
      ref={detailsRef}
      className="relative"
      open={open}
      onToggle={(event) => {
        const next = event.currentTarget.open;
        setOpen(next);
        if (!next) onClose?.();
      }}
    >
      <summary className="csc-link cursor-pointer list-none text-xs font-medium [&::-webkit-details-marker]:hidden">
        {compact ? "+" : `+ ${label}`}
      </summary>
      {open ? (
      <div
        role="menu"
        aria-label={label}
        className={`absolute left-0 z-30 w-44 rounded-md border border-[var(--csc-row-divider)] bg-[var(--csc-shell-bg)] py-1 shadow-lg ${
          placement === "down" ? "top-full mt-1" : "bottom-full mb-1"
        }`}
      >
        {ADD_BLOCK_CHOICES.map((option) => (
          <button
            key={option.choice}
            type="button"
            role="menuitem"
            className="block w-full px-3 py-1.5 text-left text-xs text-white/85 hover:bg-white/5 hover:text-white"
            onClick={() => {
              setOpen(false);
              onChoose(option.choice);
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
      ) : null}
    </details>
  );
}
