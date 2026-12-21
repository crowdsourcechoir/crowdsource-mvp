import { pitchTextParts } from "@/lib/pitches/rich-text";

/** A stored newline is a designed line break. HTML would otherwise collapse it. */
function TextWithBreaks({ text }: { text: string }) {
  const lines = text.split("\n");
  if (lines.length === 1) return text;
  return lines.map((line, index) => (
    <span key={index}>
      {index > 0 ? <br /> : null}
      {line}
    </span>
  ));
}

export function PitchText({ text }: { text: string }) {
  return pitchTextParts(text).map((part, index) => {
    const inner = part.bold ? (
      <strong className="font-bold">
        <TextWithBreaks text={part.text} />
      </strong>
    ) : (
      <TextWithBreaks text={part.text} />
    );
    if (part.href) {
      const external = part.href.startsWith("https://");
      return (
        <a
          key={index}
          href={part.href}
          target={external ? "_blank" : undefined}
          rel={external ? "noreferrer" : undefined}
          className="text-[#CFFF81] underline decoration-[#CFFF81]/70 underline-offset-4 transition-opacity hover:opacity-85"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          {inner}
        </a>
      );
    }
    return part.bold ? (
      <strong key={index} className="font-bold">
        <TextWithBreaks text={part.text} />
      </strong>
    ) : (
      <span key={index}>
        <TextWithBreaks text={part.text} />
      </span>
    );
  });
}
