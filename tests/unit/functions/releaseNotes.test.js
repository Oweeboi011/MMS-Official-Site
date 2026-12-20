// @vitest-environment node
import { beforeEach, vi } from "vitest";
// Ported from mms-open-climbs (jest → vitest). Emails on here: tests exercise the send path.
process.env.EMAILS_ENABLED = "true";
// jest config had resetMocks: reset before every test, ahead of the file's own beforeEach.
beforeEach(() => { vi.resetAllMocks(); });
/**
 * Tests for the release-notes callables in functions/src/index.js:
 * sendReleaseNoteEmail, getReleaseNoteCommitOptions, generateReleaseNoteDraft.
 * These were previously untested (see docs/adr/0002-code-quality-gates.md
 * follow-up on functions coverage).
 *
 * Uses a small in-memory Firestore fake (path-routed maps) supporting the
 * collection().orderBy().limit().get() and collection().get() shapes these
 * handlers use, since index.test.js's flat mockDb only supports doc().get().
 */

const releaseNotesStore = {};
const usersStore = {};
const jobsStore = {};

function resetStores() {
  for (const k of Object.keys(releaseNotesStore)) delete releaseNotesStore[k];
  for (const k of Object.keys(usersStore)) delete usersStore[k];
  for (const k of Object.keys(jobsStore)) delete jobsStore[k];
}

function storeFor(col) {
  if (col === "releaseNotes") return releaseNotesStore;
  if (col === "users") return usersStore;
  if (col === "releaseNoteEmailJobs") return jobsStore;
  throw new Error(`Unmocked collection: ${col}`);
}

function docRef(path) {
  const [col, ...segments] = path.split("/");
  const id = segments.join("/");
  const store = storeFor(col);
  return {
    get: async () => ({
      exists: store[id] !== undefined,
      data: () => store[id],
    }),
    update: async (patch) => {
      store[id] = { ...(store[id] || {}), ...patch };
    },
    set: async (data) => {
      store[id] = data;
    },
  };
}

function collectionRef(name) {
  const store = storeFor(name);
  return {
    add: async (data) => {
      const id = `job-${Object.keys(store).length + 1}`;
      store[id] = data;
      return { id };
    },
    doc: () => {
      const id = `job-${Object.keys(store).length + 1}`;
      return { id, path: `${name}/${id}` };
    },
    get: async () => ({
      docs: Object.entries(store).map(([id, data]) => ({
        id,
        data: () => data,
      })),
    }),
    where: (field, op, value) => query(store, []).where(field, op, value),
    orderBy: () => query(store, []).orderBy(),
  };
}

// Equality filters + createdAt desc ordering, as the code queries.
function query(store, filters) {
  return {
    where: (field, op, value) => {
      if (op !== "==") throw new Error(`mock supports == only, got ${op}`);
      return query(store, [...filters, [field, value]]);
    },
    orderBy: () => ({
      limit: (n) => ({
        get: async () => {
          const docs = Object.entries(store)
            .filter(([, d]) => filters.every(([f, v]) => d[f] === v))
            .sort(([, a], [, b]) => (b.createdAt || 0) - (a.createdAt || 0))
            .slice(0, n)
            .map(([id, data]) => ({ id, data: () => data }));
          return { docs };
        },
      }),
    }),
  };
}

// Runs the callback straight through; writes land in the stores.
async function runTransaction(fn) {
  const tx = {
    get: (ref) => docRef(ref.path).get(),
    set: (ref, data) => {
      const [col, id] = ref.path.split("/");
      storeFor(col)[id] = data;
    },
    update: (ref, patch) => docRef(ref.path).update(patch),
  };
  return fn(tx);
}

const mockDb = {
  doc: vi.fn((path) => ({ ...docRef(path), path })),
  collection: vi.fn((name) => collectionRef(name)),
  runTransaction: vi.fn(runTransaction),
};

vi.mock("firebase-admin/app", () => ({ initializeApp: vi.fn() }));
vi.mock("firebase-admin/auth", () => ({ getAuth: () => ({}) }));
vi.mock("firebase-admin/firestore", () => ({
  getFirestore: () => mockDb,
  FieldValue: {
    serverTimestamp: vi.fn(() => "SERVER_TS"),
    increment: vi.fn((n) => ({ n })),
  },
}));

vi.mock("firebase-functions/v2/firestore", () => ({
  onDocumentCreated: (_opts, fn) => fn,
  onDocumentUpdated: (_opts, fn) => fn,
  onDocumentUpdatedWithAuthContext: (_opts, fn) => fn,
  onDocumentDeleted: (_opts, fn) => fn,
  onDocumentWritten: (_opts, fn) => fn,
}));
vi.mock("firebase-functions/v2/scheduler", () => ({
  onSchedule: (_opts, fn) => fn,
}));
vi.mock("firebase-functions/v2/https", () => ({
  onCall: (...args) => (args.length === 2 ? args[1] : args[0]),
  onRequest: (...args) => (args.length === 2 ? args[1] : args[0]),
  HttpsError: class HttpsError extends Error {
    constructor(code, msg) {
      super(msg);
      this.code = code;
    }
  },
}));
vi.mock("@google-cloud/bigquery", () => ({
  BigQuery: vi.fn().mockImplementation(() => ({ query: vi.fn() })),
}));

