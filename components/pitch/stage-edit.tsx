"use client";

import { createContext, type DragEvent } from "react";
import type { HeadingIcon, InlineMediaSide } from "@/app/sobeca-song-garden/content";
import type { BlockWidthMode, TextBlockType } from "@/lib/pitches/structure";

export type StageField =
  | { kind: "text"; blockIndex: number }
  | { kind: "list-item"; blockIndex: number; itemIndex: number }
  | { kind: "table-header"; blockIndex: number; column: number }
  | { kind: "table-cell"; blockIndex: number; row: number; column: number }
  | { kind: "image"; blockIndex: number }
  | { kind: "video"; blockIndex: number }
  | { kind: "closing" };

export type StageMediaTarget =
  | { kind: "block"; blockIndex: number }
  | { kind: "list-item"; blockIndex: number; itemIndex: number }
  | { kind: "image"; blockIndex: number }
  | { kind: "video"; blockIndex: number };

export function stageFieldKey(field: StageField): string {
  switch (field.kind) {
    case "text":
      return `t${field.blockIndex}`;
    case "list-item":
      return `l${field.blockIndex}-${field.itemIndex}`;
    case "table-header":
      return `h${field.blockIndex}-${field.column}`;
    case "table-cell":
      return `c${field.blockIndex}-${field.row}-${field.column}`;
    case "image":
      return `img${field.blockIndex}`;
    case "video":
      return `vid${field.blockIndex}`;
    case "closing":
      return "closing";
  }
}

export function stageFieldBlockIndex(field: StageField): number | null {
  return field.kind === "closing" ? null : field.blockIndex;
}

/** Editing session for one slide. Absent on the public slideshow. */
export type StageSession = {
  structureOpen: boolean;
  selected: StageField | null;
  onText: (field: StageField, value: string) => void;
  onFocus: (field: StageField) => void;
  onBlur: () => void;
  onEnterList: (blockIndex: number, itemIndex: number) => void;
  onSlash: (blockIndex: number) => void;
  onOpenMedia: (target: StageMediaTarget) => void;
  onPhotoWidth: (target: StageMediaTarget, width: number) => void;
  onVideoHeight: (blockIndex: number, height: number) => void;
  onInlineVideoHeight: (
    target: { kind: "block"; blockIndex: number } | { kind: "list-item"; blockIndex: number; itemIndex: number },
    height: number
  ) => void;
  onPhotoSide: (target: StageMediaTarget, side: InlineMediaSide) => void;
  onClearPhoto: (target: StageMediaTarget) => void;
  onGestureStart: () => void;
  onGestureEnd: () => void;
  onDragOverBlock: (blockIndex: number, event: DragEvent<HTMLElement>) => void;
  onDropBlock: () => void;
  onStyle: (blockIndex: number, style: TextBlockType) => void;
  onToggleBold: (blockIndex: number) => void;
  onToggleIndent: (blockIndex: number) => void;
  onToggleRule: (blockIndex: number) => void;
  onSetIcon: (blockIndex: number, icon: HeadingIcon | "none") => void;
  onDeleteBlock: (blockIndex: number) => void;
  onDeleteListItem: (blockIndex: number, itemIndex: number) => void;
  onAddTableRow: (blockIndex: number) => void;
  onAddTableColumn: (blockIndex: number) => void;
  onDeleteTableRow: (blockIndex: number, rowIndex: number) => void;
  onInsert: (index: number, choice: TextBlockType | "list" | "table" | "photo" | "video" | "divider") => void;
  onBlockSpan: (blockIndex: number, span: number) => void;
  onBlockWidth: (blockIndex: number, mode: BlockWidthMode) => void;
  onDragStartBlock: (blockIndex: number, event: DragEvent<HTMLElement>) => void;
  onDragEndBlock: () => void;
};

export const StageEditContext = createContext<StageSession | null>(null);
