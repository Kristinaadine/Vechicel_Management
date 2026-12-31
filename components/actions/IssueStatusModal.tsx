"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Check, ClipboardCheck } from "lucide-react";
import clsx from "clsx";
import { Button } from "@/components/ui/Button";
import { AlertBanner, Textarea } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, errorMessage } from "@/lib/client";
import { ISSUE_STATUS_LABELS } from "@/lib/labels";
import type { IssueStatus, IssueView } from "@/lib/types";

const STATUS_OPTIONS: { value: IssueStatus; desc: string; active: string; dot: string }[] = [
  { value: "OPEN", desc: "Belum ditangani", active: "border-rose-400 bg-rose-50/70", dot: "bg-rose-500" },
  { value: "IN_REVIEW", desc: "Sedang ditinjau / dijadwalkan", active: "border-amber-400 bg-amber-50/70", dot: "bg-amber-500" },
  { value: "RESOLVED", desc: "Sudah diperbaiki & diverifikasi", active: "border-emerald-500 bg-emerald-50/70", dot: "bg-emerald-500" },
];

export function IssueStatusModal({
  open,
  onClose,
  vehicleId,
  plateNumber,
  issue,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  vehicleId: number;
  plateNumber: string;
  issue: IssueView | null;
  onSaved?: () => void;
}) {
  const toast = useToast();
  const [status, setStatus] = useState<IssueStatus>("OPEN");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<{ note?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !issue) return;
    setStatus(issue.status);
    setNote(issue.resolutionNote ?? "");
    setErrors({});
    setSaving(false);
  }, [open, issue]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving || !issue) return;
    if (status === "RESOLVED" && note.trim().length < 3) {
      setErrors({ note: "Catatan penyelesaian wajib diisi (minimal 3 karakter) saat menandai selesai." });
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      await apiRequest(`/api/vehicles/${vehicleId}/issues/${issue.id}`, {
        method: "PATCH",
        body: { status, resolutionNote: status === "RESOLVED" ? note.trim() : null },
      });
      toast.success("Status masalah diperbarui", `${plateNumber} · "${issue.title}" → ${ISSUE_STATUS_LABELS[status]}`);
      onSaved?.();
      onClose();
    } catch (error) {
      setErrors({ form: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Perbarui Status Masalah"
      description={issue ? `${plateNumber} · ${issue.title}` : undefined}
      icon={<ClipboardCheck className="h-5 w-5" />}
      dismissible={!saving}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button type="submit" form="issue-status-form" loading={saving}>
            Simpan Perubahan
          </Button>
        </>
      }
    >
      <form id="issue-status-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {errors.form && <AlertBanner tone="danger" icon={<AlertTriangle className="h-4 w-4" />} title={errors.form} />}
        <div className="space-y-2">
          {STATUS_OPTIONS.map((opt) => {
            const active = status === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => setStatus(opt.value)}
                className={clsx(
                  "flex w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition",
                  active ? opt.active : "border-line bg-white hover:border-pine-200 hover:bg-[#fafbf9]",
                )}
              >
                <span className={clsx("h-2.5 w-2.5 shrink-0 rounded-full", opt.dot)} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-pine-950">{ISSUE_STATUS_LABELS[opt.value]}</span>
                  <span className="block text-xs text-muted">{opt.desc}</span>
                </span>
                {active && <Check className="h-4 w-4 shrink-0 text-pine-800" strokeWidth={3} />}
              </button>
            );
          })}
        </div>

        {status === "RESOLVED" && (
          <Textarea
            label="Catatan penyelesaian"
            id="issue-resolution"
            name="resolutionNote"
            rows={3}
            maxLength={1000}
            placeholder="Contoh: Kampas rem depan diganti di bengkel rekanan, sudah diuji jalan."
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setErrors((p) => ({ ...p, note: undefined }));
            }}
            error={errors.note}
            hint="Tuliskan tindakan yang dilakukan agar riwayat penanganan jelas."
            required
          />
        )}
        {status !== "RESOLVED" && (
          <p className="text-xs leading-relaxed text-muted">
            Catatan penyelesaian hanya disimpan saat status diubah menjadi <strong>Selesai</strong>. Pelapor akan
            menerima notifikasi perubahan status.
          </p>
        )}
      </form>
    </Modal>
  );
}
