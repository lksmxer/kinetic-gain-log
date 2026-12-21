import React, { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Cloud, FileJson, Loader2, RefreshCw, Search } from "lucide-react";
import type { DriveFileSummary } from "@/lib/googleDrive";
import { useDriveSync } from "@/hooks/use-drive-sync";
import { useWorkoutStore } from "@/lib/store";
import { importAnyWorkoutData } from "@/utils/fileUtils";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface DriveBrowserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLoaded?: () => void;
}

export const DriveBrowserDialog: React.FC<DriveBrowserDialogProps> = ({
  open,
  onOpenChange,
  onLoaded,
}) => {
  const { listFiles, loadFile } = useDriveSync();
  const { importSingleWorkout, applyVaultImport } = useWorkoutStore();
  const { toast } = useToast();

  const [files, setFiles] = useState<DriveFileSummary[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingFileId, setLoadingFileId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchFiles = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listFiles();
      setFiles(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not list Google Drive files.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchFiles();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const filtered = files.filter((file) =>
    file.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  const handleLoad = async (file: DriveFileSummary, mode: "open" | "save" = "open") => {
    setLoadingFileId(`${file.id}:${mode}`);
    try {
      const content = await loadFile(file.id);
      const parsed = importAnyWorkoutData(content);
      if (parsed.kind === "workout") {
        importSingleWorkout(parsed.workout, mode);
        toast({
          title: mode === "save" ? "Saved workout from Drive" : "Loaded workout from Drive",
          description:
            mode === "save"
              ? `${parsed.workout.name} added to history and target calculations.`
              : `${parsed.workout.name} is open in your Log.`,
        });
        onOpenChange(false);
        if (mode === "open") onLoaded?.();
      } else if (parsed.kind === "vault") {
        applyVaultImport(parsed.vault, "merge");
        const targetCount = parsed.vault.exerciseTargets?.length ?? 0;
        toast({
          title: "Merged vault from Drive",
          description: `Merged ${parsed.vault.workouts.length} workout${
            parsed.vault.workouts.length === 1 ? "" : "s"
          } and ${targetCount} target rule${targetCount === 1 ? "" : "s"}.`,
        });
        onOpenChange(false);
        onLoaded?.();
      } else {
        toast({
          title: "Unsupported Drive file",
          description: parsed.reason,
          variant: "destructive",
        });
      }
    } catch (err) {
      toast({
        title: "Failed to load file",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoadingFileId(null);
    }
  };

  const formatSize = (bytes?: string) => {
    if (!bytes) return "";
    const n = Number(bytes);
    if (!Number.isFinite(n)) return "";
    if (n < 1024) return `${n} B`;
    return `${(n / 1024).toFixed(1)} KB`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-surface-low border-0 rounded-[28px] max-w-[560px] text-ink p-6">
        <DialogHeader>
          <DialogTitle className="type-title text-ink flex items-center gap-2">
            <Cloud size={18} strokeWidth={1.7} className="text-accent-text" aria-hidden="true" />
            Google Drive files
          </DialogTitle>
          <DialogDescription className="type-body-sm text-ink-muted">
            JSON files saved inside your <span className="text-ink">KineticLog</span> Drive folder. Full vault files include workouts and next-workout target rules.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 mt-2">
          <div className="relative flex-1 min-w-0">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Drive files..."
              aria-label="Search Drive files"
              className="w-full h-[44px] pl-10 pr-4 rounded-[14px] border border-key-border bg-track type-body-sm text-ink placeholder:text-ink-muted focus:border-primary"
            />
          </div>
          <button
            type="button"
            onClick={fetchFiles}
            disabled={loading}
            aria-label="Refresh Drive files"
            className="h-[44px] w-[44px] rounded-full bg-secondary-container text-on-secondary-container inline-flex items-center justify-center hover:brightness-110 active:brightness-95 transition disabled:opacity-50 shrink-0"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 max-h-[320px] overflow-y-auto rounded-[20px] divide-y divide-hairline bg-track">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-ink-muted type-body-sm">
              <Loader2 size={20} className="animate-spin text-accent-text" aria-hidden="true" />
              <span>Loading files from Drive...</span>
            </div>
          ) : error ? (
            <div className="p-6 text-center space-y-3">
              <p role="alert" className="type-body-sm text-danger">{error}</p>
              <button
                type="button"
                onClick={fetchFiles}
                className="h-[44px] px-5 rounded-full bg-secondary-container text-on-secondary-container type-tab inline-flex items-center gap-1.5 hover:brightness-110 active:brightness-95 transition"
              >
                <RefreshCw size={14} aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center type-body-sm text-ink-muted">
              No saved JSON files found in your KineticLog folder yet.
            </div>
          ) : (
            filtered.map((file) => {
              const isVaultFile = file.name.toLowerCase().includes("vault");
              return (
                <div
                  key={file.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 hover:bg-toggle transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <FileJson
                      size={18}
                      strokeWidth={1.6}
                      className="text-accent-text shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="type-body-sm font-medium text-ink truncate">{file.name}</p>
                      <p className="type-key text-ink-muted mt-0.5 tabular-nums">
                        {file.modifiedTime
                          ? format(new Date(file.modifiedTime), "MMM d, yyyy · HH:mm")
                          : "Saved file"}
                        {file.size ? ` · ${formatSize(file.size)}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                    {!isVaultFile ? (
                      <button
                        type="button"
                        onClick={() => handleLoad(file, "save")}
                        disabled={loadingFileId !== null}
                        className="h-[44px] sm:h-[38px] px-4 rounded-full border border-key-border bg-surface-low text-ink-soft hover:text-ink type-tab transition disabled:opacity-50"
                      >
                        {loadingFileId === `${file.id}:save` ? "Saving..." : "Save"}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => handleLoad(file, "open")}
                      disabled={loadingFileId !== null}
                      className="h-[44px] sm:h-[38px] px-4 rounded-full bg-secondary-container text-on-secondary-container type-tab hover:brightness-110 active:brightness-95 transition disabled:opacity-50"
                    >
                      {loadingFileId === `${file.id}:open`
                        ? "Loading..."
                        : isVaultFile
                        ? "Merge"
                        : "Open"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
