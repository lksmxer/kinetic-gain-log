import { describe, expect, test } from "bun:test";
import { mergeVaults } from "./syncMerge";
import type { Workout } from "@/models/workout";

const makeWorkout = (id: string, name: string, date: string, updatedAt?: string): Workout => ({
  id,
  name,
  date,
  updatedAt,
  exercises: [],
});

describe("mergeVaults", () => {
  test("merges disjoint local and remote workouts", () => {
    const res = mergeVaults(
      { workouts: [makeWorkout("w1", "Push", "2026-12-10", "2026-12-10T10:00:00.000Z")], deleted: [] },
      { workouts: [makeWorkout("w2", "Pull", "2026-12-11", "2026-12-11T10:00:00.000Z")], deleted: [] },
      Date.parse("2026-12-19T12:00:00.000Z")
    );

    expect(res.workouts.map((w) => w.id)).toEqual(["w2", "w1"]);
    expect(res.stats.pulledNew).toBe(1);
    expect(res.stats.keptLocal).toBe(1);
    expect(res.stats.pulledUpdated).toBe(0);
  });

  test("resolves conflicts using latest updatedAt (newer remote wins)", () => {
    const res = mergeVaults(
      { workouts: [makeWorkout("w1", "Old Local", "2026-12-10", "2026-12-10T09:00:00.000Z")], deleted: [] },
      { workouts: [makeWorkout("w1", "New Remote", "2026-12-10", "2026-12-10T12:00:00.000Z")], deleted: [] },
      Date.parse("2026-12-19T12:00:00.000Z")
    );

    expect(res.workouts).toHaveLength(1);
    expect(res.workouts[0].name).toBe("New Remote");
    expect(res.stats.pulledUpdated).toBe(1);
  });

  test("prefers local on equal timestamps", () => {
    const ts = "2026-12-10T12:00:00.000Z";
    const res = mergeVaults(
      { workouts: [makeWorkout("w1", "Local Copy", "2026-12-10", ts)], deleted: [] },
      { workouts: [makeWorkout("w1", "Remote Copy", "2026-12-10", ts)], deleted: [] },
      Date.parse("2026-12-19T12:00:00.000Z")
    );

    expect(res.workouts[0].name).toBe("Local Copy");
    expect(res.stats.keptLocal).toBe(1);
  });

  test("newer tombstone deletes older workout", () => {
    const res = mergeVaults(
      { workouts: [makeWorkout("w1", "Push", "2026-12-10", "2026-12-10T09:00:00.000Z")], deleted: [] },
      {
        workouts: [],
        deleted: [{ id: "w1", deletedAt: "2026-12-11T09:00:00.000Z" }],
      },
      Date.parse("2026-12-19T12:00:00.000Z")
    );

    expect(res.workouts).toHaveLength(0);
    expect(res.deleted).toHaveLength(1);
    expect(res.stats.deletedCount).toBe(1);
  });

  test("newer workout resurrects over older tombstone", () => {
    const res = mergeVaults(
      {
        workouts: [makeWorkout("w1", "Restored", "2026-12-12", "2026-12-12T10:00:00.000Z")],
        deleted: [],
      },
      {
        workouts: [],
        deleted: [{ id: "w1", deletedAt: "2026-12-11T09:00:00.000Z" }],
      },
      Date.parse("2026-12-19T12:00:00.000Z")
    );

    expect(res.workouts).toHaveLength(1);
    expect(res.workouts[0].name).toBe("Restored");
    expect(res.deleted).toHaveLength(0);
  });

  test("prunes tombstones older than 90 days", () => {
    const nowMs = Date.parse("2026-12-19T12:00:00.000Z");
    const res = mergeVaults(
      {
        workouts: [],
        deleted: [
          { id: "old", deletedAt: "2026-08-01T00:00:00.000Z" },
          { id: "recent", deletedAt: "2026-12-01T00:00:00.000Z" },
        ],
      },
      { workouts: [], deleted: [] },
      nowMs
    );

    expect(res.deleted.map((d) => d.id)).toEqual(["recent"]);
  });

  test("merges exerciseTargets using latest updatedAt (tie prefers local)", () => {
    const res = mergeVaults(
      {
        workouts: [],
        deleted: [],
        exerciseTargets: [
          {
            exerciseName: "Bench Press",
            increment: 2.5,
            repRangeMin: 5,
            repRangeMax: 8,
            targetRir: 2,
            manualTargetWeight: 90,
            updatedAt: "2026-12-18T10:00:00.000Z",
          },
          {
            exerciseName: "Back Squat",
            increment: 5,
            repRangeMin: 5,
            repRangeMax: 8,
            targetRir: 2,
            updatedAt: "2026-12-19T10:00:00.000Z",
          },
        ],
      },
      {
        workouts: [],
        deleted: [],
        exerciseTargets: [
          {
            exerciseName: "bench press",
            increment: 2.5,
            repRangeMin: 6,
            repRangeMax: 10,
            targetRir: 1,
            manualTargetWeight: 92.5,
            updatedAt: "2026-12-19T12:00:00.000Z",
          },
          {
            exerciseName: "Back Squat",
            increment: 2.5,
            repRangeMin: 4,
            repRangeMax: 6,
            targetRir: 2,
            updatedAt: "2026-12-19T10:00:00.000Z",
          },
        ],
      },
      Date.parse("2026-12-20T00:00:00.000Z")
    );

    expect(res.exerciseTargets).toHaveLength(2);
    const bench = res.exerciseTargets.find((t) => t.exerciseName.toLowerCase() === "bench press");
    const squat = res.exerciseTargets.find((t) => t.exerciseName.toLowerCase() === "back squat");
    expect(bench?.manualTargetWeight).toBe(92.5);
    expect(bench?.repRangeMax).toBe(10);
    expect(squat?.increment).toBe(5);
  });
});
