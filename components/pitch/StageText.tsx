"use client";

import { memo, useLayoutEffect, useRef, useState } from "react";
import { htmlToPitchText, pitchTextToHtml } from "@/lib/pitches/rich-text";

const focusedKeys = new Set<string>();
const emittedText = new Map<string, string>();

function StageTextField({
  text,
  fieldKey,
  label,
  className = "",
  onChange,
  onFocus,
  onBlur,
  onEnter,
  onSlash,
}: {
  text: string;
  fieldKey: string;
  label: string;
  className?: string;
  onChange: (value: string) => void;
  onFocus: () => void;
  onBlur: () => void;
  onEnter?: () => void;
  onSlash?: () => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const lastEmitted = useRef(text);
  const [html, setHtml] = useState(() => pitchTextToHtml(text));

  useLayoutEffect(() => {
    if (focusedKeys.has(fieldKey) && text === lastEmitted.current) return;
    lastEmitted.current = text;
    emittedText.set(fieldKey, text);
    setHtml(pitchTextToHtml(text));
  }, [text, fieldKey]);

  return (
    <span
      ref={ref}
      role="textbox"
      aria-label={label}
      aria-multiline="true"
      contentEditable
      suppressContentEditableWarning
      data-stage-field={fieldKey}
      data-placeholder={label}
      data-empty={text.trim() ? undefined : ""}
      spellCheck
      className={`block outline-none [overflow-wrap:anywhere] ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
      onFocus={() => {
        focusedKeys.add(fieldKey);
        onFocus();
      }}
      onBlur={() => {
        focusedKeys.delete(fieldKey);
        const value = htmlToPitchText(ref.current?.innerHTML ?? "");
        lastEmitted.current = value;
        emittedText.set(fieldKey, value);
        setHtml(pitchTextToHtml(value));
        onBlur();
      }}
      onInput={() => {
        const value = htmlToPitchText(ref.current?.innerHTML ?? "");
        lastEmitted.current = value;
        emittedText.set(fieldKey, value);
        onChange(value);
      }}
      onPaste={(event) => {
        event.preventDefault();
        const plain = event.clipboardData.getData("text/plain");
        document.execCommand("insertText", false, plain);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.shiftKey) {
          if (onEnter) {
            event.preventDefault();
            onEnter();
            return;
          }
          event.preventDefault();
          const inserted = document.execCommand("insertLineBreak");
          if (!inserted && ref.current) {
            const selection = window.getSelection();
            const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
            if (range && ref.current.contains(range.startContainer)) {
              range.deleteContents();
              const br = document.createElement("br");
              range.insertNode(br);
              range.setStartAfter(br);
              range.collapse(true);
              selection?.removeAllRanges();
              selection?.addRange(range);
            }
          }
          const value = htmlToPitchText(ref.current?.innerHTML ?? "");
          lastEmitted.current = value;
          emittedText.set(fieldKey, value);
          onChange(value);
          return;
        }
        if (event.key === "/" && text.trim() === "" && onSlash) {
          event.preventDefault();
          onSlash();
        }
      }}
      onMouseDown={(event) => event.stopPropagation()}
    />
  );
}

export const StageText = memo(StageTextField, (prev, next) => {
  if (prev.fieldKey !== next.fieldKey || prev.label !== next.label || prev.className !== next.className) return false;
  if (focusedKeys.has(next.fieldKey)) return next.text === (emittedText.get(next.fieldKey) ?? prev.text);
  return prev.text === next.text;
});
