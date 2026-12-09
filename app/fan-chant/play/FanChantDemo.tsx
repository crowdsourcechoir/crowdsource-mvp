"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CONSENT_TEXT, RECORD_MS, type PublicChant } from "@/lib/fan-chant/logic";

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

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-9 w-9" aria-hidden>
      <path
        d="M12 20.2s-6.8-4.2-6.8-8.8C5.2 8.4 7 6.6 9.3 6.6c1.3 0 2.3.7 2.7 1.7.4-1 1.4-1.7 2.7-1.7 2.3 0 4.1 1.8 4.1 4.8 0 4.6-6.8 8.8-6.8 8.8z"
        fill={filled ? "#ff2d55" : "rgba(0,0,0,0.25)"}
        stroke={filled ? "#ff2d55" : "white"}
        strokeWidth="1.6"
      />
    </svg>
  );
}

export default function FanChantDemo() {
  const [chants, setChants] = useState<PublicChant[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "live" | "preview">("idle");
  const [secondsLeft, setSecondsLeft] = useState(RECORD_MS / 1000);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<Blob | null>(null);
  const [saving, setSaving] = useState(false);
  const [bloop, setBloop] = useState(0);
  const liveVideo = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const phone = useRef("");
  const touchY = useRef<number | null>(null);
  const wheelAt = useRef(0);

  const load = useCallback(async () => {
    if (!phone.current) phone.current = deviceId();
    const res = await fetch(`/api/fan-chant/chants?deviceId=${encodeURIComponent(phone.current)}`, { cache: "no-store" });
    if (!res.ok) return;
    const body = (await res.json()) as { chants: PublicChant[] };
    setChants(body.chants);
    setSelectedId((current) => (current && body.chants.some((chant) => chant.id === current) ? current : body.chants[0]?.id ?? null));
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
    // Camera element is mounted before this effect runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const selectedIndex = Math.max(0, chants.findIndex((chant) => chant.id === selectedId));
  const selected = chants[selectedIndex] ?? null;

  function step(delta: number) {
    if (phase !== "idle" || chants.length < 2) return;
    const next = (selectedIndex + delta + chants.length) % chants.length;
    setSelectedId(chants[next].id);
  }

  async function startRecording(cancelled: () => boolean) {
    setError(null);
    if (typeof MediaRecorder === "undefined") {
      setError("This browser cannot record a video. Try the phone camera.");
      setPhase("idle");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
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
      if (streamRef.current === stream) streamRef.current = null;
      if (cancelled()) return;
      if (blob.size === 0) {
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
      form.set("label", "");
      form.set("consent", "yes");
      const res = await fetch("/api/fan-chant/chants", { method: "POST", body: form });
      const body = (await res.json()) as { chant?: PublicChant; error?: string };
      if (!res.ok || !body.chant) {
        setError(body.error || "Could not keep that video.");
        return;
      }
      setSelectedId(body.chant.id);
      setPhase("idle");
      setPreviewFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      await load();
    } catch {
      setError("Could not keep that video.");
    } finally {
      setSaving(false);
    }
  }

  function discard() {
    setPhase("idle");
    setPreviewFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setError(null);
  }

  async function heart(chant: PublicChant) {
    const turningOn = !chant.mine;
    const res = await fetch(`/api/fan-chant/chants/${chant.id}/heart`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId: phone.current || deviceId() }),
    });
    if (!res.ok) return;
    if (turningOn) setBloop((count) => count + 1);
    await load();
  }

  return (
    <main
      className="relative h-[100dvh] overflow-hidden bg-black text-white"
      style={{ touchAction: "none" }}
      onTouchStart={(event) => {
        touchY.current = event.changedTouches[0]?.clientY ?? null;
      }}
      onTouchEnd={(event) => {
        if (touchY.current == null) return;
        const dy = touchY.current - (event.changedTouches[0]?.clientY ?? touchY.current);
        touchY.current = null;
        if (Math.abs(dy) < 48) return;
        step(dy > 0 ? 1 : -1);
      }}
      onWheel={(event) => {
        const now = Date.now();
        if (now - wheelAt.current < 450) return;
        if (Math.abs(event.deltaY) < 24) return;
        wheelAt.current = now;
        step(event.deltaY > 0 ? 1 : -1);
      }}
    >
      <style>{`
        @keyframes fan-heart-bloop {
          0% { transform: translate(-50%, -40%) scale(0.4); opacity: 0; }
          28% { transform: translate(-50%, -70%) scale(1.25); opacity: 1; }
          100% { transform: translate(-50%, -150%) scale(1); opacity: 0; }
        }
      `}</style>
      <div
        className="pointer-events-none absolute left-1/2 -translate-x-1/2"
        style={{ top: "-4vh", height: "max(155vh, 140vw)", aspectRatio: "2 / 3" }}
      >
        <img src="/fan-chant/arena.jpg" alt="" className="absolute inset-0 h-full w-full" />
        <div
          className="absolute overflow-hidden"
          style={{
            left: "14%",
            top: "13%",
            width: "72%",
            height: "29%",
            clipPath: "polygon(4% 0%, 96% 0%, 100% 100%, 0% 100%)",
          }}
        >
          {phase === "live" ? (
            <video ref={liveVideo} muted playsInline className="h-full w-full object-cover" />
          ) : phase === "preview" && previewUrl ? (
            <video src={previewUrl} autoPlay loop muted playsInline className="h-full w-full object-cover" />
          ) : selected ? (
            <video
              key={selected.id}
              src={`/api/fan-chant/video/${selected.id}`}
              autoPlay
              loop
              muted
              playsInline
              className="h-full w-full object-cover"
            />
          ) : null}
          {phase === "live" ? (
            <p className="absolute inset-0 flex items-center justify-center text-5xl font-semibold text-white" style={{ textShadow: "0 2px 16px #000" }}>
              {secondsLeft}
            </p>
          ) : null}
          {bloop > 0 && phase === "idle" ? (
            <span
              key={bloop}
              className="absolute left-1/2 top-1/2"
              style={{ animation: "fan-heart-bloop 700ms ease-out forwards" }}
            >
              <HeartIcon filled />
            </span>
          ) : null}
        </div>
      </div>

      {selected && phase === "idle" ? (
        <button
          type="button"
          aria-label={selected.mine ? "Hearted" : "Heart"}
          aria-pressed={selected.mine}
          onClick={() => void heart(selected)}
          className="absolute bottom-[18vh] right-4 flex flex-col items-center gap-1"
        >
          <HeartIcon filled={selected.mine} />
          <span className="text-xs font-semibold" style={{ textShadow: "0 1px 8px #000" }}>
            {selected.hearts}
          </span>
        </button>
      ) : null}

      <div className="absolute inset-x-0 bottom-6 flex justify-center px-4">
        {phase === "idle" ? (
          <button
            type="button"
            onClick={() => {
              setSecondsLeft(RECORD_MS / 1000);
              setError(null);
              setPhase("live");
            }}
            className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-black"
          >
            Record your own
          </button>
        ) : null}
        {phase === "preview" ? (
          <div className="flex w-full max-w-sm flex-col gap-2">
            <p className="text-center text-xs leading-relaxed text-white/80" style={{ textShadow: "0 1px 8px #000" }}>
              {CONSENT_TEXT}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={discard}
                className="flex-1 rounded-full border border-white/40 bg-black/40 py-3 text-xs font-semibold uppercase tracking-[0.14em]"
              >
                Again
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
      </div>
      {error ? (
        <p className="absolute inset-x-4 bottom-24 text-center text-sm text-white" style={{ textShadow: "0 1px 8px #000" }}>
          {error}
        </p>
      ) : null}
    </main>
  );
}
