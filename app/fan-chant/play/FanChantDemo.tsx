"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_FAN_CHANT_CONSENT, DEFAULT_FAN_CHANT_PERMISSION, DEFAULT_FAN_CHANT_SHARE, DEFAULT_FAN_CHANT_TIMING, FAN_CHANT_TEAM_ID, GARDEN_CONSENT, MARKETING_CONSENT, chantMime, fanChantCaptureRates, fanChantShareFrom, formatChantCount, MAX_VIDEO_BYTES, type FanChantTiming, type PublicChant, type PublicGarden } from "@/lib/fan-chant/logic";
import { clearChantDraft, readChantDraft, saveChantDraft } from "./draft";
import { sendChant } from "./send-chant";

function playerKey(teamId: string): string {
  return `fan-chant-player:${teamId}`;
}

function usableEmail(value: string): boolean {
  const email = value.trim();
  const at = email.indexOf("@");
  return at > 0 && email.slice(at + 1).includes(".");
}

/** The first sentence is the headline. A blank line can set the break. */
function promptParts(text: string): { headline: string; support: string } {
  const trimmed = text.trim();
  const lines = trimmed.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  if (lines.length > 1) return { headline: lines[0], support: lines.slice(1).join(" ") };
  const split = trimmed.match(/^(.+?[.!?])\s+([\s\S]+)$/);
  if (split) return { headline: split[1], support: split[2] };
  return { headline: trimmed, support: "" };
}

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

function chantLink(id: string, team: string): string {
  const path = team && team !== FAN_CHANT_TEAM_ID ? `/fan-chant/play/${team}` : "/fan-chant/play";
  const url = new URL(path, window.location.origin);
  const campaign = new URLSearchParams(window.location.search).get("c");
  if (campaign) url.searchParams.set("c", campaign);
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

type Phase = "idle" | "take" | "review" | "done";

function readDuration(file: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      const duration = video.duration;
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(duration) ? duration : null);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    video.src = url;
  });
}

const EMPTY_GARDEN: PublicGarden = {
  teamId: FAN_CHANT_TEAM_ID,
  name: "Fan Chant",
  prompt: "",
  permissionText: DEFAULT_FAN_CHANT_PERMISSION,
  consentText: DEFAULT_FAN_CHANT_CONSENT,
  recordLabel: "Record your chant",
  confirmationTitle: "You're in!",
  confirmationBody: "Your chant is being reviewed. We'll let you know when it's live.",
  stadiumImage: "/fan-chant/stands.jpg",
  jumbotronImage: "/fan-chant/jumbotron.jpg",
  crowdImage: "/fan-chant/hands.png",
  logoImage: "/brand/fan-chant/retro-white.png",
  primaryColor: "",
  secondaryColor: "",
  sponsorName: "",
  campaignId: "",
  campaignName: "",
  closed: false,
};

