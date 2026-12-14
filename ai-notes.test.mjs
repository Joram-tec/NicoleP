import test from "node:test";
import assert from "node:assert/strict";
import { getAiNote } from "./ai-notes.js";

const fallback = "A gentle note from Joram.";
const context = {
  timeOfDay: "morning",
  weekday: "Friday",
  phase: "luteal",
  mood: "calm",
  daysTogether: 1095,
  special: "anniversary-soon",
  name: "Nicole",
  symptoms: ["cramps"],
  periodDate: "2026-12-17",
  note: "private",
};

test("disabled or unconfigured AI returns generated fallback without a request", async () => {
  let called = false;
  const fetchImpl = async () => { called = true; throw new Error("unexpected request"); };
  assert.equal(await getAiNote({ endpoint: "", enabled: true, context, fallback, fetchImpl }), fallback);
  assert.equal(await getAiNote({ endpoint: "https://example.test", enabled: false, context, fallback, fetchImpl }), fallback);
  assert.equal(called, false);
});

test("AI request sends only the six coarse context fields", async () => {
  let request;
  const fetchImpl = async (_url, options) => {
    request = options;
    return new Response(JSON.stringify({ note: "A new note for you." }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  const note = await getAiNote({ endpoint: "https://example.test/notes", enabled: true, context, fallback, fetchImpl });
  assert.equal(note, "A new note for you.");
  assert.deepEqual(Object.keys(JSON.parse(request.body)), ["timeOfDay", "weekday", "phase", "mood", "daysTogether", "special"]);
});

test("network, server, malformed, and empty responses fall back quietly", async () => {
  const reject = async () => { throw new Error("offline"); };
  const serverError = async () => new Response("no", { status: 503 });
  const empty = async () => new Response("  ", { status: 200 });
  const malformed = async () => new Response("{bad json", { status: 200, headers: { "Content-Type": "application/json" } });
  for (const fetchImpl of [reject, serverError, empty, malformed]) {
    assert.equal(await getAiNote({ endpoint: "https://example.test", enabled: true, context, fallback, fetchImpl }), fallback);
  }
});

test("AI timeout aborts and returns the generated note", async () => {
  const fetchImpl = (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
  });
  assert.equal(await getAiNote({ endpoint: "https://example.test", enabled: true, context, fallback, fetchImpl, timeoutMs: 5 }), fallback);
});
