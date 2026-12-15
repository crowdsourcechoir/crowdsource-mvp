import { chantMime } from "@/lib/fan-chant/logic";

type SendInput = {
  file: Blob;
  fileName: string;
  deviceId: string;
  fanName: string;
  email: string;
  title: string;
  marketing: boolean;
  submissionId: string;
  teamId: string;
  campaignId: string;
  onProgress: (fraction: number) => void;
};

function putBlob(url: string, blob: Blob, contentType: string, onProgress: (fraction: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.setRequestHeader("x-upsert", "true");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error("The video did not arrive. Your chant is still here. Try again."));
    };
    xhr.onerror = () => reject(new Error("Your chant is still here. Try again when you have a signal."));
    xhr.send(blob);
  });
}

function postForm(body: FormData, onProgress: (fraction: number) => void): Promise<{ received?: boolean; error?: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/fan-chant/chants");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      const payload = JSON.parse(xhr.responseText || "{}") as { received?: boolean; error?: string };
      if (xhr.status >= 200 && xhr.status < 300) resolve(payload);
      else reject(new Error(payload.error || "Could not keep that video."));
    };
    xhr.onerror = () => reject(new Error("Your chant is still here. Try again when you have a signal."));
    xhr.send(body);
  });
}

/** Send a take once. The same submission id on a retry does not create a second chant. */
export async function sendChant(input: SendInput): Promise<void> {
  const mimeType = chantMime(input.file.type, input.fileName) || "video/webm";
  const fields = {
    deviceId: input.deviceId,
    label: input.title,
    fanName: input.fanName,
    email: input.email,
    mimeType,
    name: input.fileName,
    consent: true,
    marketingConsent: input.marketing,
    submissionId: input.submissionId,
    teamId: input.teamId,
    campaignId: input.campaignId,
    size: input.file.size,
  };
  const preparedRes = await fetch("/api/fan-chant/chants/prepare", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
  const prepared = (await preparedRes.json().catch(() => ({}))) as {
    chantId?: string;
    upload?: { signedUrl?: string } | null;
    error?: string;
  };
  if (!preparedRes.ok || !prepared.chantId) {
    throw new Error(prepared.error || "Could not keep that video.");
  }
  if (prepared.upload?.signedUrl) {
    await putBlob(prepared.upload.signedUrl, input.file, mimeType, input.onProgress);
    const done = await fetch("/api/fan-chant/chants/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: prepared.chantId }),
    });
    const body = (await done.json().catch(() => ({}))) as { error?: string };
    if (!done.ok) throw new Error(body.error || "The video did not arrive. Your chant is still here. Try again.");
    return;
  }
  const form = new FormData();
  form.set("video", input.file, input.fileName);
  form.set("deviceId", input.deviceId);
  form.set("label", input.title);
  form.set("fanName", input.fanName);
  form.set("email", input.email);
  form.set("consent", "yes");
  form.set("marketing", input.marketing ? "yes" : "");
  form.set("submissionId", input.submissionId);
  form.set("team", input.teamId);
  form.set("campaign", input.campaignId);
  form.set("mimeType", mimeType);
  const posted = await postForm(form, input.onProgress);
  if (!posted.received) throw new Error(posted.error || "Could not keep that video.");
}
