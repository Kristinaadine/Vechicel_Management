"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Check, ShieldAlert } from "lucide-react";
import clsx from "clsx";
import { Button } from "@/components/ui/Button";
import { AlertBanner, Input, Textarea } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, errorMessage } from "@/lib/client";
import { SEVERITY_LABELS } from "@/lib/labels";
import type { IssueSeverity } from "@/lib/types";

const SEVERITIES: { value: IssueSeverity; desc: string; active: string; dot: string }[] = [
  { value: "LOW", desc: "Bisa ditangani nanti, tidak mengganggu operasional", active: "border-pine-600 bg-pine-50/70 ring-pine-600/15", dot: "bg-slate-400" },
  { value: "MEDIUM", desc: "Perlu ditindaklanjuti dalam waktu dekat", active: "border-amber-500 bg-amber-50/70 ring-amber-500/15", dot: "bg-amber-500" },
  { value: "HIGH", desc: "Kendaraan tidak aman / tidak layak jalan", active: "border-rose-500 bg-rose-50/70 ring-rose-500/15", dot: "bg-rose-500" },
];

export function IssueModal({
  open,
  onClose,
  vehicleId,
  plateNumber,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  vehicleId: number;
  plateNumber: string;
  onSaved?: () => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState<IssueSeverity>("MEDIUM");
  const [errors, setErrors] = useState<{ title?: string; description?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setDescription("");
    setSeverity("MEDIUM");
    setErrors({});
    setSaving(false);
  }, [open]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const next: typeof errors = {};
    if (title.trim().length < 4) next.title = "Judul masalah minimal 4 karakter.";
    if (description.trim().length < 10) next.description = "Jelaskan masalah minimal 10 karakter.";
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      await apiRequest(`/api/vehicles/${vehicleId}/issues`, {
        method: "POST",
        body: { title: title.trim(), description: description.trim(), severity },
      });
      toast.success(
        "Masalah dilaporkan",
        `${plateNumber} · ${SEVERITY_LABELS[severity]} — admin cabang menerima notifikasi untuk ditindaklanjuti.`,
      );
      onSaved?.();
      onClose();
    } catch (error) {
      setErrors((p) => ({ ...p, form: errorMessage(error) }));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Laporkan Masalah"
      description={`Catat temuan atau kerusakan pada ${plateNumber} agar dapat ditinjau dan ditindaklanjuti.`}
      icon={<ShieldAlert className="h-5 w-5" />}
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button type="submit" form="issue-form" loading={saving}>
            Kirim Laporan
          </Button>
        </>
      }
    >
      <form id="issue-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {errors.form && <AlertBanner tone="danger" icon={<AlertTriangle className="h-4 w-4" />} title={errors.form} />}

        <Input
          label="Judul masalah"
          id="issue-title"
          name="title"
          placeholder="Contoh: Rem depan berbunyi kasar saat mengerem"
          maxLength={120}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setErrors((p) => ({ ...p, title: undefined, form: undefined }));
          }}
          error={errors.title}
          required
          autoFocus
        />

        <div>
          <p className="field-label">
            Tingkat keparahan <span className="text-rose-500">*</span>
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {SEVERITIES.map((s) => {
              const active = severity === s.value;
              return (
                <button
                  key={s.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSeverity(s.value)}
                  className={clsx(
                    "relative cursor-pointer rounded-xl border p-3 text-left transition",
                    active ? clsx(s.active, "ring-2") : "border-line bg-white hover:border-pine-200 hover:bg-[#fafbf9]",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span className={clsx("h-2 w-2 rounded-full", s.dot)} />
                    <span className="text-[13px] font-bold text-pine-950">{SEVERITY_LABELS[s.value]}</span>
                    {active && <Check className="ml-auto h-3.5 w-3.5 text-pine-700" strokeWidth={3} />}
                  </span>
                  <span className="mt-1 block text-[11px] leading-snug text-muted">{s.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        <Textarea
          label="Deskripsi masalah"
          id="issue-desc"
          name="description"
          rows={4}
          maxLength={1500}
          placeholder="Jelaskan kapan masalah terjadi, gejala yang dirasakan, dan kondisi kendaraan saat ini…"
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            setErrors((p) => ({ ...p, description: undefined }));
          }}
          error={errors.description}
          required
        />
        <p className="text-xs leading-relaxed text-muted">
          Laporan akan masuk ke daftar masalah kendaraan dan admin cabang menerima notifikasi in-app.
        </p>
      </form>
    </Modal>
  );
}
