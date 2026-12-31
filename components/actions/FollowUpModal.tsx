"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, ListChecks, PencilLine } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AlertBanner, Input, Select, Textarea } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, errorMessage } from "@/lib/client";
import { formatDate } from "@/lib/format";
import {
  FOLLOWUP_CATEGORY_LABELS,
  FOLLOWUP_STATUS_LABELS,
  ROLE_SHORT_LABELS,
} from "@/lib/labels";
import type { FollowUpCategory, FollowUpStatus, FollowUpView, UserOption } from "@/lib/types";

const CATEGORIES: FollowUpCategory[] = ["MAINTENANCE", "DOCUMENT", "ISSUE"];
const STATUSES: FollowUpStatus[] = ["OPEN", "IN_PROGRESS", "DONE"];

export interface FollowUpVehicleOption {
  id: number;
  plateNumber: string;
  brand: string;
  model: string;
  branchName?: string;
}

export function FollowUpModal({
  open,
  onClose,
  mode,
  vehicleId,
  vehicleLabel,
  vehicles,
  users,
  item,
  defaultCategory = "MAINTENANCE",
  defaultTitle = "",
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  vehicleId?: number | null;
  vehicleLabel?: string;
  vehicles?: FollowUpVehicleOption[];
  users: UserOption[];
  item?: FollowUpView | null;
  defaultCategory?: FollowUpCategory;
  defaultTitle?: string;
  onSaved?: () => void;
}) {
  const toast = useToast();
  const isEdit = mode === "edit" && item != null;
  const [selectedVehicle, setSelectedVehicle] = useState<string>("");
  const [category, setCategory] = useState<FollowUpCategory>("MAINTENANCE");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [picUserId, setPicUserId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState<FollowUpStatus>("OPEN");
  const [errors, setErrors] = useState<{ vehicleId?: string; title?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (isEdit && item) {
      setSelectedVehicle(String(item.vehicleId));
      setCategory(item.category);
      setTitle(item.title);
      setNotes(item.notes ?? "");
      setPicUserId(item.picUserId === null || item.picUserId === undefined ? "" : String(item.picUserId));
      setDueDate(item.dueDate ?? "");
      setStatus(item.status);
    } else {
      setSelectedVehicle(vehicleId ? String(vehicleId) : vehicles && vehicles.length > 0 ? String(vehicles[0].id) : "");
      setCategory(defaultCategory);
      setTitle(defaultTitle);
      setNotes("");
      setPicUserId("");
      setDueDate("");
      setStatus("OPEN");
    }
    setErrors({});
    setSaving(false);
  }, [open, isEdit, item, vehicleId, vehicles, defaultCategory, defaultTitle]);

  const fixedVehicleLabel = useMemo(() => {
    if (isEdit && item) {
      return `${item.plateNumber ?? ""}${item.brand ? ` · ${item.brand} ${item.model ?? ""}` : ""}`.trim();
    }
    if (vehicleId && vehicleLabel) return vehicleLabel;
    return null;
  }, [isEdit, item, vehicleId, vehicleLabel]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const next: typeof errors = {};
    const resolvedVehicleId = isEdit && item ? item.vehicleId : vehicleId ?? (selectedVehicle ? Number(selectedVehicle) : null);
    if (!resolvedVehicleId) next.vehicleId = "Pilih kendaraan terlebih dahulu.";
    if (title.trim().length < 4) next.title = "Judul tindak lanjut minimal 4 karakter.";
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      const payload = {
        category,
        title: title.trim(),
        notes: notes.trim() === "" ? null : notes.trim(),
        picUserId: picUserId === "" ? null : Number(picUserId),
        dueDate: dueDate === "" ? null : dueDate,
        status,
      };
      if (isEdit && item) {
        await apiRequest(`/api/follow-ups/${item.id}`, { method: "PATCH", body: payload });
        toast.success("Tindak lanjut diperbarui", `"${title.trim()}" → ${FOLLOWUP_STATUS_LABELS[status]}`);
      } else {
        await apiRequest("/api/follow-ups", { method: "POST", body: { ...payload, vehicleId: resolvedVehicleId } });
        toast.success("Tindak lanjut dibuat", `"${title.trim()}" ditambahkan ke daftar pemantauan.`);
      }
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
      title={isEdit ? "Edit Tindak Lanjut" : "Buat Tindak Lanjut"}
      description={
        isEdit
          ? `Perbarui status, PIC, atau tenggat untuk ${item?.plateNumber ?? "kendaraan"}.`
          : "Tetapkan penanggung jawab dan tenggat agar temuan servis, dokumen, atau masalah tidak terlupakan."
      }
      icon={isEdit ? <PencilLine className="h-5 w-5" /> : <ListChecks className="h-5 w-5" />}
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button type="submit" form="followup-form" loading={saving}>
            {isEdit ? "Simpan Perubahan" : "Buat Tindak Lanjut"}
          </Button>
        </>
      }
    >
      <form id="followup-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {errors.form && <AlertBanner tone="danger" icon={<AlertTriangle className="h-4 w-4" />} title={errors.form} />}

        {fixedVehicleLabel ? (
          <div className="rounded-xl border border-line bg-[#f8faf7] px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">Kendaraan</p>
            <p className="mt-0.5 text-sm font-bold text-pine-950">{fixedVehicleLabel}</p>
          </div>
        ) : (
          <Select
            label="Kendaraan"
            id="fu-vehicle"
            name="vehicleId"
            value={selectedVehicle}
            onChange={(e) => {
              setSelectedVehicle(e.target.value);
              setErrors((p) => ({ ...p, vehicleId: undefined }));
            }}
            error={errors.vehicleId}
            required
          >
            {(vehicles ?? []).map((v) => (
              <option key={v.id} value={v.id}>
                {v.plateNumber} — {v.brand} {v.model}
                {v.branchName ? ` (${v.branchName})` : ""}
              </option>
            ))}
          </Select>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Kategori"
            id="fu-category"
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as FollowUpCategory)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {FOLLOWUP_CATEGORY_LABELS[c]}
              </option>
            ))}
          </Select>
          <Select
            label="Status"
            id="fu-status"
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as FollowUpStatus)}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {FOLLOWUP_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
        </div>

        <Input
          label="Judul tindak lanjut"
          id="fu-title"
          name="title"
          placeholder="Contoh: Ganti oli & filter sebelum 42.500 km"
          maxLength={120}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setErrors((p) => ({ ...p, title: undefined, form: undefined }));
          }}
          error={errors.title}
          required
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="PIC (penanggung jawab)"
            id="fu-pic"
            name="picUserId"
            value={picUserId}
            onChange={(e) => setPicUserId(e.target.value)}
          >
            <option value="">Belum ditentukan</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} — {ROLE_SHORT_LABELS[u.role]}
                {u.branchName ? ` ${u.branchName}` : ""}
              </option>
            ))}
          </Select>
          <Input
            label="Tenggat (opsional)"
            id="fu-due"
            name="dueDate"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>

        <Textarea
          label="Catatan (opsional)"
          id="fu-notes"
          name="notes"
          rows={3}
          maxLength={1000}
          placeholder="Langkah yang perlu dilakukan, rekanan bengkel, estimasi biaya, dsb."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        {dueDate && (
          <p className="text-xs text-muted">
            Tenggat: <span className="font-semibold text-pine-900">{formatDate(dueDate, "long")}</span>. Notifikasi
            akan dikirim ke PIC saat ditugaskan.
          </p>
        )}
      </form>
    </Modal>
  );
}
