"use client";

import { useEffect, useState, type FormEvent } from "react";
import clsx from "clsx";
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, DoorOpen } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AlertBanner, Input, Textarea } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, errorMessage } from "@/lib/client";
import { formatKm, formatNumber } from "@/lib/format";
import type { GateDirection, GateLogView } from "@/lib/types";

export function GateLogModal({
  open,
  onClose,
  vehicleId,
  plateNumber,
  assignedUserName,
  currentOdometer,
  latestGateLog,
  source = "QR_SCAN",
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  vehicleId: number;
  plateNumber: string;
  assignedUserName: string;
  currentOdometer: number;
  latestGateLog?: GateLogView | null;
  source?: "MANUAL" | "QR_SCAN";
  onSaved?: () => void;
}) {
  const toast = useToast();
  const [direction, setDirection] = useState<GateDirection>("OUT");
  const [driverName, setDriverName] = useState("");
  const [destination, setDestination] = useState("");
  const [odometer, setOdometer] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<{ driverName?: string; odometer?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const defaultDir: GateDirection = latestGateLog?.direction === "OUT" ? "IN" : "OUT";
    setDirection(defaultDir);
    setDriverName(
      defaultDir === "IN" && latestGateLog?.driverName
        ? latestGateLog.driverName
        : assignedUserName !== "Operational" && assignedUserName !== "Logistic"
          ? assignedUserName
          : "",
    );
    setDestination(defaultDir === "IN" && latestGateLog?.destination ? latestGateLog.destination : "");
    setOdometer(String(currentOdometer));
    setNotes("");
    setErrors({});
    setSaving(false);
  }, [open, currentOdometer, assignedUserName, latestGateLog]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;

    const nextErrors: { driverName?: string; odometer?: string } = {};
    if (driverName.trim().length < 2) {
      nextErrors.driverName = "Nama pengemudi wajib diisi (minimal 2 karakter).";
    }
    const odoNum = Number(odometer);
    if (odometer.trim() === "" || !Number.isInteger(odoNum) || odoNum < 0) {
      nextErrors.odometer = "Masukkan angka odometer yang valid.";
    } else if (odoNum < currentOdometer) {
      nextErrors.odometer = `Odometer tidak boleh lebih kecil dari ${formatKm(currentOdometer)}.`;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      await apiRequest(`/api/vehicles/${vehicleId}/gate-logs`, {
        method: "POST",
        body: {
          direction,
          driverName: driverName.trim(),
          destination: destination.trim() === "" ? null : destination.trim(),
          odometer: odoNum,
          notes: notes.trim() === "" ? null : notes.trim(),
          source,
        },
      });
      toast.success(
        `Gate ${direction === "OUT" ? "Keluar" : "Masuk"} tercatat`,
        `${plateNumber} · ${driverName.trim()} (${formatNumber(odoNum)} km)`,
      );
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
      title="Catat Keluar / Masuk Gerbang"
      description={`${plateNumber} · Odometer terakhir ${formatKm(currentOdometer)}.`}
      icon={<DoorOpen className="h-5 w-5" />}
      dismissible={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button type="submit" form="gate-log-form" loading={saving}>
            Simpan Log Gerbang
          </Button>
        </>
      }
    >
      <form id="gate-log-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {errors.form && <AlertBanner tone="danger" icon={<AlertTriangle className="h-4 w-4" />} title={errors.form} />}

        <div>
          <span className="field-label">Status Pergerakan</span>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { value: "OUT" as GateDirection, label: "Keluar (Check-out)", desc: "Unit meninggalkan area", icon: ArrowUpRight },
                { value: "IN" as GateDirection, label: "Masuk (Check-in)", desc: "Unit kembali ke pool", icon: ArrowDownLeft },
              ]
            ).map((opt) => {
              const active = direction === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDirection(opt.value)}
                  className={clsx(
                    "flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition",
                    active
                      ? "border-pine-800 bg-pine-50/80 ring-2 ring-pine-700/15"
                      : "border-line bg-white hover:border-pine-200",
                  )}
                >
                  <span
                    className={clsx(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                      active ? "bg-pine-900 text-lime-accent" : "bg-[#f4f7f2] text-pine-700",
                    )}
                  >
                    <opt.icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-bold text-pine-950">{opt.label}</span>
                    <span className="block truncate text-[11px] text-muted">{opt.desc}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <Input
          label="Nama pengemudi / pembawa unit"
          id="gate-driver"
          placeholder="Nama pengemudi"
          value={driverName}
          onChange={(e) => {
            setDriverName(e.target.value);
            setErrors((p) => ({ ...p, driverName: undefined, form: undefined }));
          }}
          error={errors.driverName}
          required
          autoFocus
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Odometer saat ini (km)"
            id="gate-odo"
            type="number"
            min={currentOdometer}
            value={odometer}
            onChange={(e) => {
              setOdometer(e.target.value);
              setErrors((p) => ({ ...p, odometer: undefined, form: undefined }));
            }}
            error={errors.odometer}
            className="font-mono"
            required
          />
          <Input
            label="Tujuan / keperluan (opsional)"
            id="gate-dest"
            placeholder="Contoh: Kirim barang ke Cikupa"
            maxLength={120}
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
          />
        </div>

        <Textarea
          label="Catatan (opsional)"
          id="gate-notes"
          rows={2}
          maxLength={200}
          placeholder="Kondisi singkat atau keterangan tambahan"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>
    </Modal>
  );
}
