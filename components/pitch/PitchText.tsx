import { pitchTextParts } from "@/lib/pitches/rich-text";

export function PitchText({ text }: { text: string }) {
  return pitchTextParts(text).map((part, index) => {
    const inner = part.bold ? <strong className="font-bold">{part.text}</strong> : part.text;
    if (part.href) {
      const external = part.href.startsWith("https://");
      return (
        <a
          key={index}
          href={part.href}
          target={external ? "_blank" : undefined}
          rel={external ? "noreferrer" : undefined}
          className="text-[#CFFF81] underline decoration-[#CFFF81]/70 underline-offset-4 transition-opacity hover:opacity-85"
        >
          {inner}
        </a>
      );
    }
    return part.bold ? (
      <strong key={index} className="font-bold">
        {part.text}
      </strong>
    ) : (
      <span key={index}>{part.text}</span>
    );
  });
}
