import type { PitchSlide } from "@/app/sobeca-song-garden/content";
import { plainPitchText } from "@/lib/pitches/rich-text";
import { copySteps, pinnedLine, type CopyStep } from "@/lib/pitches/slideshow";

export type SlidePreviewFrame = {
  /** Number of body steps revealed, or null when the full slide body shows at once. */
  arrived: number | null;
  /** Whether the held closing reveal (`slide.bottom`) is shown at the bottom. */
  revealed: boolean;
  /** Short human-readable position label for the playback bar. */
  label: string;
  /** Optional secondary hint describing what this step represents. */
  detail: string;
  /** Copy step newly revealed on this frame, if any. */
  activeStep?: CopyStep;
  /** True when this frame reveals `slide.bottom`. */
  isClosingReveal?: boolean;
  /** True when this is the initial unclicked frame of a stepped slide. */
  isOpeningBlank?: boolean;
};

export type PreviewEditTarget =
  | { kind: "block"; blockIndex: number }
  | { kind: "list-item"; blockIndex: number; itemIndex: number }
  | { kind: "table-row"; blockIndex: number; rowIndex: number }
  | { kind: "closing" };

function hasHeldClosingReveal(slide: Pick<PitchSlide, "reveal" | "blocks" | "bottom">): boolean {
  const text = plainPitchText(slide.bottom ?? "").trim();
  if (!text) return false;
  const pinned = pinnedLine(slide);
  return !pinned || pinned.text !== text;
}

/**
 * Builds the exact click-by-click progression frames a viewer experiences on a slide.
 *
 * - `Show all` (`reveal !== "steps"`): 1 frame normally, or 2 frames when a `Closing reveal` is set.
 * - `Step by step` (`reveal === "steps"`): starts at `Opening state` (`arrived = 0`), then steps
 *   through each non-empty block / bullet / table row (`Step 1 of N` ...), plus an extra step if
 *   `Closing reveal` is set.
 */
export function buildSlidePreviewFrames(
  slide: Pick<PitchSlide, "reveal" | "blocks" | "bottom">
): SlidePreviewFrame[] {
  const heldBottom = hasHeldClosingReveal(slide);

  if (slide.reveal !== "steps") {
    if (!heldBottom) {
      return [
        {
          arrived: null,
          revealed: false,
          label: "Step 1 of 1",
          detail: "All content visible",
        },
      ];
    }
    return [
      {
        arrived: null,
        revealed: false,
        label: "Step 1 of 2",
        detail: "Before closing reveal",
      },
      {
        arrived: null,
        revealed: true,
        label: "Step 2 of 2",
        detail: "Closing reveal",
        isClosingReveal: true,
      },
    ];
  }

  const steps = copySteps(slide.blocks);
  const clickTotal = steps.length + (heldBottom ? 1 : 0);

  if (clickTotal === 0) {
    return [
      {
        arrived: 0,
        revealed: false,
        label: "Opening state",
        detail: "Add content to create reveal steps",
        isOpeningBlank: true,
      },
    ];
  }

  const frames: SlidePreviewFrame[] = [
    {
      arrived: 0,
      revealed: false,
      label: `Opening · 0 of ${clickTotal}`,
      detail: "Before first click",
      isOpeningBlank: true,
    },
  ];

  steps.forEach((step, idx) => {
    const clickNumber = idx + 1;
    frames.push({
      arrived: clickNumber,
      revealed: false,
      label: `Step ${clickNumber} of ${clickTotal}`,
      detail:
        typeof step.itemIndex === "number"
          ? `Bullet ${step.itemIndex + 1}`
          : typeof step.rowIndex === "number"
            ? `Row ${step.rowIndex + 1}`
            : `Block ${step.blockIndex + 1}`,
      activeStep: step,
    });
  });

  if (heldBottom) {
    frames.push({
      arrived: steps.length,
      revealed: true,
      label: `Step ${clickTotal} of ${clickTotal}`,
      detail: "Closing reveal",
      isClosingReveal: true,
    });
  }

  return frames;
}

export function clampPreviewFrameIndex(index: number, frameCount: number): number {
  if (frameCount <= 0) return 0;
  return Math.max(0, Math.min(frameCount - 1, index));
}

/**
 * Finds the preview frame index that makes the actively edited block/bullet/row/closing reveal
 * visible on the live stage, so authors never type into a hidden step.
 */
export function previewFrameIndexForTarget(
  frames: readonly SlidePreviewFrame[],
  target: PreviewEditTarget
): number | null {
  if (frames.length <= 1) return frames.length === 1 ? 0 : null;

  if (target.kind === "closing") {
    const closingIdx = frames.findIndex((frame) => frame.isClosingReveal);
    return closingIdx >= 0 ? closingIdx : null;
  }

  if (target.kind === "list-item") {
    const exact = frames.findIndex(
      (frame) =>
        frame.activeStep?.blockIndex === target.blockIndex &&
        frame.activeStep?.itemIndex === target.itemIndex
    );
    if (exact >= 0) return exact;
  }

  if (target.kind === "table-row") {
    const exact = frames.findIndex(
      (frame) =>
        frame.activeStep?.blockIndex === target.blockIndex &&
        frame.activeStep?.rowIndex === target.rowIndex
    );
    if (exact >= 0) return exact;
  }

  // Find the last step belonging to this blockIndex so all its lines up to that block are visible.
  for (let i = frames.length - 1; i >= 0; i -= 1) {
    if (frames[i]?.activeStep?.blockIndex === target.blockIndex) {
      return i;
    }
  }

  return null;
}
