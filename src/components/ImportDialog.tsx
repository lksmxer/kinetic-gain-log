import React, { useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Upload, CheckCircle2, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { importAnyWorkoutData } from "@/utils/fileUtils";
import type { KineticVault, Workout } from "@/models/workout";

interface ImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImportWorkout: (workout: Workout, mode: "open" | "save") => void;
  onImportVault?: (vault: KineticVault, mode: "merge" | "replace") => void;
}

const ImportDialog: React.FC<ImportDialogProps> = ({
  open,
  onOpenChange,
  onImportWorkout,
  onImportVault,
}) => {
  const { toast } = useToast();
  const [text, setText] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const preview = useMemo(() => {
    if (!text.trim()) return null;
    return importAnyWorkoutData(text);
  }, [text]);

  const resetAndClose = () => {
    setText("");
    onOpenChange(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const fileContent = String(event.target?.result ?? "");
      setText(fileContent);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const applyWorkout = (mode: "open" | "save") => {
    if (!preview || preview.kind !== "workout") return;
    onImportWorkout(preview.workout, mode);
    toast({
      title: mode === "save" ? "Workout saved to history" : "Workout opened in Log",
      description: `${preview.workout.name} has been imported.`,
    });
    resetAndClose();
  };

  const applyVault = (mode: "merge" | "replace") => {
    if (!preview || preview.kind !== "vault" || !onImportVault) return;
    onImportVault(preview.vault, mode);
    toast({
      title: mode === "merge" ? "Library merged" : "Library replaced",
      description: `Imported ${preview.vault.workouts.length} workout${
        preview.vault.workouts.length === 1 ? "" : "s"
      }.`,
    });
    resetAndClose();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-surface-low border border-hairline rounded-[28px] sm:rounded-[28px] max-w-[560px] text-ink p-6">
        <DialogHeader>
          <DialogTitle className="type-title text-ink">Import workout or backup</DialogTitle>
          <DialogDescription className="type-body-sm text-ink-muted">
            Paste JSON or upload a <span className="text-ink">.json</span> /{" "}
            <span className="text-ink">.txt</span> file. Supports single workouts and full KineticLog vaults.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste exported workout JSON here..."
            aria-label="Workout import JSON"
            className="w-full min-h-[180px] p-4 rounded-[16px] border border-hairline bg-track type-body-sm font-mono text-ink placeholder:text-ink-muted resize-y"
          />

          {preview?.kind === "workout" ? (
            <div className="rounded-[16px] border bg-primary-container border-primary px-4 py-3 flex items-start gap-2.5 text-on-primary-container">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
              <div className="type-body-sm min-w-0">
                <p className="font-medium truncate">Workout: {preview.workout.name}</p>
                <p className="opacity-80 tabular-nums">
                  {preview.workout.date} · {preview.workout.exercises.length} exercise
                  {preview.workout.exercises.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>
          ) : null}

          {preview?.kind === "vault" ? (
            <div className="rounded-[16px] border bg-primary-container border-primary px-4 py-3 flex items-start gap-2.5 text-on-primary-container">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
              <div className="type-body-sm min-w-0">
                <p className="font-medium">Full library backup (v{preview.vault.schemaVersion})</p>
                <p className="opacity-80 tabular-nums">
                  {preview.vault.workouts.length} workout
                  {preview.vault.workouts.length === 1 ? "" : "s"}
                  {preview.vault.exerciseTargets && preview.vault.exerciseTargets.length > 0
                    ? ` · ${preview.vault.exerciseTargets.length} target rule${
                        preview.vault.exerciseTargets.length === 1 ? "" : "s"
                      }`
                    : ""}
                </p>
              </div>
            </div>
          ) : null}

          {preview?.kind === "invalid" ? (
            <div className="rounded-[16px] border border-danger bg-track px-4 py-3 flex items-start gap-2.5">
              <AlertCircle size={16} className="text-danger shrink-0 mt-0.5" aria-hidden="true" />
              <p className="type-body-sm text-danger">{preview.reason}</p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept=".txt,.json,application/json,text/plain"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-[44px] px-4 rounded-full bg-secondary-container text-on-secondary-container type-button-link inline-flex items-center gap-2 hover:brightness-110 active:brightness-95 transition"
              >
                <Upload size={15} strokeWidth={1.7} aria-hidden="true" />
                Upload file
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {preview?.kind === "vault" && onImportVault ? (
                <>
                  <button
                    type="button"
                    onClick={() => applyVault("replace")}
                    className="h-[44px] px-4 rounded-full bg-secondary-container text-on-secondary-container type-button-link hover:brightness-110 active:brightness-95 transition"
                  >
                    Replace all
                  </button>
                  <button
                    type="button"
                    onClick={() => applyVault("merge")}
                    className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-button hover:brightness-110 active:brightness-95 transition"
                  >
                    Merge library
                  </button>
                </>
              ) : (
                <>
                  {preview?.kind === "workout" ? (
                    <button
                      type="button"
                      onClick={() => applyWorkout("save")}
                      className="h-[44px] px-4 rounded-full bg-secondary-container text-on-secondary-container type-button-link hover:brightness-110 active:brightness-95 transition"
                    >
                      Save to history
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={preview?.kind !== "workout"}
                    onClick={() => applyWorkout("open")}
                    className="h-[44px] px-5 rounded-full bg-primary text-on-primary type-button hover:brightness-110 active:brightness-95 transition disabled:opacity-40"
                  >
                    Open in log
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ImportDialog;