const index = await import("../../../src/backend/functions/src/index.js");
const { FieldValue } = await import("firebase-admin/firestore");

beforeEach(() => {
  resetStores();
  process.env.EMAILS_ENABLED = "true";
  mockDb.doc.mockImplementation((path) => ({ ...docRef(path), path }));
  mockDb.runTransaction.mockImplementation(runTransaction);
  mockDb.collection.mockImplementation((name) => collectionRef(name));
  FieldValue.serverTimestamp.mockImplementation(() => "SERVER_TS");
  process.env.BREVO_API_KEY = "k";
  process.env.BREVO_FROM_EMAIL = "noreply@mms.ph";
  process.env.GITHUB_TOKEN = "gh-token";
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({}),
    text: () => Promise.resolve(""),
  });
});

const releaseNoteEmailJobsModule = await import("../../../src/backend/functions/src/triggers/releaseNoteEmailJobs.js");

describe("sendReleaseNoteEmail callable", () => {
  const sender = () => {
    usersStore["admin-1"] = { role: "admin", canEmailMembers: true };
  };
  const call = (data, uid = "admin-1") => index.sendReleaseNoteEmail({ auth: uid ? { uid } : null, data });

  it("throws unauthenticated when caller has no auth", async () => {
    await expect(call({}, null)).rejects.toMatchObject({ code: "unauthenticated" });
  });

  it("throws permission-denied for a non-admin caller", async () => {
    usersStore["u1"] = { role: "member", canEmailMembers: true };
    await expect(call({ releaseNoteId: "rn1" }, "u1")).rejects.toMatchObject({ code: "permission-denied" });
  });

  it("throws permission-denied for an admin without canEmailMembers", async () => {
    usersStore["admin-1"] = { role: "admin" };
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B" };
    await expect(call({ releaseNoteId: "rn1" })).rejects.toMatchObject({ code: "permission-denied" });
  });

  it("does not queue a release email while sending is disabled", async () => {
    sender();
    process.env.EMAILS_ENABLED = "false";
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B" };
    await expect(call({ releaseNoteId: "rn1" })).rejects.toMatchObject({
      code: "failed-precondition", message: "Email sending is disabled.",
    });
    expect(jobsStore).toEqual({});
  });

  it("throws invalid-argument when releaseNoteId is missing", async () => {
    sender();
    await expect(call({})).rejects.toMatchObject({ code: "invalid-argument" });
  });

  it("throws not-found when the release note doesn't exist", async () => {
    sender();
    await expect(call({ releaseNoteId: "missing" })).rejects.toMatchObject({ code: "not-found" });
  });

  it("throws failed-precondition when the note isn't published", async () => {
    sender();
    releaseNotesStore["rn1"] = { status: "draft", title: "Draft note" };
    await expect(call({ releaseNoteId: "rn1" })).rejects.toMatchObject({ code: "failed-precondition" });
  });

  it("queues a job for every user with an email and marks the note", async () => {
    sender();
    releaseNotesStore["rn1"] = { status: "published", title: "New feature", body: "It works." };
    usersStore["m1"] = { email: "a@a.com" };
    usersStore["m2"] = {};

    const result = await call({ releaseNoteId: "rn1" });

    // admin-1 has no email, m2 has none: one recipient.
    expect(result).toEqual({ jobId: "job-1", total: 1 });
    expect(jobsStore["job-1"]).toMatchObject({ releaseNoteId: "rn1", status: "queued", total: 1, sent: 0, createdBy: "admin-1" });
    expect(releaseNotesStore["rn1"].emailJob).toMatchObject({ id: "job-1", status: "queued" });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("refuses while a send for the same note is still running", async () => {
    sender();
    releaseNotesStore["rn1"] = {
      status: "published",
      title: "T",
      body: "B",
      emailJob: { id: "j0", status: "sending" },
    };
    jobsStore["j0"] = { status: "sending", queuedAt: Date.now() - 20 * 60 * 1000, heartbeatAt: Date.now() };
    await expect(call({ releaseNoteId: "rn1" })).rejects.toMatchObject({ code: "failed-precondition" });
  });

  it("keeps the lock while an earlier job waits in the queue", async () => {
    sender();
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "j0", status: "queued" } };
    jobsStore["j0"] = { status: "queued", queuedAt: Date.now() - 20 * 60 * 1000 };
    await expect(call({ releaseNoteId: "rn1" })).rejects.toMatchObject({ code: "failed-precondition" });
  });

  it("holds an interrupted legacy job whose delivery outcome is unknown", async () => {
    sender();
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "j0", status: "failed" } };
    jobsStore["j0"] = { status: "failed", lastCursor: { at: 0, id: "m1" } };
    await expect(call({ releaseNoteId: "rn1" })).rejects.toMatchObject({
      code: "failed-precondition", message: expect.stringContaining("reconciliation"),
    });
  });

  it("holds a note whose previous job is missing", async () => {
    sender();
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "missing", status: "failed" } };
    await expect(call({ releaseNoteId: "rn1" })).rejects.toMatchObject({
      code: "failed-precondition", message: expect.stringContaining("reconciliation"),
    });
    await expect(index.previewReleaseNoteEmail({ auth: { uid: "admin-1" }, data: { releaseNoteId: "rn1" } }))
      .rejects.toMatchObject({ code: "failed-precondition" });
  });

  it("ignores a lock left by a job that died long ago", async () => {
    sender();
    releaseNotesStore["rn1"] = {
      status: "published",
      title: "T",
      body: "B",
      emailJob: { id: "j0", status: "sending" },
    };
    jobsStore["j0"] = { status: "sending", deliveryUncertain: false, queuedAt: Date.now() - 60 * 60 * 1000, heartbeatAt: Date.now() - 30 * 60 * 1000 };
    await expect(call({ releaseNoteId: "rn1" })).resolves.toMatchObject({ jobId: "job-2" });
  });

  it("resumes after the last member a stalled job reached", async () => {
    sender();
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "j0", status: "sending" } };
    jobsStore["j0"] = { status: "sending", deliveryUncertain: false, lastCursor: { at: 0, id: "m2" }, heartbeatAt: Date.now() - 30 * 60 * 1000 };
    jobsStore["j0"].sent = 4;
    const { jobId, total } = await call({ releaseNoteId: "rn1" });
    expect(jobsStore["j0"].status).toBe("failed");
    expect(jobsStore[jobId]).toMatchObject({ afterCursor: { at: 0, id: "m2" }, sentBefore: 4 });
    // Only the members after the cursor are left, and that is what's reported.
    expect(total).toBe(jobsStore[jobId].total);
  });

  it("keeps the resume point when a resume job itself fails early", async () => {
    sender();
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "j1", status: "failed" } };
    jobsStore["j1"] = { status: "failed", deliveryUncertain: false, afterCursor: { at: 0, id: "m2" } };
    const { jobId } = await call({ releaseNoteId: "rn1" });
    expect(jobsStore[jobId].afterCursor).toEqual({ at: 0, id: "m2" });
  });

  it("can send again after a failed job", async () => {
    sender();
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "j0", status: "failed" } };
    jobsStore["j0"] = { status: "failed", deliveryUncertain: false };
    await expect(call({ releaseNoteId: "rn1" })).resolves.toMatchObject({ jobId: "job-2" });
  });

  it("does not create a second mailing for an already delivered note", async () => {
    sender();
    usersStore["m1"] = { email: "a@a.com" };
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "j0", status: "done" } };
    jobsStore["j0"] = { status: "done", deliveryUncertain: false, sent: 1 };
    await expect(call({ releaseNoteId: "rn1" })).rejects.toMatchObject({
      code: "failed-precondition", message: expect.stringContaining("already emailed"),
    });
    expect(Object.keys(jobsStore)).toEqual(["j0"]);
  });
});

