"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_FAN_CHANT_TIMING, fanChantCaptureRates, formatChantCount, MAX_VIDEO_BYTES, type FanChantTiming, type PublicChant } from "@/lib/fan-chant/logic";

function deviceId(): string {
  const key = "fan-chant-device";
  const existing = window.localStorage.getItem(key);
  if (existing) return existing;
  const next = `fan${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
  window.localStorage.setItem(key, next);
  return next;
}

function pickMime(): string {
  const options = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/mp4", "video/webm"];
  for (const mime of options) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return "video/webm";
}

/** Front camera at 720p, and a full mic take with the chant left intact. */
async function openChantCamera(): Promise<MediaStream> {
  const video: MediaTrackConstraints = {
    facingMode: "user",
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { ideal: 30 },
  };
  const audio: MediaTrackConstraints = {
    echoCancellation: { ideal: false },
    noiseSuppression: { ideal: false },
    autoGainControl: { ideal: true },
    channelCount: { ideal: 1 },
    sampleRate: { ideal: 48000 },
  };
  try {
    return await navigator.mediaDevices.getUserMedia({ audio, video });
  } catch {
    return navigator.mediaDevices.getUserMedia({ audio: true, video: { facingMode: "user" } });
  }
}

function openRecorder(stream: MediaStream, mime: string, videoBitsPerSecond: number, audioBitsPerSecond: number): MediaRecorder {
  const attempts: MediaRecorderOptions[] = [
    { mimeType: mime, videoBitsPerSecond, audioBitsPerSecond },
    { mimeType: mime, videoBitsPerSecond },
    { mimeType: mime },
  ];
  let last: unknown;
  for (const options of attempts) {
    try {
      return new MediaRecorder(stream, options);
    } catch (err) {
      last = err;
    }
  }
  if (last) throw last;
  return new MediaRecorder(stream);
}

/** A silent tap during the button press lets the next video play out loud. */
function unlockSound() {
  const audio = new Audio("data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=");
  void audio.play().catch(() => undefined);
}

function wait(ms: number, cancelled: () => boolean): Promise<boolean> {
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = window.setInterval(() => {
      if (cancelled()) {
        window.clearInterval(tick);
        resolve(false);
        return;
      }
      if (Date.now() - started >= ms) {
        window.clearInterval(tick);
        resolve(true);
      }
    }, 80);
  });
}

const glassButton =
  "rounded-full border border-[#e4c8ff]/45 bg-[#7c3aed]/15 px-6 py-3 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-md";

/** A wide window shows the stadium, with the chant inside a phone. */
function desktopLayout(vw: number, vh: number): boolean {
  return vw >= 960 && vw > vh;
}

function phoneShell(vw: number, vh: number): { width: number; height: number; pad: number } {
  const heightCap = Math.min(vh * 0.9, 860);
  let width = heightCap * 0.48;
  const maxWidth = Math.min(vw * 0.34, 420);
  if (width > maxWidth) width = maxWidth;
  return { width, height: width / 0.48, pad: Math.max(10, Math.round(width * 0.03)) };
}

/** The portrait plate is 9:16. Cover it the way a phone crops a photo. */
function coverFrame(vw: number, vh: number): { left: number; top: number; width: number; height: number } {
  const ratio = 9 / 16;
  if (vw / vh < ratio) {
    const height = vh;
    const width = height * ratio;
    return { left: (vw - width) / 2, top: 0, width, height };
  }
  const width = vw;
  const height = width / ratio;
  return { left: 0, top: (vh - height) / 2, width, height };
}

function HeartIcon({ filled, className = "h-9 w-9" }: { filled: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M12.1 20.4c-.2.1-.4.1-.6 0C6.2 17.2 3.2 14.2 3.2 10.4 3.2 8 5 6.2 7.4 6.2c1.4 0 2.6.7 3.3 1.8.7-1.1 1.9-1.8 3.3-1.8 2.4 0 4.2 1.8 4.2 4.2 0 3.8-3 6.8-6.1 10z"
        fill={filled ? "#fe2c55" : "white"}
      />
    </svg>
  );
}

/** The forward arrow from the rail: a right-pointing head with a hooked tail. */
function ForwardIcon({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M14.2 4.4c.4-.4 1.1-.4 1.5 0l5.6 5.5c.4.4.4 1.1 0 1.5l-5.6 5.5c-.4.4-1.1.4-1.5 0-.4-.4-.4-1.1 0-1.5l3.8-3.7H9.4c-2.5 0-4.6 2-4.6 4.6v1.6c0 .6-.5 1.1-1.1 1.1s-1.1-.5-1.1-1.1v-1.6c0-3.7 3-6.8 6.8-6.8h8.6l-3.8-3.7c-.4-.4-.4-1.1 0-1.4z"
        fill="white"
      />
    </svg>
  );
}

function chantLink(id: string): string {
  const url = new URL("/fan-chant/play", window.location.origin);
  url.searchParams.set("v", id);
  return url.toString();
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden>
      <path d="M3 9.2v5.6h4.2L13 20.2V3.8L7.2 9.2H3z" fill="white" />
      {muted ? (
        <path d="M16.2 9.2 21 15.2M21 9.2l-4.8 6" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M16 9.1a3.8 3.8 0 0 1 0 5.8M18.6 6.6a7 7 0 0 1 0 10.8" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}

/** Clears the home indicator and the bottom of the screen. */
const aboveHands = "calc(env(safe-area-inset-bottom, 0px) + 18%)";
const railBottom = "calc(env(safe-area-inset-bottom, 0px) + 31%)";

type Phase = "idle" | "take" | "review";

export default function FanChantDemo() {
  const [chants, setChants] = useState<PublicChant[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [timing, setTiming] = useState<FanChantTiming>(DEFAULT_FAN_CHANT_TIMING);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [beat, setBeat] = useState<"countdown" | "recording">("countdown");
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_FAN_CHANT_TIMING.countdownSeconds);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<Blob | null>(null);
  const [saving, setSaving] = useState(false);
  const [bloop, setBloop] = useState(0);
  const [soundOn, setSoundOn] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [heartPop, setHeartPop] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [frame, setFrame] = useState({ left: 0, top: 0, width: 390, height: 693 });
  const [viewport, setViewport] = useState({ w: 390, h: 844 });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [glide, setGlide] = useState(true);
  const [nudge, setNudge] = useState(0);
  const [hinting, setHinting] = useState(false);
  const scrollArmed = useRef(true);
  const hintTimers = useRef<number[]>([]);
  const liveVideo = useRef<HTMLVideoElement | null>(null);
  const reviewVideo = useRef<HTMLVideoElement | null>(null);
  const activeVideo = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stopTake = useRef(false);
  const phone = useRef("");
  const timingRef = useRef(timing);
  const wheelAt = useRef(0);
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const lastTap = useRef(0);
  const heartsAhead = useRef<Record<string, boolean>>({});
  const heartToken = useRef<Record<string, number>>({});
  const forwardsAhead = useRef<Record<string, number>>({});
  const clipRef = useRef<{ id: string; file: File } | null>(null);
  const linkRead = useRef(false);
  const linkedId = useRef<string | null>(null);
  const soundChosen = useRef(false);
  timingRef.current = timing;

  const load = useCallback(async () => {
    if (!phone.current) phone.current = deviceId();
    const res = await fetch(`/api/fan-chant/chants?deviceId=${encodeURIComponent(phone.current)}`, { cache: "no-store" });
    if (!res.ok) return;
    const body = (await res.json()) as { chants: PublicChant[]; timing?: FanChantTiming };
    if (!linkRead.current) {
      linkRead.current = true;
      const fromLink = new URLSearchParams(window.location.search).get("v");
      linkedId.current = fromLink && /^[0-9a-zA-Z-]{8,80}$/.test(fromLink) ? fromLink : null;
    }
    setChants(
      body.chants.map((chant) => {
        let next = chant;
        const ahead = heartsAhead.current[chant.id];
        if (ahead !== undefined) {
          if (ahead === chant.mine) delete heartsAhead.current[chant.id];
          else next = { ...next, mine: ahead, hearts: Math.max(0, next.hearts + (ahead ? 1 : -1)) };
        }
        const forwarded = forwardsAhead.current[chant.id];
        if (forwarded !== undefined) {
          if (chant.forwards >= forwarded) delete forwardsAhead.current[chant.id];
          else next = { ...next, forwards: forwarded };
        }
        return next;
      }),
    );
    if (body.timing) setTiming(body.timing);
    setSelectedId((current) => {
      if (current && body.chants.some((chant) => chant.id === current)) return current;
      const linked = linkedId.current;
      if (linked && body.chants.some((chant) => chant.id === linked)) return linked;
      return body.chants[0]?.id ?? null;
    });
  }, []);

  useEffect(() => {
    if (!selectedId || phase !== "idle") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("v") === selectedId) return;
    url.searchParams.set("v", selectedId);
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }, [selectedId, phase]);

  useEffect(() => {
    if (!selectedId || phase !== "idle") return;
    let cancel = false;
    void fetch(`/api/fan-chant/video/${selectedId}`)
      .then(async (res) => {
        if (!res.ok || cancel) return;
        const blob = await res.blob();
        if (cancel || blob.size === 0) return;
        const type = blob.type || "video/webm";
        const ext = type.includes("mp4") ? "mp4" : "webm";
        clipRef.current = { id: selectedId, file: new File([blob], `fan-chant.${ext}`, { type }) };
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [selectedId, phase]);

  useEffect(() => {
    phone.current = deviceId();
    void load();
    const timer = window.setInterval(() => void load(), 4000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const read = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);

  const desktop = desktopLayout(viewport.w, viewport.h);
  const shell = phoneShell(viewport.w, viewport.h);

  useEffect(() => {
    return () => hintTimers.current.forEach((id) => window.clearTimeout(id));
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const rect = stage.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) setFrame(coverFrame(rect.width, rect.height));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [desktop]);

  useEffect(() => {
    if (phase !== "take") return;
    let cancelled = false;
    void runTake(() => cancelled);
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
    // The camera element is mounted with the take phase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (phase === "take") return;
    const video = phase === "review" ? reviewVideo.current : activeVideo.current;
    if (!video) return;
    if (!soundOn) {
      video.muted = true;
      return;
    }
    playOutLoud(video);
  }, [soundOn, phase, previewUrl, selectedId]);

  useEffect(() => {
    try {
      if (window.localStorage.getItem("fan-chant-hint-arrow")) return;
    } catch {
      return;
    }
    setShowHint(true);
    const hide = window.setTimeout(() => {
      setShowHint(false);
      try {
        window.localStorage.setItem("fan-chant-hint-arrow", "1");
      } catch {
        /* the hint can simply fade */
      }
    }, 5600);
    return () => window.clearTimeout(hide);
  }, []);

  const selectedIndex = Math.max(0, chants.findIndex((chant) => chant.id === selectedId));
  const selected = chants[selectedIndex] ?? null;

  function step(delta: number) {
    if (phase !== "idle" || chants.length < 2) return;
    const next = (selectedIndex + delta + chants.length) % chants.length;
    setSelectedId(chants[next].id);
  }

  function playOutLoud(video: HTMLVideoElement | null) {
    if (!video) return;
    video.muted = false;
    video.volume = 1;
    void video.play().catch(() => undefined);
  }

  function currentVideo(): HTMLVideoElement | null {
    return phase === "review" ? reviewVideo.current : activeVideo.current;
  }

  async function runTake(cancelled: () => boolean) {
    stopTake.current = false;
    setError(null);
    setBeat("countdown");
    const countdown = timingRef.current.countdownSeconds;
    const recordSeconds = timingRef.current.recordSeconds;
    setSecondsLeft(countdown);
    if (typeof MediaRecorder === "undefined") {
      setError("This browser cannot record a video. Try the phone camera.");
      setPhase("idle");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await openChantCamera();
    } catch {
      if (!cancelled()) {
        setError("The camera and microphone need a yes before a chant can go on the screen.");
        setPhase("idle");
      }
      return;
    }
    const mic = stream.getAudioTracks()[0];
    if (!mic || mic.readyState === "ended") {
      stream.getTracks().forEach((track) => track.stop());
      if (!cancelled()) {
        setError("The microphone needs a yes so the chant has sound.");
        setPhase("idle");
      }
      return;
    }
    mic.enabled = true;
    const camera = stream.getVideoTracks()[0];
    if (camera) {
      await camera
        .applyConstraints({ width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } })
        .catch(() => undefined);
    }
    if (cancelled() || stopTake.current) {
      stream.getTracks().forEach((track) => track.stop());
      if (stopTake.current && !cancelled()) setPhase("idle");
      return;
    }
    streamRef.current = stream;
    if (liveVideo.current) {
      liveVideo.current.srcObject = stream;
      liveVideo.current.muted = true;
      await liveVideo.current.play().catch(() => undefined);
    }
    const halt = () => cancelled() || stopTake.current;
    for (let left = countdown; left >= 1; left -= 1) {
      if (halt()) {
        if (stopTake.current && !cancelled()) {
          stream.getTracks().forEach((track) => track.stop());
          if (streamRef.current === stream) streamRef.current = null;
          setPhase("idle");
        }
        return;
      }
      setSecondsLeft(left);
      const ok = await wait(1000, halt);
      if (!ok) {
        if (stopTake.current && !cancelled()) {
          stream.getTracks().forEach((track) => track.stop());
          if (streamRef.current === stream) streamRef.current = null;
          setPhase("idle");
        }
        return;
      }
    }
    if (halt()) return;
    setBeat("recording");
    setSecondsLeft(recordSeconds);
    const mime = pickMime();
    const rates = fanChantCaptureRates(recordSeconds);
    let recorder: MediaRecorder;
    try {
      recorder = openRecorder(stream, mime, rates.videoBitsPerSecond, rates.audioBitsPerSecond);
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      if (streamRef.current === stream) streamRef.current = null;
      if (!cancelled()) {
        setError("This browser cannot record a video. Try the phone camera.");
        setPhase("idle");
      }
      return;
    }
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    const stopped = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || mime }));
    });
    try {
      try {
        recorder.start(200);
      } catch {
        recorder.start();
      }
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      if (streamRef.current === stream) streamRef.current = null;
      if (!cancelled()) {
        setError("This browser cannot record a video. Try the phone camera.");
        setPhase("idle");
      }
      return;
    }
    const started = Date.now();
    const recordMs = recordSeconds * 1000;
    const ticker = window.setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((recordMs - (Date.now() - started)) / 1000)));
    }, 200);
    await wait(recordMs, halt);
    window.clearInterval(ticker);
    if (recorder.state !== "inactive") recorder.stop();
    const blob = await stopped;
    stream.getTracks().forEach((track) => track.stop());
    if (streamRef.current === stream) streamRef.current = null;
    if (liveVideo.current) liveVideo.current.srcObject = null;
    if (cancelled()) return;
    if (blob.size < 1500) {
      setError("That take came out empty. Try again.");
      setPhase("idle");
      return;
    }
    setPreviewFile(blob);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(blob);
    });
    setPhase("review");
  }

  async function keep() {
    if (!previewFile) return;
    if (previewFile.size > MAX_VIDEO_BYTES) {
      setError("That take is too big to keep. Record a shorter chant.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const form = new FormData();
      const ext = previewFile.type.includes("mp4") ? "mp4" : "webm";
      form.set("video", previewFile, `chant.${ext}`);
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
      setPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return null;
      });
      await load();
    } catch {
      setError("Could not keep that video.");
    } finally {
      setSaving(false);
    }
  }

  function rerecord() {
    setPreviewFile(null);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    setError(null);
    setBeat("countdown");
    setSecondsLeft(timing.countdownSeconds);
    setPhase("take");
  }

  function dismissHint() {
    setShowHint(false);
    try {
      window.localStorage.setItem("fan-chant-hint-arrow", "1");
    } catch {
      /* the hint can simply fade */
    }
  }

  function toggleSound() {
    soundChosen.current = true;
    const next = !soundOn;
    const video = currentVideo();
    if (next) {
      unlockSound();
      if (video) {
        video.muted = false;
        video.volume = 1;
        void video.play().catch(() => undefined);
      }
    } else if (video) {
      video.muted = true;
    }
    setSoundOn(next);
  }

  function heart(chant: PublicChant) {
    const nextMine = !chant.mine;
    const token = (heartToken.current[chant.id] ?? 0) + 1;
    heartToken.current[chant.id] = token;
    heartsAhead.current[chant.id] = nextMine;
    setChants((list) =>
      list.map((item) =>
        item.id === chant.id ? { ...item, mine: nextMine, hearts: Math.max(0, item.hearts + (nextMine ? 1 : -1)) } : item,
      ),
    );
    if (nextMine) {
      setBloop((count) => count + 1);
      setHeartPop((count) => count + 1);
    }
    dismissHint();
    void fetch(`/api/fan-chant/chants/${chant.id}/heart`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId: phone.current || deviceId() }),
    }).then((res) => {
      if (heartToken.current[chant.id] !== token) return;
      if (res.ok) return;
      delete heartsAhead.current[chant.id];
      setChants((list) =>
        list.map((item) =>
          item.id === chant.id ? { ...item, mine: !nextMine, hearts: Math.max(0, item.hearts + (nextMine ? -1 : 1)) } : item,
        ),
      );
    });
  }

  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice((current) => (current === message ? null : current)), 1600);
  }

  async function forward(chant: PublicChant) {
    const url = chantLink(chant.id);
    const cached = clipRef.current?.id === chant.id ? clipRef.current.file : null;
    const payload: ShareData = { title: "Fan Chant", text: "Watch this chant", url };
    let sent = false;
    try {
      if (typeof navigator.share === "function") {
        const withFile = Boolean(cached && navigator.canShare?.({ files: [cached] }));
        await navigator.share(withFile ? { ...payload, files: [cached!] } : payload);
        sent = true;
      } else {
        await navigator.clipboard.writeText(url);
        flash("Link copied");
        sent = true;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(url);
        flash("Link copied");
        sent = true;
      } catch {
        setError("Could not forward that chant.");
      }
    }
    if (!sent) return;
    const nextCount = chant.forwards + 1;
    forwardsAhead.current[chant.id] = nextCount;
    setChants((list) => list.map((item) => (item.id === chant.id ? { ...item, forwards: nextCount } : item)));
    void fetch(`/api/fan-chant/chants/${chant.id}/forward`, { method: "POST" }).then((res) => {
      if (res.ok) return;
      if (forwardsAhead.current[chant.id] !== nextCount) return;
      delete forwardsAhead.current[chant.id];
      setChants((list) => list.map((item) => (item.id === chant.id ? { ...item, forwards: Math.max(0, item.forwards - 1) } : item)));
    });
  }

  function releaseDrag(dy: number, dx: number, boxHeight: number) {
    setDragging(false);
    const swiping = Math.abs(dy) > 72 && Math.abs(dy) > Math.abs(dx) && chants.length > 1 && phase === "idle";
    if (swiping) {
      dismissHint();
      setDrag(dy < 0 ? -boxHeight : boxHeight);
      window.setTimeout(() => {
        step(dy < 0 ? 1 : -1);
        setGlide(false);
        setDrag(0);
        window.requestAnimationFrame(() => setGlide(true));
      }, 220);
      return;
    }
    setDrag(0);
    if (Math.abs(dy) < 16 && Math.abs(dx) < 16 && phase === "idle" && selected) {
      const now = Date.now();
      if (now - lastTap.current < 300) {
        lastTap.current = 0;
        if (!selected.mine) void heart(selected);
      } else {
        lastTap.current = now;
      }
    }
  }

  const screenVideo =
    phase === "take" ? (
      <video key="live" ref={liveVideo} muted playsInline className="h-full w-full object-cover" />
    ) : phase === "review" && previewUrl ? (
      <video
        key="review"
        ref={reviewVideo}
        src={previewUrl}
        autoPlay
        loop
        playsInline
        muted={!soundOn}
        className="h-full w-full object-cover"
        onClick={() => {
          if (soundOn) return;
          toggleSound();
        }}
      />
    ) : (
      <div className="relative h-full w-full">
        {(chants.length > 1 ? [-1, 0, 1] : [0]).map((offset) => {
          const chant = chants[(selectedIndex + offset + chants.length) % chants.length];
          if (!chant) return null;
          return (
            <video
              key={`${chant.id}:${offset}`}
              ref={offset === 0 ? activeVideo : undefined}
              src={`/api/fan-chant/video/${chant.id}`}
              autoPlay
              loop
              muted={offset !== 0 || !soundOn}
              playsInline
              className="absolute inset-x-0 h-full w-full object-cover"
              style={{ top: `${offset * 100}%` }}
              onTimeUpdate={
                offset === 0
                  ? (event) => {
                      if (phase !== "idle" || chants.length < 2 || dragging) return;
                      const time = event.currentTarget.currentTime;
                      if (time < 0.35) scrollArmed.current = true;
                      if (!scrollArmed.current || time < 2.2) return;
                      scrollArmed.current = false;
                      hintTimers.current.forEach((id) => window.clearTimeout(id));
                      setHinting(true);
                      setNudge(-48);
                      hintTimers.current = [
                        window.setTimeout(() => setNudge(0), 680),
                        window.setTimeout(() => setHinting(false), 1300),
                      ];
                    }
                  : undefined
              }
            />
          );
        })}
      </div>
    );

  return (
    <main
      className="relative h-[100dvh] overflow-hidden bg-black text-white"
      style={{ touchAction: "none" }}
      onWheel={(event) => {
        if (phase !== "idle") return;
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
        @keyframes fan-heart-pop {
          0% { transform: scale(1); }
          35% { transform: scale(1.35); }
          100% { transform: scale(1); }
        }
        @keyframes fan-swipe-hint {
          0%, 100% { transform: translateY(0); opacity: 0.45; }
          50% { transform: translateY(-8px); opacity: 1; }
        }
      `}</style>
      {desktop ? <img src="/fan-chant/stands.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" /> : null}
      <div
        className={desktop ? "absolute left-1/2 top-1/2" : "absolute inset-0"}
        style={
          desktop
            ? { width: shell.width, height: shell.height, transform: "translate(-50%, -50%)" }
            : undefined
        }
      >
        {desktop ? (
          <div
            className="pointer-events-none absolute inset-0 rounded-[2.7rem] bg-[#07070c]"
            style={{ boxShadow: "0 40px 90px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.22)" }}
          >
            <span className="absolute left-1/2 top-[1.5%] h-[0.55%] w-[22%] -translate-x-1/2 rounded-full bg-white/20" />
          </div>
        ) : null}
        <div
          ref={stageRef}
          className="absolute overflow-hidden bg-black"
          style={desktop ? { inset: shell.pad, borderRadius: 32 } : { inset: 0 }}
        >
      <div className="absolute" style={{ left: frame.left, top: frame.top, width: frame.width, height: frame.height }}>
        <img src="/fan-chant/jumbotron.jpg" alt="" className="absolute inset-0 h-full w-full" />
        <div
          className="absolute overflow-hidden"
          style={{ left: "3.5%", top: "7%", width: "93%", height: "84%" }}
          onPointerDown={(event) => {
            if (phase !== "idle") return;
            event.currentTarget.setPointerCapture(event.pointerId);
            pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
            setDragging(true);
          }}
          onPointerMove={(event) => {
            const start = pointer.current;
            if (!start || start.id !== event.pointerId || phase !== "idle") return;
            setDrag(event.clientY - start.y);
          }}
          onPointerUp={(event) => {
            const start = pointer.current;
            if (!start || start.id !== event.pointerId) return;
            pointer.current = null;
            const box = event.currentTarget.getBoundingClientRect().height || frame.height * 0.84;
            releaseDrag(event.clientY - start.y, event.clientX - start.x, box);
          }}
          onPointerCancel={() => {
            pointer.current = null;
            setDragging(false);
            setDrag(0);
          }}
        >
          <div
            className="h-full w-full"
            style={{
              transform: `translateY(${drag + (dragging ? 0 : nudge)}px)`,
              transition: dragging || !glide ? "none" : hinting ? "transform 520ms ease" : "transform 220ms ease",
            }}
          >
            {screenVideo}
          </div>
          {phase === "take" ? (
            <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-7xl font-semibold text-white" style={{ textShadow: "0 2px 18px #000" }}>
              {beat === "recording" ? <span className="text-4xl tracking-[0.2em]">REC {secondsLeft}</span> : secondsLeft}
            </p>
          ) : null}
          {bloop > 0 && phase === "idle" ? (
            <span key={bloop} className="pointer-events-none absolute left-1/2 top-1/2" style={{ animation: "fan-heart-bloop 700ms ease-out forwards" }}>
              <HeartIcon filled />
            </span>
          ) : null}
        </div>
        <img src="/fan-chant/hands.png" alt="" className="pointer-events-none absolute bottom-0 left-0 z-10 h-auto w-full" />
      </div>

      <img
        src="/brand/fan-chant/retro-white.png"
        alt="Fan Chant"
        className="pointer-events-none absolute left-1/2 z-20 h-9 w-auto -translate-x-1/2"
        style={{ top: Math.max(12, frame.top + frame.height * 0.07 + 12) }}
      />

      {phase !== "take" ? (
        <div className="absolute right-3 z-30 flex flex-col items-center gap-4" style={{ bottom: railBottom }}>
          <button
            type="button"
            aria-label={soundOn ? "Mute" : "Unmute"}
            aria-pressed={soundOn}
            onClick={toggleSound}
            className="flex h-11 w-11 items-center justify-center"
            style={{ filter: "drop-shadow(0 1px 4px rgba(0,0,0,0.8))" }}
          >
            <SpeakerIcon muted={!soundOn} />
          </button>
          {selected && phase === "idle" ? (
            <button
              type="button"
              aria-label={selected.mine ? "Hearted" : "Heart"}
              aria-pressed={selected.mine}
              onClick={() => heart(selected)}
              className="flex min-h-11 min-w-11 flex-col items-center justify-center"
              style={{ filter: "drop-shadow(0 1px 4px rgba(0,0,0,0.8))" }}
            >
              <span key={heartPop} style={heartPop ? { animation: "fan-heart-pop 280ms ease" } : undefined}>
                <HeartIcon filled={selected.mine} />
              </span>
              <span className="mt-1 text-[13px] font-semibold leading-none tabular-nums">{formatChantCount(selected.hearts)}</span>
            </button>
          ) : null}
          {selected && phase === "idle" ? (
            <button
              type="button"
              aria-label="Forward this chant"
              onClick={() => void forward(selected)}
              className="flex min-h-11 min-w-11 flex-col items-center justify-center"
              style={{ filter: "drop-shadow(0 1px 4px rgba(0,0,0,0.8))" }}
            >
              <ForwardIcon />
              <span className="mt-1 text-[13px] font-semibold leading-none tabular-nums">{formatChantCount(selected.forwards)}</span>
            </button>
          ) : null}
        </div>
      ) : null}

      {showHint && phase === "idle" ? (
        <div className="pointer-events-none absolute inset-x-16 top-[34%] z-30 text-center">
          {chants.length > 1 ? (
            <div className="mb-2 flex justify-center" style={{ animation: "fan-swipe-hint 1.1s ease-in-out infinite" }}>
              <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
                <path d="M6 14l6-6 6 6" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          ) : null}
          <p className="text-sm font-semibold" style={{ textShadow: "0 1px 8px #000" }}>
            {chants.length > 1 ? "Swipe up for the next chant" : "Double-tap to heart"}
          </p>
          {chants.length > 1 ? (
            <p className="mt-1 text-sm font-semibold" style={{ textShadow: "0 1px 8px #000" }}>
              Double-tap to heart
            </p>
          ) : null}
          <p className="mt-1 text-sm font-semibold" style={{ textShadow: "0 1px 8px #000" }}>
            The arrow forwards this chant
          </p>
        </div>
      ) : null}

      <div className="absolute inset-x-0 z-30 flex justify-center px-6" style={{ bottom: aboveHands }}>
        {phase === "idle" ? (
          <button
            type="button"
            onClick={() => {
              if (!soundChosen.current) setSoundOn(true);
              unlockSound();
              setError(null);
              setBeat("countdown");
              setSecondsLeft(timing.countdownSeconds);
              setPhase("take");
            }}
            className={glassButton}
          >
            Record your chant
          </button>
        ) : null}
        {phase === "take" && beat === "recording" ? (
          <button
            type="button"
            aria-label="Stop recording"
            onClick={() => {
              stopTake.current = true;
              if (!soundChosen.current) setSoundOn(true);
              unlockSound();
            }}
            className={glassButton}
          >
            Stop
          </button>
        ) : null}
        {phase === "review" ? (
          <div className="flex w-full max-w-sm gap-2">
            <button type="button" onClick={rerecord} className={`${glassButton} flex-1`}>
              Re-record
            </button>
            <button type="button" disabled={saving} onClick={() => void keep()} className={`${glassButton} flex-1 disabled:opacity-50`}>
              {saving ? "Saving…" : "Keep"}
            </button>
          </div>
        ) : null}
      </div>
      {notice ? (
        <p className="absolute inset-x-4 bottom-24 z-30 text-center text-sm font-semibold text-white" style={{ textShadow: "0 1px 8px #000" }}>
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="absolute inset-x-4 bottom-20 z-30 text-center text-sm text-white" style={{ textShadow: "0 1px 8px #000" }}>
          {error}
        </p>
      ) : null}
        </div>
      </div>
    </main>
  );
}
