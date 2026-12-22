import { afterEach, describe, expect, test } from "bun:test";
import {
  clearDriveCache,
  DriveApiError,
  DRIVE_VAULT_FILE_NAME,
  ensureAppFolder,
  fetchDriveUserProfile,
  pushVaultToDrive,
  syncVaultWithDrive,
  upsertDriveJsonFile,
} from "./googleDrive";
import type { KineticVault } from "@/models/workout";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("googleDrive REST client", () => {
  afterEach(() => {
    clearDriveCache();
  });

  test("fetchDriveUserProfile returns displayName and email", async () => {
    const mockFetch = async () =>
      jsonResponse({
        user: {
          displayName: "Alex Athlete",
          emailAddress: "alex@example.com",
          photoLink: "https://example.com/a.png",
        },
      });

    const profile = await fetchDriveUserProfile("tok-1", mockFetch);
    expect(profile).toEqual({
      displayName: "Alex Athlete",
      emailAddress: "alex@example.com",
      photoLink: "https://example.com/a.png",
    });
  });

  test("ensureAppFolder reuses existing folder", async () => {
    const calls: string[] = [];
    const mockFetch = async (input: RequestInfo | URL) => {
      calls.push(String(input));
      return jsonResponse({ files: [{ id: "folder-123", name: "KineticLog" }] });
    };

    const id1 = await ensureAppFolder("tok-existing", "KineticLog", mockFetch);
    const id2 = await ensureAppFolder("tok-existing", "KineticLog", mockFetch);
    expect(id1).toBe("folder-123");
    expect(id2).toBe("folder-123");
    // Second call uses in-memory cache
    expect(calls).toHaveLength(1);
  });

  test("ensureAppFolder creates folder when missing", async () => {
    const calls: { url: string; method?: string }[] = [];
    const mockFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), method: init?.method });
      if (init?.method === "POST") {
        return jsonResponse({ id: "folder-new" });
      }
      return jsonResponse({ files: [] });
    };

    const id = await ensureAppFolder("tok-create", "KineticLog", mockFetch);
    expect(id).toBe("folder-new");
    expect(calls[1].method).toBe("POST");
  });

  test("upsertDriveJsonFile uses POST multipart for new file and PATCH for existing", async () => {
    const methods: string[] = [];
    const mockCreateFetch = async (_input: RequestInfo | URL, init?: RequestInit) => {
      methods.push(init?.method ?? "GET");
      if (init?.method === "POST") {
        return jsonResponse({ id: "file-new", modifiedTime: "2026-12-19T12:00:00Z" });
      }
      return jsonResponse({ files: [] });
    };

    const created = await upsertDriveJsonFile(
      "tok-u1",
      { fileName: "Push.json", content: "{}", folderId: "folder-1" },
      mockCreateFetch
    );
    expect(created.id).toBe("file-new");
    expect(methods).toEqual(["GET", "POST"]);

    const patchMethods: string[] = [];
    const mockPatchFetch = async (_input: RequestInfo | URL, init?: RequestInit) => {
      patchMethods.push(init?.method ?? "GET");
      return jsonResponse({ id: "file-new", modifiedTime: "2026-12-19T12:05:00Z" });
    };

    const updated = await upsertDriveJsonFile(
      "tok-u1",
      { fileName: "Push.json", content: '{"a":1}', existingFileId: "file-new" },
      mockPatchFetch
    );
    expect(updated.id).toBe("file-new");
    expect(patchMethods).toEqual(["PATCH"]);
  });

  test("syncVaultWithDrive merges remote and local vault and patches file", async () => {
    const remoteVault: KineticVault = {
      schemaVersion: 1,
      exportedAt: "2026-12-18T10:00:00.000Z",
      workouts: [
        {
          id: "w-remote",
          name: "Pull Remote",
          date: "2026-12-18",
          updatedAt: "2026-12-18T10:00:00.000Z",
          exercises: [],
        },
      ],
      deleted: [],
    };

    let patchedBody = "";
    const mockFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("mimeType%3D%27application%2Fvnd.google-apps.folder%27")) {
        return jsonResponse({ files: [{ id: "folder-sync", name: "KineticLog" }] });
      }
      if (url.includes("alt=media")) {
        return new Response(JSON.stringify(remoteVault), { status: 200 });
      }
      if (init?.method === "PATCH") {
        patchedBody = String(init.body ?? "");
        return jsonResponse({ id: "vault-file-1", modifiedTime: "2026-12-19T12:00:00Z" });
      }
      return jsonResponse({
        files: [{ id: "vault-file-1", name: DRIVE_VAULT_FILE_NAME }],
      });
    };

    const result = await syncVaultWithDrive(
      "tok-sync",
      {
        workouts: [
          {
            id: "w-local",
            name: "Push Local",
            date: "2026-12-19",
            updatedAt: "2026-12-19T09:00:00.000Z",
            exercises: [],
          },
        ],
        deleted: [],
      },
      mockFetch
    );

    expect(result.fileId).toBe("vault-file-1");
    expect(result.merged.workouts.map((w) => w.id)).toEqual(["w-local", "w-remote"]);
    expect(result.stats.pulledNew).toBe(1);
    expect(JSON.parse(patchedBody).workouts).toHaveLength(2);
  });

  test("throws DriveApiError with isAuthError=true on HTTP 401", async () => {
    const mockFetch = async () =>
      jsonResponse({ error: { message: "Invalid Credentials" } }, 401);

    let caught: unknown;
    try {
      await fetchDriveUserProfile("expired-tok", mockFetch);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DriveApiError);
    expect((caught as DriveApiError).isAuthError).toBe(true);
    expect((caught as DriveApiError).status).toBe(401);
  });

  test("syncVaultWithDrive merges and persists exerciseTargets", async () => {
    const remoteVault: KineticVault = {
      schemaVersion: 1,
      exportedAt: "2026-12-18T10:00:00.000Z",
      workouts: [],
      deleted: [],
      exerciseTargets: [
        {
          exerciseName: "Barbell Row",
          increment: 2.5,
          repRangeMin: 6,
          repRangeMax: 10,
          targetRir: 2,
          manualTargetWeight: 85,
          updatedAt: "2026-12-19T11:00:00.000Z",
        },
      ],
    };

    let patchedBody = "";
    const mockFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("mimeType%3D%27application%2Fvnd.google-apps.folder%27")) {
        return jsonResponse({ files: [{ id: "folder-targets", name: "KineticLog" }] });
      }
      if (url.includes("alt=media")) {
        return new Response(JSON.stringify(remoteVault), { status: 200 });
      }
      if (init?.method === "PATCH") {
        patchedBody = String(init.body ?? "");
        return jsonResponse({ id: "vault-file-targets", modifiedTime: "2026-12-20T10:00:00Z" });
      }
      return jsonResponse({
        files: [{ id: "vault-file-targets", name: DRIVE_VAULT_FILE_NAME }],
      });
    };

    const result = await syncVaultWithDrive(
      "tok-targets",
      {
        workouts: [],
        deleted: [],
        exerciseTargets: [
          {
            exerciseName: "Overhead Press",
            increment: 2.5,
            repRangeMin: 5,
            repRangeMax: 8,
            targetRir: 2,
            manualTargetWeight: 55,
            updatedAt: "2026-12-19T12:00:00.000Z",
          },
        ],
      },
      mockFetch
    );

    expect(result.merged.exerciseTargets).toHaveLength(2);
    const parsedPatched = JSON.parse(patchedBody) as KineticVault;
    expect(parsedPatched.exerciseTargets).toHaveLength(2);
    expect(parsedPatched.exerciseTargets?.map((t) => t.exerciseName)).toEqual([
      "Barbell Row",
      "Overhead Press",
    ]);
  });

  test("findVaultFile queries Drive directly by exact vault name", async () => {
    let requestedUrl = "";
    const mockFetch = async (input: RequestInfo | URL) => {
      requestedUrl = String(input);
      return jsonResponse({
        files: [{ id: "vault-exact", name: DRIVE_VAULT_FILE_NAME }],
      });
    };

    const { findVaultFile } = await import("./googleDrive");
    const found = await findVaultFile("tok-exact", "folder-1", mockFetch);
    expect(found?.id).toBe("vault-exact");
    expect(decodeURIComponent(requestedUrl.replace(/\+/g, " "))).toContain(
      `name='${DRIVE_VAULT_FILE_NAME}'`
    );
    expect(requestedUrl).toContain("pageSize=1");
  });

  test("syncVaultWithDrive throws instead of overwriting corrupted remote vault", async () => {
    let wroteRemote = false;
    const mockFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("mimeType%3D%27application%2Fvnd.google-apps.folder%27")) {
        return jsonResponse({ files: [{ id: "folder-corrupt", name: "KineticLog" }] });
      }
      if (url.includes("alt=media")) {
        return new Response("{not valid json", { status: 200 });
      }
      if (init?.method === "PATCH" || init?.method === "POST") {
        wroteRemote = true;
        return jsonResponse({ id: "should-not-write" });
      }
      return jsonResponse({
        files: [{ id: "vault-corrupt", name: DRIVE_VAULT_FILE_NAME }],
      });
    };

    await expect(
      syncVaultWithDrive("tok-corrupt", { workouts: [], deleted: [], exerciseTargets: [] }, mockFetch)
    ).rejects.toThrow(/could not be parsed/i);
    expect(wroteRemote).toBe(false);
  });

  test("syncVaultWithDrive merges settings by settingsUpdatedAt timestamp", async () => {
    const remoteVault: KineticVault = {
      schemaVersion: 1,
      exportedAt: "2026-12-20T10:00:00.000Z",
      workouts: [],
      deleted: [],
      settings: {
        unit: "lb",
        settingsUpdatedAt: "2026-12-20T12:00:00.000Z",
      },
    };
    const mockFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("mimeType%3D%27application%2Fvnd.google-apps.folder%27")) {
        return jsonResponse({ files: [{ id: "folder-settings", name: "KineticLog" }] });
      }
      if (url.includes("alt=media")) {
        return new Response(JSON.stringify(remoteVault), { status: 200 });
      }
      if (init?.method === "PATCH") {
        return jsonResponse({ id: "vault-settings", modifiedTime: "2026-12-20T12:01:00Z" });
      }
      return jsonResponse({
        files: [{ id: "vault-settings", name: DRIVE_VAULT_FILE_NAME }],
      });
    };

    const olderLocal = await syncVaultWithDrive(
      "tok-settings",
      { workouts: [], deleted: [], exerciseTargets: [] },
      mockFetch,
      { unit: "kg", settingsUpdatedAt: "2026-12-20T11:00:00.000Z" }
    );
    expect(olderLocal.merged.settings?.unit).toBe("lb");

    const newerLocal = await syncVaultWithDrive(
      "tok-settings",
      { workouts: [], deleted: [], exerciseTargets: [] },
      mockFetch,
      { unit: "kg", settingsUpdatedAt: "2026-12-20T13:00:00.000Z" }
    );
    expect(newerLocal.merged.settings?.unit).toBe("kg");
  });

  test("pushVaultToDrive preserves settings in uploaded vault", async () => {
    let patchedBody = "";
    const mockFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("mimeType%3D%27application%2Fvnd.google-apps.folder%27")) {
        return jsonResponse({ files: [{ id: "folder-push", name: "KineticLog" }] });
      }
      if (init?.method === "PATCH") {
        patchedBody = String(init.body ?? "");
        return jsonResponse({ id: "vault-push", modifiedTime: "2026-12-22T12:00:00Z" });
      }
      return jsonResponse({
        files: [{ id: "vault-push", name: DRIVE_VAULT_FILE_NAME }],
      });
    };

    await pushVaultToDrive(
      "tok-push",
      { workouts: [], deleted: [], exerciseTargets: [] },
      mockFetch,
      { unit: "lb", settingsUpdatedAt: "2026-12-22T11:59:00.000Z" }
    );
    const saved = JSON.parse(patchedBody) as KineticVault;
    expect(saved.settings?.unit).toBe("lb");
    expect(saved.settings?.settingsUpdatedAt).toBe("2026-12-22T11:59:00.000Z");
  });
});