describe("previewReleaseNoteEmail callable", () => {
  it("returns the rendered email and the recipient count", async () => {
    usersStore["admin-1"] = { role: "admin", canEmailMembers: true, email: "me@a.com" };
    usersStore["m1"] = { email: "a@a.com" };
    releaseNotesStore["rn1"] = { status: "published", title: "Maps", body: "Now with maps." };

    const result = await index.previewReleaseNoteEmail({ auth: { uid: "admin-1" }, data: { releaseNoteId: "rn1" } });

    expect(result.subject).toBe("MMS Open Climbs Update: Maps");
    expect(result.html).toContain("Now with maps.");
    expect(result.recipients).toBe(2);
    expect(result.resuming).toBe(false);
  });

  it("counts only the members left when the send would resume a stopped one", async () => {
    const at = (ms) => ({ toMillis: () => ms });
    usersStore["admin-1"] = { role: "admin", canEmailMembers: true, email: "me@a.com", createdAt: at(50) };
    usersStore["m1"] = { email: "a@a.com", createdAt: at(100) };
    usersStore["m2"] = { email: "b@a.com", createdAt: at(200) };
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "j0", status: "sending" } };
    jobsStore["j0"] = { status: "sending", deliveryUncertain: false, sent: 2, lastCursor: { at: 100, id: "m1" }, heartbeatAt: 0 };

    const result = await index.previewReleaseNoteEmail({ auth: { uid: "admin-1" }, data: { releaseNoteId: "rn1" } });

    expect(result).toMatchObject({ recipients: 1, resuming: true, alreadySent: 2 });
  });
});

