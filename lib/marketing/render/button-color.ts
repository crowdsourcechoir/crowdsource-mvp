/** Label colors Joel can pick on an email button. */
export const BUTTON_TEXT_COLORS = [
  { id: "lime", label: "Lime", hex: "#CFFF81" },
  { id: "purple", label: "Purple", hex: "#6D28D9" },
  { id: "pink", label: "Pink", hex: "#FF4FA3" },
  { id: "black", label: "Black", hex: "#000000" },
  { id: "white", label: "White", hex: "#ffffff" },
] as const;

export type ButtonTextColor = (typeof BUTTON_TEXT_COLORS)[number]["hex"];

export function normalizeButtonTextColor(value: unknown): ButtonTextColor | null {
  if (typeof value !== "string") return null;
  const hex = value.trim().toLowerCase();
  const match = BUTTON_TEXT_COLORS.find((color) => color.hex.toLowerCase() === hex);
  return match ? match.hex : null;
}

export function storedButtonTextColor(props: Record<string, unknown>): ButtonTextColor | null {
  return normalizeButtonTextColor(props.buttonTextColor);
}
