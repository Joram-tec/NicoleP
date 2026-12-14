const COARSE_FIELDS = ["timeOfDay", "weekday", "phase", "mood", "daysTogether", "special"];

function coarsePayload(context) {
  return Object.fromEntries(COARSE_FIELDS.map((field) => [field, context?.[field] ?? ""]));
}

function noteFromResponse(value) {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return "";
  for (const key of ["note", "text", "content"]) {
    if (typeof value[key] === "string" && value[key].trim()) return value[key].trim();
  }
  return "";
}

function cleanNote(value) {
  return String(value ?? "")
    .replace(/\{[^{}]*\}/g, "")
    .replace(/\s+([,.;!?])/g, "$1")
    .replace(/([.!?]){2,}/g, "$1")
    .trim()
    .replace(/^([a-z])/, (_match, letter) => letter.toUpperCase());
}

export async function getAiNote({
  endpoint,
  enabled,
  context,
  fallback,
  fetchImpl = globalThis.fetch,
  timeoutMs = 6000,
}) {
  if (!endpoint || !enabled || typeof fetchImpl !== "function" || typeof AbortController !== "function") return fallback;
  let controller;
  let timeout;
  try {
    controller = new AbortController();
    timeout = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(coarsePayload(context)),
      signal: controller.signal,
    });
    if (!response.ok) return fallback;
    const text = await response.text();
    if (!text.trim()) return fallback;
    let result = text;
    if (/json/i.test(response.headers.get("content-type") ?? "") || /^[\s]*[{[]/.test(text)) {
      try {
        result = noteFromResponse(JSON.parse(text));
      } catch {
        return fallback;
      }
    }
    const note = cleanNote(noteFromResponse(result));
    return note || fallback;
  } catch {
    return fallback;
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
}
