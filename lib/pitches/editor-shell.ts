import { SOBECA_PITCH_ID } from "@/lib/pitches/model";

export type EditorViewMode = "single" | "all";
export type AutosaveState = "saved" | "dirty" | "saving" | "error";

export function resolveActiveSlideId(
  slides: ReadonlyArray<{ id: string }>,
  activeId: string | null
): string | null {
  if (slides.length === 0) return null;
  if (activeId && slides.some((slide) => slide.id === activeId)) return activeId;
  return slides[0]?.id ?? null;
}

export function visibleEditorSlides<T extends { id: string }>(
  slides: readonly T[],
  activeId: string | null,
  mode: EditorViewMode
): {
  entries: Array<{ slide: T; index: number }>;
  activeIndex: number;
  resolvedActiveId: string | null;
} {
  const resolvedActiveId = resolveActiveSlideId(slides, activeId);
  const activeIndex = resolvedActiveId
    ? Math.max(0, slides.findIndex((slide) => slide.id === resolvedActiveId))
    : -1;

  if (mode === "all") {
    return {
      entries: slides.map((slide, index) => ({ slide, index })),
      activeIndex,
      resolvedActiveId,
    };
  }

  if (activeIndex < 0 || !slides[activeIndex]) {
    return { entries: [], activeIndex: -1, resolvedActiveId: null };
  }

  return {
    entries: [{ slide: slides[activeIndex]!, index: activeIndex }],
    activeIndex,
    resolvedActiveId,
  };
}

export function describeAutosaveStatus(
  state: AutosaveState,
  errorMessage?: string | null
): {
  label: string;
  tone: "muted" | "active" | "error";
  canRetry: boolean;
} {
  if (state === "error") {
    return {
      label: errorMessage?.trim() || "Save failed",
      tone: "error",
      canRetry: true,
    };
  }
  if (state === "dirty" || state === "saving") {
    return {
      label: "Saving…",
      tone: "active",
      canRetry: false,
    };
  }
  return {
    label: "All changes saved",
    tone: "muted",
    canRetry: false,
  };
}

export function describeResetConsequences(input: {
  id: string;
  name: string;
  builtin: boolean;
}): {
  menuLabel: string;
  heading: string;
  detail: string;
  confirmLabel: string;
} {
  const cleanName = input.name.trim() || "this pitch";
  if (input.id === SOBECA_PITCH_ID) {
    return {
      menuLabel: "Reset sections to defaults…",
      heading: "Reset Song Garden sections to defaults?",
      detail:
        "This replaces custom words and photos on the public SoBECA Song Garden page with the original built-in sections. Your password and connected organization stay intact, and you can undo right after resetting.",
      confirmLabel: "Reset sections",
    };
  }
  if (input.builtin) {
    return {
      menuLabel: "Reset to starting deck…",
      heading: `Reset "${cleanName}" to the starting deck?`,
      detail:
        "This replaces custom slide copy, added slides, and media edits with the original built-in template. Your public URL, password, logo, and connected organization stay intact, and you can undo right after resetting.",
      confirmLabel: "Reset to template",
    };
  }
  return {
    menuLabel: "Rebuild slides from prompt…",
    heading: `Rebuild "${cleanName}" from its prompt?`,
    detail:
      "This replaces your current slides with a fresh starting deck generated from the prompt. Your public URL, password, logo, and connected organization stay intact, and you can undo right after resetting.",
    confirmLabel: "Rebuild slides",
  };
}
