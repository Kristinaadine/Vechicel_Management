"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Gauge, Info } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AlertBanner, Input, Textarea } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, errorMessage } from "@/lib/client";
import { formatKm, formatNumber, todayStr } from "@/lib/format";

export function OdometerModal({
  open,
  onClose,
  vehicleId,
  plateNumber,
  currentOdometer,
  nextServiceOdometer,
  source = "MANUAL",
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  vehicleId: number;
  plateNumber: string;
  currentOdometer: number;
  nextServiceOdometer?: number | null;
  source?: "MANUAL" | "QR_SCAN";
  onSaved?: () => void;
}) {
  const toast = useToast();
  const [reading, setReading] = useState("");
  const [readingDate, setReadingDate] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<{ reading?: string; readingDate?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);
  const today = todayStr();

  useEffect(() => {
    if (!open) return;
    setReading(String(currentOdometer));
    setReadingDate(todayStr());
    setNotes("");
    setErrors({});
    setSaving(false);
  }, [open, currentOdometer]);

  const numeric = Number(reading);
  const validNumber = reading.trim() !== "" && Number.isFinite(numeric);
  const delta = validNumber ? numeric - currentOdometer : 0;
  const reachesService =
    nextServiceOdometer !== null &&
    nextServiceOdometer !== undefined &&
    validNumber &&
    numeric >= nextServiceOdometer &&
    currentOdometer < nextServiceOdometer;

  function bump(amount: number) {
    const base = validNumber ? numeric : currentOdometer;
    setReading(String(Math.max(0, Math.round(base + amount))));
    setErrors((e) => ({ ...e, reading: undefined, form: undefined }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const next: typeof errors = {};
    if (!validNumber || !Number.isInteger(numeric)) {
      next.reading = "Masukkan angka odometer yang valid (bilangan bulat).";
    } else if (numeric < currentOdometer) {
      next.reading = `Odometer tidak boleh lebih kecil dari pembacaan terakhir (${formatNumber(currentOdometer)} km).`;
    } else if (numeric > 2_000_000) {
      next.reading = "Odometer terlalu besar. Periksa kembali angka yang dimasukkan.";
    }
    if (!readingDate) {
      next.readingDate = "Tanggal pembacaan wajib diisi.";
    } else if (readingDate > today) {
      next.readingDate = "Tanggal pembacaan tidak boleh di masa depan.";
    }
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      await apiRequest(`/api/vehicles/${vehicleId}/odometer`, {
        method: "POST",
        body: {
          reading: numeric,
          readingDate,
          notes: notes.trim() === "" ? null : notes.trim(),
          source,
        },
      });
      toast.success(
        "Odometer berhasil diperbarui",
        `${plateNumber} · ${formatNumber(currentOdometer)} km → ${formatNumber(numeric)} km${delta > 0 ? ` (+${formatNumber(delta)} km)` : ""}`,
        );
      onSaved?.();
      onClose();
    } catch (error) {
      const message = errorMessage(error);
      setErrors((prev) => ({ ...prev, form: message, reading: message }));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Update Odometer"
      description={`Catat pembacaan odometer terbaru untuk ${plateNumber}.`}
      icon={<Gauge className="h-5 w-5" />}
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button type="submit" form="odometer-form" loading={saving}>
            Simpan Odometer
          </Button>
        </>
      }
    >
      <form id="odometer-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {errors.form && <AlertBanner tone="danger" icon={<AlertTriangle className="h-4 w-4" />} title={errors.form} />}

        <div className="flex items-center justify-between rounded-xl border border-line bg-[#f8faf7] px-4 py-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">Odometer terakhir</p>
            <p className="mt-0.5 font-mono text-xl font-semibold tracking-tight text-pine-950">
              {formatNumber(currentOdometer)} <span className="text-xs font-medium text-muted">km</span>
            </p>
          </div>
          {nextServiceOdometer !== null && nextServiceOdometer !== undefined && (
            <div className="text-right">
              <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">Target servis</p>
              <p className="mt-0.5 font-mono text-xl font-semibold tracking-tight text-pine-700">
                {formatNumber(nextServiceOdometer)} <span className="text-xs font-medium text-muted">km</span>
              </p>
            </div>
          )}
        </div>

        <div>
          <Input
            label="Odometer baru (km)"
            id="odo-reading"
            name="reading"
            type="number"
            inputMode="numeric"
            min={currentOdometer}
            step={1}
            value={reading}
            onChange={(e) => {
              setReading(e.target.value);
              setErrors((prev) => ({ ...prev, reading: undefined, form: undefined }));
            }}
            error={errors.reading}
            required
            autoFocus
            className="font-mono text-base"
          />
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-medium text-muted">Tambah cepat:</span>
            {[50, 100, 250, 500, 1000].map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => bump(km)}
                className="cursor-pointer rounded-lg border border-line bg-white px-2 py-1 font-mono text-[11px] font-semibold text-pine-800 transition hover:border-pine-300 hover:bg-pine-50"
              >
                +{formatNumber(km)}
              </button>
            ))}
          </div>
          {validNumber && delta > 0 && (
            <p className="field-hint">
              Selisih dari pembacaan terakhir: <span className="font-semibold text-pine-800">+{formatNumber(delta)} km</span>
            </p>
          )}
        </div>

        {reachesService && (
          <AlertBanner
            tone="warning"
            icon={<AlertTriangle className="h-4 w-4" />}
            title="Pembacaan mencapai target servis"
          >
            Odometer {formatNumber(numeric)} km sudah mencapai target servis {formatKm(nextServiceOdometer)}. Kendaraan
            akan ditandai <strong>overdue servis</strong> hingga servis dicatat.
          </AlertBanner>
        )}

        <Input
          label="Tanggal pembacaan"
          id="odo-date"
          name="readingDate"
          type="date"
          value={readingDate}
          max={today}
          onChange={(e) => {
            setReadingDate(e.target.value);
            setErrors((prev) => ({ ...prev, readingDate: undefined }));
          }}
          error={errors.readingDate}
          required
        />

        <Textarea
          label="Catatan (opsional)"
          id="odo-notes"
          name="notes"
          rows={2}
          maxLength={200}
          placeholder="Contoh: Pembacaan saat serah terima shift pagi"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pine-600" />
          Pembaruan odometer langsung dievaluasi terhadap jadwal servis. Jika melewati target, status kendaraan berubah
          menjadi overdue dan muncul di daftar prioritas.
        </p>
      </form>
    </Modal>
  );
}
