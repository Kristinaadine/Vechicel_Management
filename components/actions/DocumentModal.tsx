"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, FilePlus2, FileText, Info } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AlertBanner, Input, Select, Textarea } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, errorMessage } from "@/lib/client";
import { addDays, formatDate, todayStr } from "@/lib/format";
import { DOC_TYPE_LABELS } from "@/lib/labels";
import type { DocType, DocumentView } from "@/lib/types";

const DOC_TYPES: DocType[] = ["STNK", "TAX", "INSURANCE", "KIR", "OTHER"];
const TYPE_HINTS: Record<DocType, string> = {
  STNK: "Nomor STNK dan masa berlaku sesuai dokumen.",
  TAX: "Nomor ketetapan pajak / bukti pembayaran.",
  INSURANCE: "Nomor polis asuransi kendaraan.",
  KIR: "Nomor uji berkala (wajib untuk kendaraan angkutan).",
  OTHER: "Dokumen pendukung lain, misalnya surat keterangan uji atau izin khusus.",
};

export function DocumentModal({
  open,
  onClose,
  vehicleId,
  plateNumber,
  doc,
  existingTypes,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  vehicleId: number;
  plateNumber: string;
  doc: DocumentView | null;
  existingTypes: DocType[];
  onSaved?: () => void;
}) {
  const toast = useToast();
  const isEdit = doc !== null;
  const [type, setType] = useState<DocType>("STNK");
  const [documentNumber, setDocumentNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [reminderDays, setReminderDays] = useState("30");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<{
    type?: string;
    documentNumber?: string;
    expiryDate?: string;
    reminderDays?: string;
    form?: string;
  }>({});
  const [saving, setSaving] = useState(false);

  const takenTypes = useMemo(() => {
    const set = new Set<DocType>();
    for (const t of existingTypes) {
      if (t !== "OTHER" && t !== doc?.type) set.add(t);
    }
    return set;
  }, [existingTypes, doc?.type]);

  useEffect(() => {
    if (!open) return;
    if (doc) {
      setType(doc.type);
      setDocumentNumber(doc.documentNumber ?? "");
      setExpiryDate(doc.expiryDate);
      setReminderDays(String(doc.reminderDays));
      setNotes(doc.notes ?? "");
    } else {
      const firstAvailable = DOC_TYPES.find((t) => t === "OTHER" || !existingTypes.includes(t)) ?? "OTHER";
      setType(firstAvailable);
      setDocumentNumber("");
      setExpiryDate("");
      setReminderDays("30");
      setNotes("");
    }
    setErrors({});
    setSaving(false);
  }, [open, doc, existingTypes]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const next: typeof errors = {};
    if (!type) next.type = "Jenis dokumen wajib dipilih.";
    if (!expiryDate) next.expiryDate = "Tanggal berakhir wajib diisi.";
    const rem = Number(reminderDays);
    if (reminderDays.trim() === "" || !Number.isInteger(rem) || rem < 0 || rem > 365) {
      next.reminderDays = "Pengingat harus berupa angka bulat 0–365 hari.";
    }
    if (documentNumber.trim() !== "" && documentNumber.trim().length < 3) {
      next.documentNumber = "Nomor dokumen minimal 3 karakter (atau kosongkan).";
    }
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      const payload = {
        type,
        documentNumber: documentNumber.trim() === "" ? null : documentNumber.trim(),
        expiryDate,
        reminderDays: rem,
        notes: notes.trim() === "" ? null : notes.trim(),
      };
      if (isEdit && doc) {
        await apiRequest(`/api/vehicles/${vehicleId}/documents/${doc.id}`, { method: "PATCH", body: payload });
        toast.success("Dokumen diperbarui", `${plateNumber} · ${DOC_TYPE_LABELS[type]} berlaku s.d. ${formatDate(expiryDate)}`);
      } else {
        await apiRequest(`/api/vehicles/${vehicleId}/documents`, { method: "POST", body: payload });
        toast.success("Dokumen ditambahkan", `${plateNumber} · ${DOC_TYPE_LABELS[type]} berlaku s.d. ${formatDate(expiryDate)}`);
      }
      onSaved?.();
      onClose();
    } catch (error) {
      const msg = errorMessage(error);
      setErrors((p) => ({ ...p, form: msg }));
    } finally {
      setSaving(false);
    }
  }

  const defaultOptionalExpiry = addDays(todayStr(), 365);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit Dokumen" : "Tambah Dokumen"}
      description={`${plateNumber} · perbarui masa berlaku agar pengingat muncul sebelum dokumen kedaluwarsa.`}
      icon={isEdit ? <FileText className="h-5 w-5" /> : <FilePlus2 className="h-5 w-5" />}
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button type="submit" form="document-form" loading={saving}>
            {isEdit ? "Simpan Perubahan" : "Tambah Dokumen"}
          </Button>
        </>
      }
    >
      <form id="document-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {errors.form && <AlertBanner tone="danger" icon={<AlertTriangle className="h-4 w-4" />} title={errors.form} />}

        <Select
          label="Jenis dokumen"
          id="doc-type"
          name="type"
          value={type}
          onChange={(e) => {
            setType(e.target.value as DocType);
            setErrors((p) => ({ ...p, type: undefined, form: undefined }));
          }}
          error={errors.type}
          hint={TYPE_HINTS[type]}
          required
        >
          {DOC_TYPES.map((t) => {
            const disabled = takenTypes.has(t);
            return (
              <option key={t} value={t} disabled={disabled}>
                {DOC_TYPE_LABELS[t]}
                {disabled ? " — sudah terdaftar" : ""}
              </option>
            );
          })}
        </Select>

        <Input
          label="Nomor dokumen (opsional)"
          id="doc-number"
          name="documentNumber"
          placeholder="Contoh: 1234567890 / POL-2026-001"
          maxLength={60}
          value={documentNumber}
          onChange={(e) => {
            setDocumentNumber(e.target.value);
            setErrors((p) => ({ ...p, documentNumber: undefined, form: undefined }));
          }}
          error={errors.documentNumber}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Berlaku sampai"
            id="doc-expiry"
            name="expiryDate"
            type="date"
            value={expiryDate}
            onChange={(e) => {
              setExpiryDate(e.target.value);
              setErrors((p) => ({ ...p, expiryDate: undefined, form: undefined }));
            }}
            error={errors.expiryDate}
            required
          />
          <Input
            label="Pengingat (hari sebelum jatuh tempo)"
            id="doc-reminder"
            name="reminderDays"
            type="number"
            inputMode="numeric"
            min={0}
            max={365}
            value={reminderDays}
            onChange={(e) => {
              setReminderDays(e.target.value);
              setErrors((p) => ({ ...p, reminderDays: undefined }));
            }}
            error={errors.reminderDays}
            required
          />
        </div>
        <div className="-mt-2 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-medium text-muted">Pilihan cepat:</span>
          {[14, 30, 60, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setReminderDays(String(d))}
              className="cursor-pointer rounded-lg border border-line bg-white px-2 py-1 text-[11px] font-semibold text-pine-800 transition hover:border-pine-300 hover:bg-pine-50"
            >
              {d} hari
            </button>
          ))}
          <button
            type="button"
            onClick={() => setExpiryDate((prev) => prev || defaultOptionalExpiry)}
            className="ml-auto cursor-pointer text-[11px] font-semibold text-pine-700 hover:underline"
          >
            Isi contoh tanggal (1 tahun)
          </button>
        </div>

        <Textarea
          label="Catatan (opsional)"
          id="doc-notes"
          name="notes"
          rows={2}
          maxLength={200}
          placeholder="Contoh: Perpanjangan di Samsat Keliling, reminder H-30"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pine-600" />
          Dokumen berstatus <strong>Segera Habis</strong> saat sisa hari ≤ pengingat, dan <strong>Kedaluwarsa</strong> setelah
          tanggal berlaku terlewati.
        </p>
      </form>
    </Modal>
  );
}
