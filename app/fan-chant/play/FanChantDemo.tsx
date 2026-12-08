"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CONSENT_TEXT, RECORD_MS, type PublicChant } from "@/lib/fan-chant/logic";

type Mode = "garden" | "night";

function deviceId(): string {
  const key = "fan-chant-device";
  const existing = window.localStorage.getItem(key);
  if (existing) return existing;
  const next = `fan${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
  window.localStorage.setItem(key, next);
  return next;
}

function pickMime(): string {
  const options = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
  for (const mime of options) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return "video/webm";
}

export default function FanChantDemo() {
  const [mode, setMode] = useState<Mode>("garden");
  const [chants, setChants] = useState<PublicChant[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [phase, setPhase] = useState<"idle" | "live" | "preview">("idle");
  const [secondsLeft, setSecondsLeft] = useState(RECORD_MS / 1000);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<Blob | null>(null);
  const [saving, setSaving] = useState(false);
  const [label, setLabel] = useState("");
  const liveVideo = useRef<HTMLVideoElement | null>(null);
  const screenVideo = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const phone = useRef("");

  const load = useCallback(async () => {
    if (!phone.current) phone.current = deviceId();
    const res = await fetch(`/api/fan-chant/chants?deviceId=${encodeURIComponent(phone.current)}`, { cache: "no-store" });
    if (!res.ok) return;
    const body = (await res.json()) as { chants: PublicChant[] };
    setChants(body.chants);
    setSelectedId((current) => current ?? body.chants[0]?.id ?? null);
  }, []);

  useEffect(() => {
    phone.current = deviceId();
    void load();
    const timer = window.setInterval(() => void load(), 4000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (phase !== "live") return;
    let cancelled = false;
    void startRecording(() => cancelled);
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
    // The camera element is on screen before this runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    const node = screenVideo.current;
    if (!node) return;
    void node.play().catch(() => undefined);
  }, [selectedId]);

  async function startRecording(cancelled: () => boolean) {
    setError(null);
    if (!consent) {
      setError("Agree before the video can be watched.");
      setPhase("idle");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      setError("This browser cannot record a video. Try the phone camera or a current desktop browser.");
      setPhase("idle");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 1280 } },
      });
      if (cancelled()) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      if (liveVideo.current) {
        liveVideo.current.srcObject = stream;
        await liveVideo.current.play();
      }
      const mime = pickMime();
      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 900_000 });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      const blob = await new Promise<Blob>((resolve, reject) => {
        recorder.onerror = () => reject(new Error("record"));
        recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
        recorder.start();
        const started = Date.now();
        const tick = window.setInterval(() => {
          if (cancelled() || recorder.state === "inactive") {
            window.clearInterval(tick);
            return;
          }
          const left = Math.max(0, Math.ceil((RECORD_MS - (Date.now() - started)) / 1000));
          setSecondsLeft(left);
        }, 200);
        window.setTimeout(() => {
          window.clearInterval(tick);
          if (recorder.state !== "inactive") recorder.stop();
        }, RECORD_MS);
      });
      stream.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      if (cancelled() || blob.size === 0) {
        setPhase("idle");
        return;
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewFile(blob);
      setPreviewUrl(URL.createObjectURL(blob));
      setPhase("preview");
    } catch {
      if (!cancelled()) {
        setError("The camera needs permission before a person can be recorded.");
        setPhase("idle");
      }
    }
  }

  async function plant() {
    if (!previewFile) return;
    setSaving(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("video", previewFile, "chant.webm");
      form.set("deviceId", phone.current || deviceId());
      form.set("label", label);
      form.set("consent", "yes");
      const res = await fetch("/api/fan-chant/chants", { method: "POST", body: form });
      const body = (await res.json()) as { chant?: PublicChant; error?: string };
      if (!res.ok || !body.chant) {
        setError(body.error || "Could not keep that video.");
        return;
      }
      setSelectedId(body.chant.id);
      setMode("night");
      setPhase("idle");
      setPreviewFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setLabel("");
      await load();
    } catch {
      setError("Could not keep that video.");
    } finally {
      setSaving(false);
    }
  }

  async function heart(id: string) {
    const res = await fetch(`/api/fan-chant/chants/${id}/heart`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId: phone.current || deviceId() }),
    });
    if (res.ok) await load();
  }

  const selected = chants.find((chant) => chant.id === selectedId) ?? chants[0] ?? null;

  return (
    <main className="min-h-[100dvh] bg-black text-white lg:grid lg:grid-cols-[minmax(0,1fr)_380px]">
      <section className="relative flex min-h-[46dvh] flex-col justify-end bg-black lg:min-h-[100dvh]">
        <img src="/fan-chant/arena.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-6">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-white/80">
            {mode === "night" ? "Rivalry Night" : "Chant Garden"}
          </p>
          <div
            className={`mt-4 overflow-hidden bg-black shadow-[0_0_0_1px_rgba(255,255,255,0.2)] ${selected ? "w-fit max-w-full" : "w-full max-w-3xl"}`}
          >
            {selected ? (
              <video
                key={selected.id}
                ref={screenVideo}
                src={`/api/fan-chant/video/${selected.id}`}
                className="mx-auto aspect-[9/16] max-h-[58dvh] w-auto max-w-full bg-black object-contain sm:max-h-[72dvh]"
                autoPlay
                loop
                playsInline
                controls
              />
            ) : (
              <img src="/fan-chant/postcard.jpg" alt="Fan Chant" className="max-h-[58dvh] w-full object-cover sm:max-h-[72dvh]" />
            )}
          </div>
          <p className="mt-4 max-w-md text-center text-sm text-white/80" style={{ textShadow: "0 1px 10px #000" }}>
            {selected
              ? `${selected.label}${selected.leading ? " · Leading" : ""} · ${selected.hearts} ${selected.hearts === 1 ? "heart" : "hearts"}`
              : "The screen is waiting for the first person."}
          </p>
          {selected ? (
            <button
              type="button"
              onClick={() => void heart(selected.id)}
              className="mt-3 rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em]"
              style={{
                borderColor: selected.mine ? "white" : "rgba(255,255,255,0.35)",
                background: selected.mine ? "white" : "transparent",
                color: selected.mine ? "black" : "white",
              }}
              aria-pressed={selected.mine}
            >
              {selected.mine ? "Hearted" : "Heart this video"}
            </button>
          ) : null}
          <p className="mt-2 max-w-md text-center text-sm text-white/70" style={{ textShadow: "0 1px 10px #000" }}>
            {mode === "night"
              ? "A video of a person, up on the building. Hearts show a lead. The team chooses what the arena plays."
              : "Videos of people. Watch a face, heart it, or record your own for the screen."}
          </p>
        </div>
      </section>

      <aside className="flex min-h-[48dvh] flex-col border-t border-white/15 bg-black lg:h-[100dvh] lg:overflow-y-auto lg:border-l lg:border-t-0">
        <div className="flex gap-2 px-4 pt-4">
          {(
            [
              ["garden", "Chant Garden"],
              ["night", "Rivalry Night"],
            ] as const
          ).map(([id, name]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className="rounded-full border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.14em]"
              style={{
                borderColor: mode === id ? "white" : "rgba(255,255,255,0.25)",
                background: mode === id ? "white" : "transparent",
                color: mode === id ? "black" : "white",
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <p className="px-4 pt-4 text-sm leading-relaxed text-white/70">
          {mode === "garden"
            ? "The home team’s garden stays open all season. Each chant is a video of a person, ready for the arena screen."
            : "Tonight’s screen. The most loved videos lead. Nothing is decided until the team says so."}
        </p>

        <div className="mt-4 flex gap-3 overflow-x-auto px-4 pb-2">
          {chants.map((chant) => (
            <button
              key={chant.id}
              type="button"
              onClick={() => setSelectedId(chant.id)}
              className="w-24 shrink-0 text-left"
            >
              <video
                src={`/api/fan-chant/video/${chant.id}`}
                muted
                autoPlay
                loop
                playsInline
                className="aspect-[3/4] w-full bg-white/10 object-cover"
                style={{ outline: chant.id === selected?.id ? "2px solid white" : "2px solid transparent" }}
              />
              <span className="mt-1 block truncate text-[11px] text-white/80">{chant.label}</span>
              <span className="text-[11px] text-white/50">
                {chant.hearts} {chant.leading ? "· Leading" : ""}
              </span>
            </button>
          ))}
          {chants.length === 0 ? <p className="text-sm text-white/50">No videos yet. Record the first person.</p> : null}
        </div>

        <ul className="mt-2 flex-1 px-4">
          {chants.map((chant) => (
            <li key={chant.id} className="flex items-center gap-3 border-t border-white/10 py-3">
              <button type="button" onClick={() => setSelectedId(chant.id)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm">{chant.label}</span>
                <span className="text-[11px] uppercase tracking-[0.14em] text-white/50">
                  {chant.hearts} {chant.hearts === 1 ? "heart" : "hearts"}
                  {chant.leading ? " · Leading" : ""}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void heart(chant.id)}
                className="rounded-full border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.14em]"
                style={{
                  borderColor: chant.mine ? "white" : "rgba(255,255,255,0.3)",
                  background: chant.mine ? "white" : "transparent",
                  color: chant.mine ? "black" : "white",
                }}
                aria-pressed={chant.mine}
              >
                {chant.mine ? "Hearted" : "Heart"}
              </button>
            </li>
          ))}
        </ul>

        <div className="sticky bottom-0 border-t border-white/15 bg-black px-4 py-4">
          {phase === "idle" ? (
            <>
              <label className="flex items-start gap-3 text-sm text-white/80">
                <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1" />
                <span>{CONSENT_TEXT}</span>
              </label>
              <button
                type="button"
                disabled={!consent}
                onClick={() => {
                  setSecondsLeft(RECORD_MS / 1000);
                  setPhase("live");
                }}
                className="mt-3 w-full rounded-full bg-white py-3 text-sm font-semibold uppercase tracking-[0.14em] text-black disabled:opacity-40"
              >
                Record a video
              </button>
            </>
          ) : null}
          {phase === "live" ? (
            <div>
              <video ref={liveVideo} muted playsInline className="aspect-[3/4] w-full bg-white/10 object-cover" />
              <p className="mt-2 text-center text-sm">{secondsLeft}s</p>
            </div>
          ) : null}
          {phase === "preview" && previewUrl ? (
            <div>
              <video src={previewUrl} controls playsInline className="aspect-[3/4] w-full bg-white/10 object-cover" />
              <input
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder="Name this chant"
                className="mt-3 w-full border border-white/20 bg-black px-3 py-2 text-sm text-white"
                aria-label="Name this chant"
              />
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPhase("idle");
                    setPreviewFile(null);
                    if (previewUrl) URL.revokeObjectURL(previewUrl);
                    setPreviewUrl(null);
                  }}
                  className="flex-1 rounded-full border border-white/30 py-3 text-xs font-semibold uppercase tracking-[0.14em]"
                >
                  Try again
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void plant()}
                  className="flex-1 rounded-full bg-white py-3 text-xs font-semibold uppercase tracking-[0.14em] text-black disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Put it on the screen"}
                </button>
              </div>
            </div>
          ) : null}
          {error ? <p className="mt-3 text-sm text-white">{error}</p> : null}
        </div>
      </aside>
    </main>
  );
}
