"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, CalendarClock, Wrench } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AlertBanner, Input, Select, Textarea } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, errorMessage } from "@/lib/client";
import { addMonths, formatDate, formatKm, formatNumber, todayStr } from "@/lib/format";
import { SERVICE_TYPE_LABELS } from "@/lib/labels";
import type { ServiceType } from "@/lib/types";

const SERVICE_TYPES: ServiceType[] = ["PERIODIC", "REPAIR", "INSPECTION", "TIRES", "OTHER"];

export function ServiceModal({
  open,
  onClose,
  vehicleId,
  plateNumber,
  currentOdometer,
  serviceIntervalKm,
  serviceIntervalMonths,
  lastServiceDate,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  vehicleId: number;
  plateNumber: string;
  currentOdometer: number;
  serviceIntervalKm: number;
  serviceIntervalMonths: number;
  lastServiceDate?: string | null;
  onSaved?: () => void;
}) {
  const toast = useToast();
  const [serviceDate, setServiceDate] = useState("");
  const [odometer, setOdometer] = useState("");
  const [serviceType, setServiceType] = useState<ServiceType>("PERIODIC");
  const [description, setDescription] = useState("");
  const [workshop, setWorkshop] = useState("");
  const [cost, setCost] = useState("");
  const [errors, setErrors] = useState<{
    serviceDate?: string;
    odometer?: string;
    description?: string;
    cost?: string;
    form?: string;
  }>({});
  const [saving, setSaving] = useState(false);
  const today = todayStr();

  useEffect(() => {
    if (!open) return;
    setServiceDate(todayStr());
    setOdometer(String(currentOdometer));
    setServiceType("PERIODIC");
    setDescription("");
    setWorkshop("");
    setCost("");
    setErrors({});
    setSaving(false);
  }, [open, currentOdometer]);

  const odoNumber = Number(odometer);
  const odoValid = odometer.trim() !== "" && Number.isFinite(odoNumber) && odoNumber >= 0;
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(serviceDate);

  const preview = useMemo(() => {
    if (!odoValid || !dateValid) return null;
    const updatesSchedule = !lastServiceDate || serviceDate >= lastServiceDate;
    return {
      updatesSchedule,
      nextDate: updatesSchedule ? addMonths(serviceDate, serviceIntervalMonths) : null,
      nextOdometer: updatesSchedule ? Math.round(odoNumber) + serviceIntervalKm : null,
      advancesOdometer: odoNumber > currentOdometer,
    };
  }, [odoValid, dateValid, lastServiceDate, serviceDate, serviceIntervalMonths, odoNumber, serviceIntervalKm, currentOdometer]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const next: typeof errors = {};
    if (!serviceDate) next.serviceDate = "Tanggal servis wajib diisi.";
    else if (serviceDate > today) next.serviceDate = "Tanggal servis tidak boleh di masa depan.";
    if (!odoValid || !Number.isInteger(odoNumber)) {
      next.odometer = "Masukkan angka odometer servis yang valid.";
    } else if (odoNumber < 0) {
      next.odometer = "Odometer servis tidak boleh negatif.";
    }
    if (description.trim().length < 5) next.description = "Deskripsi servis minimal 5 karakter.";
    if (cost.trim() !== "") {
      const c = Number(cost);
      if (!Number.isFinite(c) || c < 0) next.cost = "Biaya tidak boleh negatif.";
    }
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      const res = await apiRequest<{
        scheduleUpdated: boolean;
        currentOdometer: number;
        nextServiceDate: string | null;
        nextServiceOdometer: number | null;
      }>(`/api/vehicles/${vehicleId}/services`, {
        method: "POST",
        body: {
          serviceDate,
          odometer: odoNumber,
          serviceType,
          description: description.trim(),
          workshop: workshop.trim() === "" ? null : workshop.trim(),
          cost: cost.trim() === "" ? 0 : Number(cost),
        },
      });
      const extra = res.currentOdometer > currentOdometer ? ` Odometer kendaraan diperbarui ke ${formatKm(res.currentOdometer)}.` : "";
      if (res.scheduleUpdated) {
        toast.success(
          "Servis dicatat & jadwal diperbarui",
          `${plateNumber} · servis berikutnya ${formatDate(res.nextServiceDate)} atau ${formatKm(res.nextServiceOdometer)}.${extra}`,
        );
      } else {
        toast.success(
          "Servis dicatat",
          `${plateNumber} · riwayat servis ditambahkan tanpa mengubah jadwal terbaru.${extra}`,
        );
      }
      onSaved?.();
      onClose();
    } catch (error) {
      setErrors((prev) => ({ ...prev, form: errorMessage(error) }));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Catat Servis"
      description={`Tambahkan riwayat servis untuk ${plateNumber}. Jadwal servis berikutnya dihitung otomatis.`}
      icon={<Wrench className="h-5 w-5" />}
      dismissible={!saving}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button type="submit" form="service-form" loading={saving}>
            Simpan Catatan Servis
          </Button>
        </>
      }
    >
      <form id="service-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {errors.form && <AlertBanner tone="danger" icon={<AlertTriangle className="h-4 w-4" />} title={errors.form} />}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Tanggal servis"
            id="svc-date"
            name="serviceDate"
            type="date"
            max={today}
            value={serviceDate}
            onChange={(e) => {
              setServiceDate(e.target.value);
              setErrors((p) => ({ ...p, serviceDate: undefined, form: undefined }));
            }}
            error={errors.serviceDate}
            required
          />
          <Input
            label="Odometer saat servis (km)"
            id="svc-odo"
            name="odometer"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={odometer}
            onChange={(e) => {
              setOdometer(e.target.value);
              setErrors((p) => ({ ...p, odometer: undefined, form: undefined }));
            }}
            error={errors.odometer}
            hint={`Odometer kendaraan saat ini: ${formatKm(currentOdometer)}`}
            required
            className="font-mono"
          />
        </div>

        <Select
          label="Jenis servis"
          id="svc-type"
          name="serviceType"
          value={serviceType}
          onChange={(e) => setServiceType(e.target.value as ServiceType)}
        >
          {SERVICE_TYPES.map((t) => (
            <option key={t} value={t}>
              {SERVICE_TYPE_LABELS[t]}
            </option>
          ))}
        </Select>

        <Textarea
          label="Deskripsi pekerjaan"
          id="svc-desc"
          name="description"
          rows={3}
          maxLength={500}
          placeholder="Contoh: Servis berkala 40.000 km — ganti oli mesin, filter oli, cek rem & ban"
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            setErrors((p) => ({ ...p, description: undefined }));
          }}
          error={errors.description}
          required
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Bengkel / rekanan (opsional)"
            id="svc-workshop"
            name="workshop"
            placeholder="Contoh: Auto2000 Cempaka Putih"
            maxLength={80}
            value={workshop}
            onChange={(e) => setWorkshop(e.target.value)}
          />
          <Input
            label="Biaya (Rp, opsional)"
            id="svc-cost"
            name="cost"
            type="number"
            inputMode="numeric"
            min={0}
            step={1000}
            placeholder="0"
            value={cost}
            onChange={(e) => {
              setCost(e.target.value);
              setErrors((p) => ({ ...p, cost: undefined }));
            }}
            error={errors.cost}
          />
        </div>

        {preview && (
          <div className="rounded-xl border border-pine-200/70 bg-pine-50/60 px-4 py-3.5">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-pine-700">
              <CalendarClock className="h-3.5 w-3.5" />
              Pratinjau setelah disimpan
            </p>
            {preview.updatesSchedule ? (
              <div className="mt-2 space-y-1 text-[13px] leading-relaxed text-pine-950">
                <p>
                  Jadwal servis berikutnya: <strong>{formatDate(preview.nextDate)}</strong> atau{" "}
                  <strong>{formatKm(preview.nextOdometer)}</strong>
                </p>
                <p className="text-xs text-muted">
                  Dihitung dari interval {formatNumber(serviceIntervalKm)} km / {serviceIntervalMonths} bulan.
                  {preview.advancesOdometer && (
                    <>
                      {" "}
                      Odometer kendaraan akan naik otomatis ke <strong>{formatKm(Math.round(odoNumber))}</strong>.
                    </>
                  )}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-[13px] leading-relaxed text-pine-950">
                Tanggal servis lebih awal dari servis terakhir ({formatDate(lastServiceDate)}), sehingga jadwal servis
                berikutnya tidak berubah. Catatan tetap tersimpan sebagai riwayat.
              </p>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}