export default function FanChantDemo({
  teamId = FAN_CHANT_TEAM_ID,
  watchId = "",
  initialGarden,
  initialTiming,
  initialShare,
}: {
  teamId?: string;
  watchId?: string;
  initialGarden?: PublicGarden;
  initialTiming?: FanChantTiming;
  initialShare?: string;
}) {
  const [chants, setChants] = useState<PublicChant[]>([]);
  const [garden, setGarden] = useState<PublicGarden>(initialGarden ?? { ...EMPTY_GARDEN, teamId });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [timing, setTiming] = useState<FanChantTiming>(initialTiming ?? DEFAULT_FAN_CHANT_TIMING);
  const [shareText, setShareText] = useState(initialShare ?? DEFAULT_FAN_CHANT_SHARE);
  const [seen, setSeen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [beat, setBeat] = useState<"countdown" | "recording">("countdown");
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_FAN_CHANT_TIMING.countdownSeconds);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<Blob | null>(null);
  const [saving, setSaving] = useState(false);
  const [savePct, setSavePct] = useState<number | null>(null);
  const [fanName, setFanName] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [permit, setPermit] = useState(false);
  const [joined, setJoined] = useState(false);
  const [marketing, setMarketing] = useState(false);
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
  const held = useRef<{ file: Blob; url: string; submissionId: string } | null>(null);
  const submissionId = useRef("");
  const fileInput = useRef<HTMLInputElement | null>(null);
  const settled = useRef(false);
  const phone = useRef("");
  const timingRef = useRef(timing);
  const wheelAt = useRef(0);
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const lastTap = useRef(0);
  const heartsAhead = useRef<Record<string, boolean>>({});
  const heartToken = useRef<Record<string, number>>({});
  const forwardsAhead = useRef<Record<string, number>>({});
  const linkRead = useRef(false);
  const linkedId = useRef<string | null>(null);
  const selectedRef = useRef<string | null>(null);
  const soundChosen = useRef(false);
  timingRef.current = timing;

  const load = useCallback(async () => {
    if (!phone.current) phone.current = deviceId();
    const campaign = new URLSearchParams(window.location.search).get("c") ?? "";
    const focus = selectedRef.current || linkedId.current || new URLSearchParams(window.location.search).get("v") || "";
    const res = await fetch(
      watchId
        ? `/api/fan-chant/watch/${encodeURIComponent(watchId)}?team=${encodeURIComponent(teamId)}`
        : `/api/fan-chant/chants?team=${encodeURIComponent(teamId)}&c=${encodeURIComponent(campaign)}&v=${encodeURIComponent(focus)}`,
      { cache: "no-store" }
    );
    if (!res.ok) {
      if (watchId) {
        setChants([]);
        setError("This chant is not on the garden yet.");
      }
      return;
    }
    const raw = (await res.json()) as {
      chant?: PublicChant;
      chants?: PublicChant[];
      timing?: FanChantTiming;
      shareText?: unknown;
      garden?: PublicGarden;
    };
    const body = { ...raw, chants: raw.chants ?? (raw.chant ? [raw.chant] : []) };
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
    if (body.shareText !== undefined) setShareText(fanChantShareFrom(body.shareText));
    if (body.garden) setGarden(body.garden);
    setSelectedId((current) => {
      if (current && body.chants.some((chant) => chant.id === current)) return current;
      const linked = linkedId.current;
      if (linked && body.chants.some((chant) => chant.id === linked)) return linked;
      return body.chants[0]?.id ?? null;
    });
  }, [teamId, watchId]);

  useEffect(() => {
    if (!selectedId || phase !== "idle") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("v") === selectedId) return;
    url.searchParams.set("v", selectedId);
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }, [selectedId, phase]);

  useEffect(() => {
    const sources = [garden.jumbotronImage, garden.crowdImage, garden.logoImage, garden.stadiumImage].filter(Boolean);
    let left = sources.length;
    if (!left) {
      setSeen(true);
      return;
    }
    let cancelled = false;
    const done = () => {
      left -= 1;
      if (!cancelled && left <= 0) setSeen(true);
    };
    for (const src of sources) {
      const image = new Image();
      image.onload = done;
      image.onerror = done;
      image.src = src;
    }
    const timer = window.setTimeout(() => setSeen(true), 4000);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [garden.jumbotronImage, garden.crowdImage, garden.logoImage, garden.stadiumImage]);

  useEffect(() => {
    phone.current = deviceId();
    void load();
    const timer = window.setInterval(() => {
      if (document.hidden || phaseRef.current !== "idle") return;
      void load();
    }, 4000);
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
      if (previewUrl && held.current?.url !== previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    let cancelled = false;
    void readChantDraft().then((draft) => {
      if (cancelled || !draft) return;
      submissionId.current = draft.submissionId;
      setFanName(draft.fanName);
      setEmail(draft.email);
      setTitle(draft.title);
      setMarketing(draft.marketing);
      setAgreed(draft.agreed);
      setPreviewFile(draft.blob);
      setPreviewUrl(URL.createObjectURL(draft.blob));
      setPhase("review");
      setError("Your chant is still here.");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (phase !== "review" && !saving) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase, saving]);

  useEffect(() => {
    if (phase !== "review" || !previewFile) return;
    const snapshot = {
      blob: previewFile,
      fanName,
      email,
      title,
      marketing,
      agreed,
      submissionId: submissionId.current,
      savedAt: Date.now(),
    };
    const write = () => {
      if (settled.current) return;
      void saveChantDraft(snapshot);
    };
    write();
    const onHide = () => {
      if (document.visibilityState === "hidden") write();
    };
    window.addEventListener("pagehide", write);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", write);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [phase, previewFile, fanName, email, title, marketing, agreed]);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(playerKey(teamId));
      if (!raw) return;
      const saved = JSON.parse(raw) as { name?: string; email?: string };
      if (!saved.name?.trim() || !usableEmail(saved.email ?? "")) return;
      setFanName(saved.name);
      setEmail(saved.email ?? "");
      setAgreed(true);
      setPermit(true);
      setJoined(true);
    } catch {
      /* ask again on this visit */
    }
  }, [teamId]);

  useEffect(() => {
    if (phase !== "idle") return;
    const video = activeVideo.current;
    if (!video) return;
    void video.play().catch(() => undefined);
  }, [phase, selectedId, chants.length]);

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
  selectedRef.current = selectedId;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  function step(delta: number) {
    if (phase !== "idle" || chants.length < 2) return;
    const next = (selectedIndex + delta + chants.length) % chants.length;
    selectedRef.current = chants[next].id;
    setSelectedId(chants[next].id);
    if (next < 2 || next > chants.length - 3) void load();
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

  function keepPrevious(message: string) {
    const prior = held.current;
    if (!prior) {
      if (message !== "Your last chant is still here.") setError(message);
      setPhase("idle");
      return;
    }
    held.current = null;
    submissionId.current = prior.submissionId;
    setPreviewFile(prior.file);
    setPreviewUrl(prior.url);
    setError(message);
    setPhase("review");
  }

  function acceptTake(blob: Blob) {
    settled.current = false;
    if (held.current) {
      URL.revokeObjectURL(held.current.url);
      held.current = null;
    }
    submissionId.current = crypto.randomUUID();
    setPreviewFile(blob);
    setPreviewUrl((current) => {
      if (current && current !== held.current?.url) URL.revokeObjectURL(current);
      return URL.createObjectURL(blob);
    });
    setError(null);
    setPhase("review");
  }

  async function runTake(cancelled: () => boolean) {
    stopTake.current = false;
    setError(null);
    setBeat("countdown");
    const countdown = timingRef.current.countdownSeconds;
    const recordSeconds = timingRef.current.recordSeconds;
    setSecondsLeft(countdown);
    if (typeof MediaRecorder === "undefined") {
      keepPrevious("This browser cannot record a video. Upload a video you already have.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await openChantCamera();
    } catch {
      if (!cancelled()) keepPrevious("The camera needs a yes, or upload a video you already have.");
      return;
    }
    const mic = stream.getAudioTracks()[0];
    if (!mic || mic.readyState === "ended") {
      stream.getTracks().forEach((track) => track.stop());
      if (!cancelled()) keepPrevious("The microphone needs a yes so the chant has sound.");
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
      if (stopTake.current && !cancelled()) keepPrevious("Your last chant is still here.");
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
          keepPrevious("Your last chant is still here.");
        }
        return;
      }
      setSecondsLeft(left);
      const ok = await wait(1000, halt);
      if (!ok) {
        if (stopTake.current && !cancelled()) {
          stream.getTracks().forEach((track) => track.stop());
          if (streamRef.current === stream) streamRef.current = null;
          keepPrevious("Your last chant is still here.");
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
      if (!cancelled()) keepPrevious("This browser cannot record a video. Upload a video you already have.");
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
      if (!cancelled()) keepPrevious("This browser cannot record a video. Upload a video you already have.");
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
      keepPrevious(held.current ? "That take came out empty. Your last one is still here." : "That take came out empty. Try again.");
      return;
    }
    acceptTake(blob);
  }

  async function keep() {
    if (!previewFile || saving) return;
    if (!fanName.trim()) {
      setError("Add your name so the garden can show it.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Add an email so we can tell you when it is live.");
      return;
    }
    if (!agreed) {
      setError("Agree before this chant can be sent.");
      return;
    }
    if (previewFile.size > MAX_VIDEO_BYTES) {
      setError("That video is too big. Pick one under 100MB.");
      return;
    }
    if (!submissionId.current) submissionId.current = crypto.randomUUID();
    setSaving(true);
    setSavePct(0);
    setError(null);
    try {
      const ext = previewFile.type.includes("mp4") ? "mp4" : previewFile.type.includes("quicktime") ? "mov" : "webm";
      await sendChant({
        file: previewFile,
        fileName: `chant.${ext}`,
        deviceId: phone.current || deviceId(),
        fanName,
        email,
        title,
        marketing,
        submissionId: submissionId.current,
        teamId,
        campaignId: garden.campaignId,
        onProgress: (fraction) => setSavePct(Math.round(fraction * 100)),
      });
      setPreviewFile(null);
      setPreviewUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return null;
      });
      submissionId.current = "";
      settled.current = true;
      void clearChantDraft();
      setPhase("done");
      window.setTimeout(() => setPhase((current) => (current === "done" ? "idle" : current)), 4200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your chant is still here. Try again when you have a signal.");
    } finally {
      setSaving(false);
      setSavePct(null);
    }
  }

  function rerecord() {
    if (previewFile && previewUrl) {
      if (held.current && held.current.url !== previewUrl) URL.revokeObjectURL(held.current.url);
      held.current = { file: previewFile, url: previewUrl, submissionId: submissionId.current };
    }
    setPreviewFile(null);
    setPreviewUrl(null);
    setError(null);
    setBeat("countdown");
    setSecondsLeft(timing.countdownSeconds);
    setPhase("take");
  }

  async function pickUpload(file: File) {
    const mime = chantMime(file.type, file.name);
    if (!mime) {
      setError("Use a video from your camera roll.");
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setError("That video is too big. Pick one under 100MB.");
      return;
    }
    const duration = await readDuration(file);
    const limit = timingRef.current.recordSeconds;
    if (duration != null && duration > limit + 0.75) {
      setError(`That video is longer than ${limit} seconds. Pick a shorter one.`);
      return;
    }
    acceptTake(file);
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
    const url = chantLink(chant.id, garden.teamId || teamId);
    const payload: ShareData = { title: "Fan Chant", text: shareText, url };
    let sent = false;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share(payload);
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
              autoPlay={offset === 0}
              preload={offset === 1 ? "auto" : offset === 0 ? "auto" : "metadata"}
              loop
              muted={offset !== 0 || !soundOn}
              playsInline
              className="absolute inset-x-0 h-full w-full object-cover"
              style={{ top: `${offset * 100}%` }}
              onTimeUpdate={
                offset === 0
                  ? (event) => {
                      if (phase !== "idle" || !joined || chants.length < 2 || dragging) return;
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

  const cardPrompt = promptParts(garden.permissionText);
  const chantReady = Boolean(fanName.trim() && usableEmail(email) && permit);
  const teamButton = garden.primaryColor
    ? { borderColor: garden.primaryColor, backgroundColor: garden.primaryColor, color: "#ffffff" }
    : undefined;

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
      {seen ? null : <div className="absolute inset-0 z-50 bg-black" />}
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
      {desktop ? <img src={garden.stadiumImage} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null}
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
        <img src={garden.jumbotronImage} alt="" className="absolute inset-0 h-full w-full" />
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
          {!joined ? (
            <img src={garden.stadiumImage} alt="" className="pointer-events-none absolute inset-0 z-[1] h-full w-full object-cover opacity-40" />
          ) : null}
          {phase === "take" && beat === "recording" ? (
            <div className="pointer-events-none absolute left-[8%] right-[8%] top-[14%] z-20 h-1 overflow-hidden rounded-full bg-black/40">
              <div
                className="h-full bg-white"
                style={{ width: `${Math.min(100, Math.max(0, ((timing.recordSeconds - secondsLeft) / Math.max(1, timing.recordSeconds)) * 100))}%` }}
              />
            </div>
          ) : null}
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
        <img src={garden.crowdImage || "/fan-chant/hands.png"} alt="" className="pointer-events-none absolute bottom-0 left-0 z-10 h-auto w-full" />
      </div>

      <img
        src={garden.logoImage || "/brand/fan-chant/retro-white.png"}
        alt={garden.name || "Fan Chant"}
        className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 object-contain ${
          garden.logoImage.endsWith("/retro-white.png") ? "w-auto" : "h-12 w-12"
        }`}
        style={{
          height: garden.logoImage.endsWith("/retro-white.png")
            ? Math.min(36, Math.max(22, frame.height * 0.07 - 10))
            : undefined,
          top: garden.logoImage.endsWith("/retro-white.png")
            ? frame.top + Math.max(4, (frame.height * 0.07 - Math.min(36, Math.max(22, frame.height * 0.07 - 10))) / 2)
            : frame.top + Math.max(8, (frame.height * (132 / 1280) - 48) / 2),
        }}
      />

      {!joined ? (
        <form
          className="absolute left-1/2 top-1/2 z-30 w-[min(78%,17.5rem)] -translate-x-1/2 -translate-y-1/2"
          onPointerDown={(event) => event.stopPropagation()}
          onSubmit={(event) => {
            event.preventDefault();
            if (!fanName.trim() || !usableEmail(email) || !permit) return;
            setAgreed(true);
            setJoined(true);
            try {
              window.sessionStorage.setItem(playerKey(teamId), JSON.stringify({ name: fanName.trim(), email: email.trim() }));
            } catch {
              /* the visit can continue without remembering */
            }
          }}
        >
          <div
            className={`w-full rounded-2xl border p-4 text-left shadow-[0_12px_40px_rgba(0,0,0,0.35)] ${
              garden.primaryColor ? "border-white/25" : "border-[#e4c8ff]/70"
            }`}
            style={{ background: garden.secondaryColor || (garden.primaryColor ? garden.primaryColor : "rgba(91, 33, 182, 0.92)") }}
          >
            {garden.primaryColor ? (
              <img src="/brand/fan-chant/retro-white.png" alt="Fan Chant" className="mx-auto mb-3 h-9 w-auto" />
            ) : null}
            <div className="text-center">
              <p className="text-base font-semibold leading-snug text-white">{cardPrompt.headline}</p>
              {cardPrompt.support ? (
                <p className="mt-2 text-sm font-normal leading-snug text-white/75">{cardPrompt.support}</p>
              ) : null}
            </div>
            <input
              value={fanName}
              onChange={(event) => setFanName(event.target.value)}
              placeholder="Your name"
              autoComplete="name"
              maxLength={40}
              className={`mt-3 w-full rounded-full border px-4 py-2 text-sm text-white placeholder:text-white/70 ${
                garden.primaryColor ? "border-white/30 bg-white/10" : "border-[#e4c8ff]/45 bg-[#2e1065]/70"
              }`}
            />
            <input
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Email"
              autoComplete="email"
              inputMode="email"
              maxLength={120}
              className={`mt-2 w-full rounded-full border px-4 py-2 text-sm text-white placeholder:text-white/70 ${
                garden.primaryColor ? "border-white/30 bg-white/10" : "border-[#e4c8ff]/45 bg-[#2e1065]/70"
              }`}
            />
            <label className="mt-3 flex items-start gap-2.5 border-t border-white/15 pt-3 text-left">
              <input
                type="checkbox"
                checked={permit}
                onChange={(event) => setPermit(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0"
                style={{ accentColor: garden.primaryColor || "#c45bff" }}
              />
              <span className="text-xs leading-snug text-white/80">{garden.consentText}</span>
            </label>
            <button
              type="submit"
              disabled={!chantReady}
              className="mt-3 w-full rounded-2xl bg-white/10 px-4 py-3 text-sm font-semibold text-white/40 disabled:cursor-not-allowed enabled:text-white"
              style={chantReady ? { background: garden.primaryColor || "#c45bff" } : undefined}
            >
              {"Let's Chant!"}
            </button>
          </div>
        </form>
      ) : null}

      {joined && phase !== "take" ? (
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

      {joined && showHint && phase === "idle" ? (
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

      {joined && phase === "idle" && selected && (selected.fanName || selected.label) ? (
        <p
          className="absolute left-4 z-30 max-w-[58%] truncate text-sm font-semibold"
          style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 30%)", textShadow: "0 1px 8px #000" }}
        >
          {[selected.fanName, selected.label].filter(Boolean).join(" · ")}
        </p>
      ) : null}

      <input
        ref={fileInput}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,video/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void pickUpload(file);
        }}
      />

      {phase === "review" ? (
        <form
          className="absolute left-4 right-20 z-30 flex max-h-[42%] flex-col gap-2 overflow-y-auto"
          style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 28%)" }}
          onSubmit={(event) => {
            event.preventDefault();
            void keep();
          }}
        >
          {agreed ? null : (
            <>
              <input
                value={fanName}
                onChange={(event) => setFanName(event.target.value)}
                placeholder="Your name"
                autoComplete="name"
                maxLength={40}
                className="rounded-full border border-white/35 bg-black/50 px-4 py-2 text-sm text-white placeholder:text-white/70"
              />
              <input
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Email, just for us"
                autoComplete="email"
                inputMode="email"
                maxLength={120}
                className="rounded-full border border-white/35 bg-black/50 px-4 py-2 text-sm text-white placeholder:text-white/70"
              />
              <label className="flex items-start gap-2 text-left text-xs font-semibold text-white" style={{ textShadow: "0 1px 6px #000" }}>
                <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} className="mt-0.5" />
                <span>{GARDEN_CONSENT}</span>
              </label>
            </>
          )}
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Chant title, if you want one"
            maxLength={48}
            className="rounded-full border border-white/35 bg-black/50 px-4 py-2 text-sm text-white placeholder:text-white/70"
          />
          <label className="flex items-start gap-2 text-left text-xs text-white/90" style={{ textShadow: "0 1px 6px #000" }}>
            <input type="checkbox" checked={marketing} onChange={(event) => setMarketing(event.target.checked)} className="mt-0.5" />
            <span>{MARKETING_CONSENT}</span>
          </label>
        </form>
      ) : null}

      <div className="absolute inset-x-0 z-30 flex justify-center px-6" style={{ bottom: aboveHands }}>
        {joined && phase === "idle" ? (
          <div className="flex flex-col items-center gap-3">
            {garden.prompt ? (
              <p className="max-w-xs text-center text-sm font-semibold text-white" style={{ textShadow: "0 1px 8px #000" }}>
                {garden.prompt}
              </p>
            ) : null}
            {watchId ? null : garden.closed ? (
              <p className="max-w-xs text-center text-sm font-semibold text-white" style={{ textShadow: "0 1px 8px #000" }}>
                This challenge has closed. The garden is still playing.
              </p>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="text-sm font-semibold text-white underline decoration-white/50"
                  style={{ textShadow: "0 1px 8px #000" }}
                >
                  Upload a video
                </button>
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
                  style={teamButton}
                >
                  {garden.recordLabel}
                </button>
              </>
            )}
            {garden.sponsorName ? (
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/80" style={{ textShadow: "0 1px 8px #000" }}>
                {garden.sponsorName}
              </p>
            ) : null}
          </div>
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
            style={teamButton}
          >
            Stop
          </button>
        ) : null}
        {phase === "review" ? (
          <div className="flex w-full max-w-sm gap-2">
            <button type="button" onClick={rerecord} className={`${glassButton} flex-1`} style={teamButton}>
              Re-record
            </button>
            <button type="button" disabled={saving} onClick={() => void keep()} className={`${glassButton} flex-1 disabled:opacity-50`} style={teamButton}>
              {saving ? (savePct == null ? "Saving…" : `Saving ${savePct}%`) : "Keep"}
            </button>
          </div>
        ) : null}
      </div>
      {phase === "done" ? (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 px-8 text-center">
          <div>
            <p className="text-4xl font-semibold" style={{ textShadow: "0 2px 16px #000" }}>
              {garden.confirmationTitle}
            </p>
            <p className="mt-3 text-sm font-semibold" style={{ textShadow: "0 1px 8px #000" }}>
              {garden.confirmationBody}
            </p>
            <button type="button" onClick={() => setPhase("idle")} className={`${glassButton} mt-6`} style={teamButton}>
              Back to the chants
            </button>
          </div>
        </div>
      ) : null}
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
