"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, BellRing, Info } from "lucide-react";
import clsx from "clsx";
import { Button } from "@/components/ui/Button";
import { AlertBanner, Textarea } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, errorMessage } from "@/lib/client";
import { FOLLOWUP_CATEGORY_LABELS } from "@/lib/labels";
import type { FollowUpCategory } from "@/lib/types";

const CATEGORIES: { value: FollowUpCategory; desc: string }[] = [
  { value: "MAINTENANCE", desc: "Jadwal servis & odometer" },
  { value: "DOCUMENT", desc: "Dokumen segera habis / kedaluwarsa" },
  { value: "ISSUE", desc: "Masalah kendaraan yang belum selesai" },
];

export function ReminderModal({
  open,
  onClose,
  vehicleId,
  plateNumber,
  defaultCategory = "MAINTENANCE",
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  vehicleId: number;
  plateNumber: string;
  defaultCategory?: FollowUpCategory;
  onSaved?: (recipients: number) => void;
}) {
  const toast = useToast();
  const [category, setCategory] = useState<FollowUpCategory>(defaultCategory);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCategory(defaultCategory);
    setMessage("");
    setError(null);
    setSaving(false);
  }, [open, defaultCategory]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await apiRequest<{ recipients: number }>(`/api/vehicles/${vehicleId}/reminders`, {
        method: "POST",
        body: { category, message: message.trim() === "" ? null : message.trim() },
      });
      toast.success(
        "Pengingat terkirim",
        `${plateNumber} · ${FOLLOWUP_CATEGORY_LABELS[category]} — ${res.recipients} pengguna cabang menerima notifikasi in-app.`,
      );
      onSaved?.(res.recipients);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Kirim Pengingat"
      description={`Kirim notifikasi in-app kepada admin cabang & security gate untuk ${plateNumber}.`}
      icon={<BellRing className="h-5 w-5" />}
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button type="submit" form="reminder-form" loading={saving}>
            <BellRing className="h-4 w-4" />
            Kirim Pengingat
          </Button>
        </>
      }
    >
      <form id="reminder-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <AlertBanner tone="danger" icon={<AlertTriangle className="h-4 w-4" />} title={error} />}

        <div>
          <p className="field-label">Kategori pengingat</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {CATEGORIES.map((c) => {
              const active = category === c.value;
              return (
                <button
                  key={c.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(c.value)}
                  className={clsx(
                    "cursor-pointer rounded-xl border px-3 py-2.5 text-left transition",
                    active
                      ? "border-pine-600 bg-pine-50/70 ring-2 ring-pine-600/10"
                      : "border-line bg-white hover:border-pine-200 hover:bg-[#fafbf9]",
                  )}
                >
                  <span className="block text-[13px] font-bold text-pine-950">{FOLLOWUP_CATEGORY_LABELS[c.value]}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-muted">{c.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        <Textarea
          label="Pesan tambahan (opsional)"
          id="reminder-message"
          rows={3}
          maxLength={400}
          placeholder="Biarkan kosong untuk memakai pesan otomatis sesuai kondisi kendaraan saat ini."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />

        <p className="flex items-start gap-2 rounded-xl bg-[#f8faf7] px-3.5 py-3 text-xs leading-relaxed text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pine-600" />
          Penerima: Branch Administrator dan Security Gate di cabang kendaraan (kecuali pengirim). Pengingat tercatat di
          audit log dan notifikasi in-app penerima.
        </p>
      </form>
    </Modal>
  );
}
