import type { DeletedRecord, ExerciseTarget, Workout } from "@/models/workout";

export interface SyncPayload {
  workouts: Workout[];
  deleted: DeletedRecord[];
  exerciseTargets?: ExerciseTarget[];
}

export interface MergeStats {
  pulledNew: number;
  pulledUpdated: number;
  keptLocal: number;
  deletedCount: number;
}

export interface MergeResult {
  workouts: Workout[];
  deleted: DeletedRecord[];
  exerciseTargets: ExerciseTarget[];
  stats: MergeStats;
}

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

function parseTimestamp(iso: string | undefined, fallbackDate?: string): number {
  if (iso) {
    const parsed = Date.parse(iso);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (fallbackDate) {
    const parsed = Date.parse(`${fallbackDate}T00:00:00.000Z`);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

export function workoutTimestamp(workout: Workout): number {
  return parseTimestamp(workout.updatedAt, workout.date);
}

/**
 * Deterministic LWW (last-write-wins) merge with deletion tombstones.
 * - Newer tombstone wins over older workout.
 * - Newer workout wins over older tombstone.
 * - Equal timestamps prefer local.
 * - Tombstones older than 90 days are pruned.
 */
export function mergeVaults(
  local: SyncPayload,
  remote: SyncPayload,
  nowMs: number = Date.now()
): MergeResult {
  const localWorkouts = new Map<string, Workout>();
  for (const w of local.workouts) {
    const existing = localWorkouts.get(w.id);
    if (!existing || workoutTimestamp(w) > workoutTimestamp(existing)) {
      localWorkouts.set(w.id, w);
    }
  }

  const remoteWorkouts = new Map<string, Workout>();
  for (const w of remote.workouts) {
    const existing = remoteWorkouts.get(w.id);
    if (!existing || workoutTimestamp(w) > workoutTimestamp(existing)) {
      remoteWorkouts.set(w.id, w);
    }
  }

  const tombstones = new Map<string, DeletedRecord>();
  const registerTombstone = (record: DeletedRecord) => {
    const existing = tombstones.get(record.id);
    if (!existing || parseTimestamp(record.deletedAt) > parseTimestamp(existing.deletedAt)) {
      tombstones.set(record.id, record);
    }
  };
  for (const d of local.deleted) registerTombstone(d);
  for (const d of remote.deleted) registerTombstone(d);

  const allIds = new Set<string>([
    ...localWorkouts.keys(),
    ...remoteWorkouts.keys(),
    ...tombstones.keys(),
  ]);

  const mergedWorkouts: Workout[] = [];
  const mergedDeleted: DeletedRecord[] = [];
  const stats: MergeStats = {
    pulledNew: 0,
    pulledUpdated: 0,
    keptLocal: 0,
    deletedCount: 0,
  };

  for (const id of allIds) {
    const lw = localWorkouts.get(id);
    const rw = remoteWorkouts.get(id);
    const tomb = tombstones.get(id);

    const lTs = lw ? workoutTimestamp(lw) : -1;
    const rTs = rw ? workoutTimestamp(rw) : -1;
    const tTs = tomb ? parseTimestamp(tomb.deletedAt) : -1;

    // Determine winning workout between local and remote (tie prefers local)
    const winner = lw && rw ? (rTs > lTs ? rw : lw) : lw ?? rw;
    const winnerTs = winner ? Math.max(lTs, rTs) : -1;
    const winnerIsRemote = winner !== undefined && winner === rw && (!lw || rTs > lTs);

    if (tomb && tTs >= winnerTs) {
      // Deletion wins (or there is no workout record)
      if (nowMs - tTs <= NINETY_DAYS_MS) {
        mergedDeleted.push(tomb);
      }
      if (lw || rw) {
        stats.deletedCount++;
      }
      continue;
    }

    if (winner) {
      mergedWorkouts.push(winner);
      if (winnerIsRemote) {
        if (lw) {
          stats.pulledUpdated++;
        } else {
          stats.pulledNew++;
        }
      } else if (lw) {
        stats.keptLocal++;
      }
    }
  }

  mergedWorkouts.sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    return workoutTimestamp(b) - workoutTimestamp(a);
  });

  mergedDeleted.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));

  const targetMap = new Map<string, ExerciseTarget>();
  const registerTarget = (target: ExerciseTarget, preferIncomingOnTie: boolean) => {
    const key = target.exerciseName.trim().toLowerCase();
    if (!key) return;
    const existing = targetMap.get(key);
    if (!existing) {
      targetMap.set(key, target);
      return;
    }
    const existingTs = parseTimestamp(existing.updatedAt);
    const incomingTs = parseTimestamp(target.updatedAt);
    if (incomingTs > existingTs || (preferIncomingOnTie && incomingTs === existingTs)) {
      targetMap.set(key, target);
    }
  };
  for (const t of local.exerciseTargets ?? []) registerTarget(t, true);
  for (const t of remote.exerciseTargets ?? []) registerTarget(t, false);

  const mergedTargets = Array.from(targetMap.values()).sort((a, b) =>
    a.exerciseName.localeCompare(b.exerciseName)
  );

  return {
    workouts: mergedWorkouts,
    deleted: mergedDeleted,
    exerciseTargets: mergedTargets,
    stats,
  };
}