describe("release-note email job", () => {
  const { runReleaseNoteEmailJob } = releaseNoteEmailJobsModule;
  const noSleep = { sleep: async () => {} };

  it("holds a claimed job if recipient loading fails before delivery can be reconciled", async () => {
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "job-9", status: "queued" } };
    jobsStore["job-9"] = { releaseNoteId: "rn1", status: "queued" };
    mockDb.collection.mockImplementation((name) => {
      if (name === "users") throw new Error("Firestore unavailable");
      return collectionRef(name);
    });

    await expect(runReleaseNoteEmailJob("job-9", jobsStore["job-9"], noSleep)).rejects.toThrow("Firestore unavailable");
    expect(jobsStore["job-9"]).toMatchObject({ status: "sending", deliveryUncertain: true });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("never sends draft replacement content written after the published note was claimed", async () => {
    releaseNotesStore.rn1 = { status: "published", title: "Approved version", body: "For members", emailJob: { id: "job-9", status: "queued" } };
    jobsStore["job-9"] = { releaseNoteId: "rn1", status: "queued" };
    usersStore.m1 = { email: "member@example.com" };
    mockDb.runTransaction.mockImplementationOnce(async (fn) => {
      const result = await runTransaction(fn);
      releaseNotesStore.rn1 = { ...releaseNotesStore.rn1, status: "draft", title: "Private replacement" };
      return result;
    });
    await runReleaseNoteEmailJob("job-9", jobsStore["job-9"], noSleep);
    expect(global.fetch.mock.calls[0][1].body).toContain("Approved version");
    expect(global.fetch.mock.calls[0][1].body).not.toContain("Private replacement");
  });

  it("sends to everyone, records progress and stamps the note", async () => {
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "job-9", status: "queued" } };
    jobsStore["job-9"] = { releaseNoteId: "rn1", status: "queued" };
    usersStore["m1"] = { email: "a@a.com" };
    usersStore["m2"] = { email: "b@b.com" };

    await runReleaseNoteEmailJob("job-9", jobsStore["job-9"], noSleep);

    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(jobsStore["job-9"]).toMatchObject({ status: "done", sent: 2, failed: 0, total: 2 });
    expect(releaseNotesStore["rn1"]).toMatchObject({ emailSentCount: 2, emailJob: { id: "job-9", status: "done" } });
  });

  it("does not automatically retry uncertain sends and records the failed recipients", async () => {
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "job-9", status: "queued" } };
    jobsStore["job-9"] = { releaseNoteId: "rn1", status: "queued" };
    usersStore["ok"] = { email: "ok@a.com" };
    usersStore["flaky"] = { email: "flaky@a.com" };
    usersStore["dead"] = { email: "dead@a.com" };
    const calls = {};
    global.fetch = vi.fn(async (_url, init) => {
      const to = JSON.parse(init.body).to[0].email;
      calls[to] = (calls[to] || 0) + 1;
      const fail = to === "dead@a.com" || (to === "flaky@a.com" && calls[to] === 1);
      return { ok: !fail, status: fail ? 500 : 201, json: async () => ({}), text: async () => "err" };
    });

    await runReleaseNoteEmailJob("job-9", jobsStore["job-9"], noSleep);

    expect(calls).toEqual({ "ok@a.com": 1, "flaky@a.com": 1, "dead@a.com": 1 });
    expect(jobsStore["job-9"]).toMatchObject({ status: "partial", sent: 1, failed: 2 });
    expect(jobsStore["job-9/failedRecipients/flaky"]).toMatchObject({ message: "Brevo API error 500" });
    expect(jobsStore["job-9/failedRecipients/dead"]).toMatchObject({ message: "Brevo API error 500" });
    expect(releaseNotesStore["rn1"].emailSentCount).toBe(1);
    expect(releaseNotesStore["rn1"].emailSentAt).toBeUndefined();
    expect(releaseNotesStore["rn1"].emailJob.status).toBe("partial");
    usersStore["admin-1"] = { role: "admin", canEmailMembers: true };
    await expect(index.sendReleaseNoteEmail({ auth: { uid: "admin-1" }, data: { releaseNoteId: "rn1" } }))
      .rejects.toMatchObject({ code: "failed-precondition" });
    await expect(index.previewReleaseNoteEmail({ auth: { uid: "admin-1" }, data: { releaseNoteId: "rn1" } }))
      .rejects.toMatchObject({ code: "failed-precondition" });
  });

  it("releases the note's lock when the job crashes", async () => {
    const { onReleaseNoteEmailJobCreated } = releaseNoteEmailJobsModule;
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "job-9", status: "queued" } };
    jobsStore["job-9"] = { releaseNoteId: "rn1", status: "queued" };
    usersStore["m1"] = { email: "a@a.com" };
    mockDb.collection.mockImplementation((name) => {
      if (name === "users") throw new Error("Firestore unavailable");
      return collectionRef(name);
    });

    await onReleaseNoteEmailJobCreated({ params: { jobId: "job-9" }, data: { data: () => jobsStore["job-9"] } });

    expect(jobsStore["job-9"].status).toBe("failed");
    expect(releaseNotesStore["rn1"].emailJob).toEqual({ id: "job-9", status: "failed" });
  });

  it("fails and unlocks a queued job if email was disabled before processing", async () => {
    process.env.EMAILS_ENABLED = "false";
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "job-9", status: "queued" } };
    jobsStore["job-9"] = { releaseNoteId: "rn1", status: "queued" };
    await releaseNoteEmailJobsModule.onReleaseNoteEmailJobCreated({
      params: { jobId: "job-9" }, data: { data: () => jobsStore["job-9"] },
    });
    expect(jobsStore["job-9"]).toMatchObject({ status: "failed", deliveryUncertain: false, error: "Email sending is disabled." });
    expect(releaseNotesStore["rn1"].emailJob.status).toBe("failed");
    expect(releaseNotesStore["rn1"].emailSentAt).toBeUndefined();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("does not send a job that a newer one replaced", async () => {
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "job-new", status: "sending" } };
    jobsStore["job-old"] = { releaseNoteId: "rn1", status: "queued" };
    usersStore["m1"] = { email: "a@a.com" };
    await runReleaseNoteEmailJob("job-old", jobsStore["job-old"], noSleep);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(jobsStore["job-old"].status).toBe("superseded");
    expect(releaseNotesStore["rn1"].emailJob).toEqual({ id: "job-new", status: "sending" });
  });

  it.each(["sending", "done"])("ignores a redelivered event while the job is %s", async (live) => {
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "job-9", status: live } };
    jobsStore["job-9"] = { releaseNoteId: "rn1", status: live };
    usersStore["m1"] = { email: "a@a.com" };
    // The event carries the document as created, i.e. still "queued".
    await runReleaseNoteEmailJob("job-9", { releaseNoteId: "rn1", status: "queued" }, noSleep);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(jobsStore["job-9"].status).toBe(live);
    expect(releaseNotesStore["rn1"].emailJob.status).toBe(live);
  });

  it("keeps completed delivery state when an older event is redelivered after the note was deleted", async () => {
    jobsStore["job-9"] = { releaseNoteId: "deleted-note", status: "done", sent: 2, deliveryUncertain: false };
    await runReleaseNoteEmailJob("job-9", { releaseNoteId: "deleted-note", status: "queued" }, noSleep);
    expect(jobsStore["job-9"]).toMatchObject({ status: "done", sent: 2, deliveryUncertain: false });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("treats a job with only createdAt as recently queued", async () => {
    usersStore["admin-1"] = { role: "admin", canEmailMembers: true };
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "j0", status: "queued" } };
    jobsStore["j0"] = { status: "queued", createdAt: { toMillis: () => Date.now() - 60_000 } };
    await expect(
      index.sendReleaseNoteEmail({ auth: { uid: "admin-1" }, data: { releaseNoteId: "rn1" } }),
    ).rejects.toMatchObject({ code: "failed-precondition" });
  });

  it("skips members a previous stalled job already reached", async () => {
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "job-9", status: "queued" } };
    jobsStore["job-9"] = { releaseNoteId: "rn1", status: "queued", afterCursor: { at: 200, id: "m2" } };
    const at = (ms) => ({ toMillis: () => ms });
    usersStore["m1"] = { email: "m1@a.com", createdAt: at(100) };
    usersStore["m2"] = { email: "m2@a.com", createdAt: at(200) };
    usersStore["m3"] = { email: "m3@a.com", createdAt: at(300) };
    // Signed up during the stall; its uid sorts first but its signup is last.
    usersStore["a0"] = { email: "new@a.com", createdAt: at(999) };
    await runReleaseNoteEmailJob("job-9", jobsStore["job-9"], noSleep);
    const to = global.fetch.mock.calls.map(([, init]) => JSON.parse(init.body).to[0].email);
    expect(to).toEqual(["m3@a.com", "new@a.com"]);
    expect(releaseNotesStore["rn1"].emailSentCount).toBe(2);
    expect(jobsStore["job-9"]).toMatchObject({ status: "done", lastCursor: { at: 999, id: "a0" } });
  });

  it("counts members a stopped job already reached in the note's total", async () => {
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "job-9", status: "queued" } };
    jobsStore["job-9"] = { releaseNoteId: "rn1", status: "queued", afterCursor: { at: 0, id: "m1" }, sentBefore: 1900 };
    usersStore["m1"] = { email: "m1@a.com" };
    usersStore["m2"] = { email: "m2@a.com" };
    await runReleaseNoteEmailJob("job-9", jobsStore["job-9"], noSleep);
    expect(releaseNotesStore["rn1"].emailSentCount).toBe(1901);
  });

  it("does not send a note that was unpublished after queueing", async () => {
    releaseNotesStore["rn1"] = { status: "draft", title: "T", body: "B", emailJob: { id: "job-9", status: "queued" } };
    jobsStore["job-9"] = { releaseNoteId: "rn1", status: "queued" };
    usersStore["m1"] = { email: "a@a.com" };
    await runReleaseNoteEmailJob("job-9", jobsStore["job-9"], noSleep);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(jobsStore["job-9"].status).toBe("failed");
  });

  it("leaves a queued job retryable when credentials are missing before the first send", async () => {
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "job-9", status: "queued" } };
    jobsStore["job-9"] = { releaseNoteId: "rn1", status: "queued" };
    usersStore["m1"] = { email: "a@a.com" };
    delete process.env.BREVO_API_KEY;
    await runReleaseNoteEmailJob("job-9", jobsStore["job-9"], noSleep);
    expect(global.fetch).not.toHaveBeenCalled();
    expect(jobsStore["job-9"]).toMatchObject({ status: "failed", deliveryUncertain: false, error: "Email credentials are not configured." });
    expect(releaseNotesStore["rn1"].emailSentAt).toBeUndefined();
    expect(releaseNotesStore["rn1"].emailJob.status).toBe("failed");
  });

  it("cannot mark a job or note complete when the final delivery transaction fails", async () => {
    const { onReleaseNoteEmailJobCreated } = releaseNoteEmailJobsModule;
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "job-9", status: "queued" } };
    jobsStore["job-9"] = { releaseNoteId: "rn1", status: "queued" };
    usersStore["m1"] = { email: "a@a.com" };
    let transactions = 0;
    mockDb.runTransaction.mockImplementation((fn) => {
      transactions++;
      if (transactions === 2) return Promise.reject(new Error("deadline exceeded"));
      return runTransaction(fn);
    });
    await onReleaseNoteEmailJobCreated({ params: { jobId: "job-9" }, data: { data: () => ({ releaseNoteId: "rn1", status: "queued" }) } });
    expect(jobsStore["job-9"]).toMatchObject({ status: "failed", deliveryUncertain: true, sent: 1, total: 1 });
    expect(releaseNotesStore["rn1"].emailSentAt).toBeUndefined();
    expect(releaseNotesStore["rn1"].emailJob.status).toBe("failed");
    usersStore["admin-1"] = { role: "admin", canEmailMembers: true };
    await expect(index.sendReleaseNoteEmail({ auth: { uid: "admin-1" }, data: { releaseNoteId: "rn1" } }))
      .rejects.toMatchObject({ code: "failed-precondition" });
  });

  it("blocks resending when progress was lost after a provider accepted an email", async () => {
    releaseNotesStore["rn1"] = { status: "published", title: "T", body: "B", emailJob: { id: "job-9", status: "queued" } };
    jobsStore["job-9"] = { releaseNoteId: "rn1", status: "queued" };
    usersStore["m1"] = { email: "a@a.com" };
    await expect(runReleaseNoteEmailJob("job-9", jobsStore["job-9"], {
      ...noSleep, onProgress: async () => { throw new Error("progress unavailable"); },
    })).rejects.toThrow("progress unavailable");
    jobsStore["job-9"].heartbeatAt = Date.now() - 60 * 60 * 1000;
    usersStore["admin-1"] = { role: "admin", canEmailMembers: true };
    await expect(index.sendReleaseNoteEmail({ auth: { uid: "admin-1" }, data: { releaseNoteId: "rn1" } }))
      .rejects.toMatchObject({ code: "failed-precondition", message: expect.stringContaining("uncertain") });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it("fails the job when the note was deleted", async () => {
    jobsStore["job-9"] = { releaseNoteId: "gone", status: "queued" };
    await runReleaseNoteEmailJob("job-9", jobsStore["job-9"], noSleep);
    expect(jobsStore["job-9"]).toMatchObject({ status: "failed", deliveryUncertain: false });
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

// Answers GitHub calls by URL substring; unknown paths 404.
function github(routes) {
  return vi.fn(async (url) => {
    const hit = Object.entries(routes).find(([path]) => url.includes(path));
    if (!hit) return { ok: false, status: 404, text: () => Promise.resolve("Not Found") };
    return { ok: true, json: () => Promise.resolve(hit[1]) };
  });
}
const raw = (sha, message, date) => ({ sha, commit: { message, author: { name: "Dev", date } } });
const ME = "Oweeboi011/MMS-Official-Site";
const OLD = "Oweeboi011/mms-open-climbs";

describe("getReleaseNoteCommitOptions callable", () => {
  it("throws permission-denied for a non-admin caller", async () => {
    usersStore["u1"] = { role: "member" };
    await expect(
      index.getReleaseNoteCommitOptions({ auth: { uid: "u1" }, data: {} }),
    ).rejects.toMatchObject({ code: "permission-denied" });
  });

  it("returns the last published checkpoint of this repo and shaped commits", async () => {
    usersStore["admin-1"] = { role: "admin" };
    releaseNotesStore["rn3"] = { createdAt: 3, status: "draft", sourceCommit: "draft-sha", sourceRepo: ME };
    releaseNotesStore["rn2"] = { createdAt: 2, status: "published", sourceCommit: "old-app", sourceRepo: OLD };
    releaseNotesStore["rn1"] = { createdAt: 1, status: "published", sourceCommit: "abc1234", sourceRepo: ME };
    global.fetch = github({ "/commits?sha=main": [raw("deadbeefcafe", "feat: add thing\n\nbody", "2026-01-01")] });

    const result = await index.getReleaseNoteCommitOptions({ auth: { uid: "admin-1" }, data: {} });

    expect(result.since).toBe("abc1234");
    expect(result.commits).toEqual([
      { sha: "deadbeefcafe", shortSha: "deadbee", subject: "feat: add thing", date: "2026-01-01", author: "Dev" },
    ]);
  });

  it("wraps a GitHub API error as internal", async () => {
    usersStore["admin-1"] = { role: "admin" };
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 403, text: () => Promise.resolve("rate limited") });
    await expect(
      index.getReleaseNoteCommitOptions({ auth: { uid: "admin-1" }, data: {} }),
    ).rejects.toMatchObject({ code: "internal" });
  });

  it("fails precondition when GITHUB_TOKEN is not configured", async () => {
    delete process.env.GITHUB_TOKEN;
    usersStore["admin-1"] = { role: "admin" };
    await expect(
      index.getReleaseNoteCommitOptions({ auth: { uid: "admin-1" }, data: {} }),
    ).rejects.toMatchObject({ code: "failed-precondition" });
  });
});

describe("generateReleaseNoteDraft callable", () => {
  const draft = (until) => index.generateReleaseNoteDraft({ auth: { uid: "admin-1" }, data: { until } });
  const published = (sha) => ({ createdAt: 1, status: "published", sourceCommit: sha, sourceRepo: ME });
  beforeEach(() => { usersStore["admin-1"] = { role: "admin" }; });

  it.each([[undefined], ["../../users/x"], ["x?per_page=1"], ["feature/x"]])("rejects until %s as invalid", async (until) => {
    global.fetch = github({});
    await expect(draft(until)).rejects.toMatchObject({ code: "invalid-argument" });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("rejects an until GitHub doesn't know as invalid-argument", async () => {
    global.fetch = github({});
    await expect(draft("abcdef0")).rejects.toMatchObject({ code: "invalid-argument" });
  });

  it("returns an empty draft when the checkpoint is the selected commit", async () => {
    releaseNotesStore["rn1"] = published("5a5e5a5");
    global.fetch = github({ "...main?": { status: "ahead" }, "/commits/5a5e5a5": raw("5a5e5a5", "x", "2026-02-01") });

    const result = await draft("5a5e5a5");

    expect(result.commitCount).toBe(0);
    expect(result.body).toBe("");
    expect(result.sourceCommit).toBe("5a5e5a5");
  });

  it("first note: newest 50 commits, noise filtered, truncation flagged", async () => {
    const list = [raw("333cccc", "improve coverage reporting", "2026-02-03"), raw("222bbbb", "chore: bump deps", "2026-02-02"),
      raw("111aaaa", "fix(payments): correct rounding", "2026-02-01")];
    global.fetch = github({ "...main?": { status: "ahead" }, "/commits/333cccc": list[0], "/commits?sha=333cccc": list });

    const result = await draft("333cccc");

    expect(result.commitCount).toBe(3);
    expect(result.droppedCount).toBe(2);
    expect(result.body).toContain("Fixes");
    expect(result.body).toContain("Correct rounding");
    expect(result.title).toBe("What's New — February 3, 2026");
    expect(result.truncated).toBe(false);
  });

  it("ignores old-app and unpublished notes as checkpoints", async () => {
    releaseNotesStore["rn2"] = { createdAt: 2, status: "published", sourceCommit: "old-app", sourceRepo: OLD };
    releaseNotesStore["rn1"] = { createdAt: 1, status: "draft", sourceCommit: "draft-sha", sourceRepo: ME };
    global.fetch = github({ "...main?": { status: "ahead" }, "/commits/4e4e4e4": raw("4e4e4e4", "fix: z", "2026-04-01"), "/commits?sha=4e4e4e4": [raw("4e4e4e4", "fix: z", "2026-04-01")] });

    await draft("4e4e4e4");

    expect(global.fetch).not.toHaveBeenCalledWith(expect.stringMatching(/compare\/(old-app|draft-sha)/), expect.anything());
  });

  it("pages through compare and stores the resolved sha for a branch name", async () => {
    releaseNotesStore["rn1"] = published("0d0d0d0");
    const page1 = Array.from({ length: 100 }, (_, i) => raw(`p1-${i}`, "fix: a", "2026-03-01"));
    global.fetch = github({
      "/commits/main": raw("head-sha", "fix: b", "2026-03-10"),
      "&page=1": { status: "ahead", total_commits: 101, commits: page1 },
      "&page=2": { status: "ahead", total_commits: 101, commits: [raw("head-sha", "plain commit", "2026-03-10")] },
    });

    const result = await draft("main");

    expect(result.commitCount).toBe(101);
    expect(result.body).toContain("Improvements");
    expect(result.sourceCommit).toBe("head-sha");
    expect(result.title).toBe("What's New — March 10, 2026");
  });

  it("flags a first note cut at 50 commits", async () => {
    const list = Array.from({ length: 51 }, (_, i) => raw(`${String(i).padStart(7, "a")}`, "fix: a", "2026-02-01"));
    global.fetch = github({ "...main?": { status: "ahead" }, "/commits/aaaaaa0": list[0], "/commits?sha=aaaaaa0": list });

    const result = await draft("aaaaaa0");
    expect(result.truncated).toBe(true);
    expect(result.commitCount).toBe(50);
  });

  it("refuses more than 1,000 commits since the last note", async () => {
    releaseNotesStore["rn1"] = published("0d0d0d0");
    const page = Array.from({ length: 100 }, () => raw("c0ffee0", "fix: a", "2026-03-01"));
    global.fetch = github({ "/commits/main": raw("b1b1b1b", "fix", "2026-03-10"), "/compare/": { status: "ahead", total_commits: 5000, commits: page } });

    await expect(draft("main")).rejects.toMatchObject({ code: "failed-precondition" });
  });

  it("refuses a commit that is only on a feature branch", async () => {
    global.fetch = github({ "/commits/fea7fea": raw("fea7fea", "fix", "2026-03-01"), "...main?": { status: "diverged" } });
    await expect(draft("fea7fea")).rejects.toMatchObject({ code: "failed-precondition", message: expect.stringContaining("not on main") });
  });

  it("accepts an uppercase sha", async () => {
    global.fetch = github({ "...main?": { status: "ahead" }, "/commits/ABCDEF1": raw("abcdef1", "fix: a", "2026-03-01"), "/commits?sha=abcdef1": [] });
    await expect(draft("ABCDEF1")).resolves.toMatchObject({ sourceCommit: "abcdef1" });
  });

  it("falls back to an older published checkpoint when the newest isn't a sha", async () => {
    releaseNotesStore["rn2"] = { ...published("main"), createdAt: 2 };
    releaseNotesStore["rn1"] = published("0d0d0d0");
    global.fetch = github({ "/commits/main": raw("b1b1b1b", "fix", "2026-03-10"), "/compare/0d0d0d0...b1b1b1b": { status: "ahead", total_commits: 0, commits: [] } });

    await draft("main");

    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining("/compare/0d0d0d0...b1b1b1b"), expect.anything());
  });

  it("explains a checkpoint that is no longer on main", async () => {
    releaseNotesStore["rn1"] = published("0d0d0d0");
    global.fetch = github({ "/commits/main": raw("b1b1b1b", "fix", "2026-03-10"), "/compare/": { status: "diverged", total_commits: 2, commits: [] } });

    await expect(draft("main")).rejects.toMatchObject({ code: "failed-precondition", message: expect.stringContaining("no longer on main") });
  });

  it("ignores a stored checkpoint that is not a sha (old code saved branch names)", async () => {
    releaseNotesStore["rn1"] = published("main");
    global.fetch = github({ "/commits/main": raw("b1b1b1b", "fix: a", "2026-03-10"), "/commits?sha=b1b1b1b": [raw("b1b1b1b", "fix: a", "2026-03-10")] });

    await draft("main");

    expect(global.fetch).not.toHaveBeenCalledWith(expect.stringContaining("/compare/"), expect.anything());
  });

  it("refuses a commit that is not after the last published note", async () => {
    releaseNotesStore["rn1"] = published("0d0d0d0");
    global.fetch = github({
      "/commits/01de201": raw("01de201", "fix: z", "2025-12-01"),
      "...main?": { status: "ahead" },
      "/compare/0d0d0d0...01de201": { status: "behind", total_commits: 0, commits: [] },
    });

    await expect(draft("01de201")).rejects.toMatchObject({ code: "failed-precondition" });
  });
});
