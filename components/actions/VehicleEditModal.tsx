"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, CarFront, Save } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AlertBanner, Input, Select, Textarea } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, errorField, errorMessage } from "@/lib/client";
import { addMonths, canonicalPlate, formatKm, PLATE_REGEX, todayStr } from "@/lib/format";
import { VEHICLE_STATUS_LABELS, VEHICLE_TYPE_LABELS } from "@/lib/labels";
import type {
  Branch,
  OwnershipType,
  SessionUser,
  VehicleDetail,
  VehicleStatus,
  VehicleType,
} from "@/lib/types";

const VEHICLE_TYPES: VehicleType[] = ["CAR", "MOTORCYCLE", "VAN", "TRUCK"];
const STATUSES: VehicleStatus[] = ["ACTIVE", "IN_SERVICE", "INACTIVE"];

type FieldKey =
  | "plateNumber"
  | "brand"
  | "model"
  | "year"
  | "assignedUserName"
  | "assignedUserPhone"
  | "assignedUserEmail"
  | "branchId"
  | "serviceIntervalKm"
  | "serviceIntervalMonths"
  | "nextServiceOdometer"
  | "nextServiceDate"
  | "form";

const EDITABLE_FIELDS: FieldKey[] = [
  "plateNumber",
  "brand",
  "model",
  "year",
  "assignedUserName",
  "assignedUserPhone",
  "assignedUserEmail",
  "branchId",
  "serviceIntervalKm",
  "serviceIntervalMonths",
  "nextServiceOdometer",
  "nextServiceDate",
];

export function VehicleEditModal({
  open,
  onClose,
  vehicle,
  branches,
  user,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  vehicle: VehicleDetail;
  branches: Branch[];
  user: SessionUser;
  onSaved?: () => void;
}) {
  const toast = useToast();
  const [plateNumber, setPlateNumber] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [variant, setVariant] = useState("");
  const [year, setYear] = useState("");
  const [color, setColor] = useState("");
  const [vendorService, setVendorService] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("CAR");
  const [ownershipType, setOwnershipType] = useState<OwnershipType>("OPERATIONAL");
  const [branchId, setBranchId] = useState("");
  const [assignedUserName, setAssignedUserName] = useState("");
  const [assignedUserPhone, setAssignedUserPhone] = useState("");
  const [assignedUserEmail, setAssignedUserEmail] = useState("");
  const [status, setStatus] = useState<VehicleStatus>("ACTIVE");
  const [serviceIntervalKm, setServiceIntervalKm] = useState("");
  const [serviceIntervalMonths, setServiceIntervalMonths] = useState("");
  const [nextServiceOdometer, setNextServiceOdometer] = useState("");
  const [nextServiceDate, setNextServiceDate] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [saving, setSaving] = useState(false);

  const lockOwnership = user.role === "GATE";
  const lockBranch = user.role === "GATE" || user.role === "BRANCH_ADMIN";

  useEffect(() => {
    if (!open) return;
    setPlateNumber(vehicle.plateNumber);
    setBrand(vehicle.brand);
    setModel(vehicle.model);
    setVariant(vehicle.variant ?? "");
    setYear(vehicle.year === null ? "" : String(vehicle.year));
    setColor(vehicle.color ?? "");
    setVendorService(vehicle.vendorService ?? "");
    setVehicleType(vehicle.vehicleType);
    setOwnershipType(vehicle.ownershipType);
    setBranchId(String(vehicle.branchId));
    setAssignedUserName(vehicle.assignedUserName);
    setAssignedUserPhone(vehicle.assignedUserPhone ?? "");
    setAssignedUserEmail(vehicle.assignedUserEmail ?? "");
    setStatus(vehicle.status);
    setServiceIntervalKm(String(vehicle.serviceIntervalKm));
    setServiceIntervalMonths(String(vehicle.serviceIntervalMonths));
    setNextServiceOdometer(String(vehicle.nextServiceOdometer ?? vehicle.currentOdometer + vehicle.serviceIntervalKm));
    setNextServiceDate(
      vehicle.nextServiceDate ?? addMonths(vehicle.lastServiceDate ?? todayStr(), vehicle.serviceIntervalMonths),
    );
    setNotes(vehicle.notes ?? "");
    setErrors({});
    setSaving(false);
  }, [open, vehicle]);

  const branchOptions = useMemo(
    () => (lockBranch ? branches.filter((b) => b.id === vehicle.branchId) : branches),
    [branches, lockBranch, vehicle.branchId],
  );

  function clearError(key: FieldKey) {
    setErrors((p) => ({ ...p, [key]: undefined, form: undefined }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const next: Partial<Record<FieldKey, string>> = {};
    const plate = canonicalPlate(plateNumber);
    if (!PLATE_REGEX.test(plate)) next.plateNumber = "Format nomor polisi tidak valid. Contoh: B 1284 KZJ.";
    if (brand.trim().length < 2) next.brand = "Merek minimal 2 karakter.";
    if (model.trim().length < 1) next.model = "Model wajib diisi.";
    const yearTrim = year.trim();
    const yearNum = yearTrim === "" ? null : Number(yearTrim);
    const maxYear = new Date().getFullYear() + 1;
    if (yearNum !== null && (!Number.isInteger(yearNum) || yearNum < 1980 || yearNum > maxYear)) {
      next.year = `Tahun harus antara 1980 dan ${maxYear}.`;
    }
    if (assignedUserName.trim().length < 2) next.assignedUserName = "Nama pengguna wajib diisi.";
    const emailTrim = assignedUserEmail.trim();
    if (emailTrim !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) next.assignedUserEmail = "Format email tidak valid.";
    const phoneTrim = assignedUserPhone.trim();
    if (phoneTrim !== "" && !/^[0-9+\-\s()]{6,24}$/.test(phoneTrim)) next.assignedUserPhone = "Nomor telepon tidak valid.";
    const intKm = Number(serviceIntervalKm);
    if (!Number.isInteger(intKm) || intKm < 1000 || intKm > 50000) next.serviceIntervalKm = "Interval servis 1.000–50.000 km.";
    const intMonths = Number(serviceIntervalMonths);
    if (!Number.isInteger(intMonths) || intMonths < 1 || intMonths > 36) next.serviceIntervalMonths = "Interval bulan 1–36.";
    const nextOdo = Number(nextServiceOdometer);
    if (!Number.isInteger(nextOdo) || nextOdo < vehicle.currentOdometer) {
      next.nextServiceOdometer = `Target servis tidak boleh lebih kecil dari odometer saat ini (${formatKm(vehicle.currentOdometer)}).`;
    }
    if (!nextServiceDate) next.nextServiceDate = "Tanggal servis berikutnya wajib diisi.";
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      await apiRequest(`/api/vehicles/${vehicle.id}`, {
        method: "PATCH",
        body: {
          plateNumber: plate,
          brand: brand.trim(),
          model: model.trim(),
          variant: variant.trim() === "" ? null : variant.trim(),
          year: yearNum,
          color: color.trim() === "" ? null : color.trim(),
          vendorService: vendorService.trim() === "" ? null : vendorService.trim(),
          vehicleType,
          ownershipType,
          branchId: Number(branchId),
          assignedUserName: assignedUserName.trim(),
          assignedUserPhone: phoneTrim === "" ? null : phoneTrim,
          assignedUserEmail: emailTrim === "" ? null : emailTrim,
          status,
          serviceIntervalKm: intKm,
          serviceIntervalMonths: intMonths,
          nextServiceOdometer: nextOdo,
          nextServiceDate,
          notes: notes.trim() === "" ? null : notes.trim(),
        },
      });
      toast.success("Data kendaraan diperbarui", `${plate} · perubahan tersimpan dan tercatat di audit log.`);
      onSaved?.();
      onClose();
    } catch (error) {
      const field = errorField(error);
      const message = errorMessage(error);
      // Map server-side field errors onto the matching input; anything else becomes a form-level banner.
      if (field && (EDITABLE_FIELDS as string[]).includes(field)) {
        setErrors((p) => ({ ...p, [field as FieldKey]: message }));
      } else {
        setErrors((p) => ({ ...p, form: message }));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit Kendaraan"
      description={`${vehicle.plateNumber} · perbarui informasi kendaraan, penanggung jawab, atau jadwal servis.`}
      icon={<CarFront className="h-5 w-5" />}
      dismissible={!saving}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button type="submit" form="vehicle-edit-form" loading={saving}>
            <Save className="h-4 w-4" />
            Simpan Perubahan
          </Button>
        </>
      }
    >
      <form id="vehicle-edit-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        {errors.form && <AlertBanner tone="danger" icon={<AlertTriangle className="h-4 w-4" />} title={errors.form} />}

        <section>
          <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-pine-600">Identitas Kendaraan</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              label="Nomor polisi"
              id="ve-plate"
              value={plateNumber}
              onChange={(e) => {
                setPlateNumber(e.target.value.toUpperCase());
                clearError("plateNumber");
              }}
              onBlur={() => setPlateNumber((v) => canonicalPlate(v))}
              error={errors.plateNumber}
              className="font-mono uppercase tracking-wider"
              required
            />
            <Input
              label="Merek"
              id="ve-brand"
              value={brand}
              onChange={(e) => {
                setBrand(e.target.value);
                clearError("brand");
              }}
              error={errors.brand}
              required
            />
            <Input
              label="Model"
              id="ve-model"
              value={model}
              onChange={(e) => {
                setModel(e.target.value);
                clearError("model");
              }}
              error={errors.model}
              required
            />
            <Input label="Varian" id="ve-variant" value={variant} onChange={(e) => setVariant(e.target.value)} />
            <Input
              label="Tahun"
              id="ve-year"
              type="number"
              min={1980}
              max={new Date().getFullYear() + 1}
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                clearError("year");
              }}
              error={errors.year}
            />
            <Input label="Warna" id="ve-color" value={color} onChange={(e) => setColor(e.target.value)} />
            <Input
              label="Vendor servis"
              id="ve-vendor"
              placeholder="Contoh: Nasmoco Janti"
              value={vendorService}
              onChange={(e) => setVendorService(e.target.value)}
            />
            <Select
              label="Jenis kendaraan"
              id="ve-type"
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value as VehicleType)}
            >
              {VEHICLE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {VEHICLE_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
            <Select
              label="Kategori kepemilikan"
              id="ve-ownership"
              value={ownershipType}
              onChange={(e) => setOwnershipType(e.target.value as OwnershipType)}
              disabled={lockOwnership}
              hint={lockOwnership ? "Security Gate hanya mengelola kendaraan operasional." : undefined}
            >
              <option value="OPERATIONAL">Operasional</option>
              <option value="LOGISTIC">Logistik</option>
              <option value="PERSONAL">Pribadi</option>
            </Select>
            <Select
              label="Cabang"
              id="ve-branch"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              disabled={lockBranch}
              hint={lockBranch ? "Sesuai cakupan cabang akun Anda." : undefined}
            >
              {branchOptions.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </Select>
            <Select
              label="Status unit"
              id="ve-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as VehicleStatus)}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {VEHICLE_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-pine-600">Pengguna / Penanggung Jawab</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              label="Nama pengguna"
              id="ve-user"
              value={assignedUserName}
              onChange={(e) => {
                setAssignedUserName(e.target.value);
                clearError("assignedUserName");
              }}
              error={errors.assignedUserName}
              required
            />
            <Input
              label="Nomor telepon"
              id="ve-phone"
              value={assignedUserPhone}
              placeholder="08xxxxxxxxxx"
              onChange={(e) => {
                setAssignedUserPhone(e.target.value);
                clearError("assignedUserPhone");
              }}
              error={errors.assignedUserPhone}
            />
            <Input
              label="Email pengguna"
              id="ve-email"
              type="email"
              value={assignedUserEmail}
              placeholder="nama@perusahaan.id"
              onChange={(e) => {
                setAssignedUserEmail(e.target.value);
                clearError("assignedUserEmail");
              }}
              error={errors.assignedUserEmail}
            />
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-pine-600">Jadwal Servis</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              label="Interval (km)"
              id="ve-int-km"
              type="number"
              min={1000}
              max={50000}
              step={500}
              value={serviceIntervalKm}
              onChange={(e) => {
                setServiceIntervalKm(e.target.value);
                clearError("serviceIntervalKm");
              }}
              error={errors.serviceIntervalKm}
              required
            />
            <Input
              label="Interval (bulan)"
              id="ve-int-months"
              type="number"
              min={1}
              max={36}
              value={serviceIntervalMonths}
              onChange={(e) => {
                setServiceIntervalMonths(e.target.value);
                clearError("serviceIntervalMonths");
              }}
              error={errors.serviceIntervalMonths}
              required
            />
            <Input
              label="Target servis berikutnya (km)"
              id="ve-next-odo"
              type="number"
              min={vehicle.currentOdometer}
              step={100}
              value={nextServiceOdometer}
              onChange={(e) => {
                setNextServiceOdometer(e.target.value);
                clearError("nextServiceOdometer");
              }}
              error={errors.nextServiceOdometer}
              className="font-mono"
              required
            />
            <Input
              label="Tanggal servis berikutnya"
              id="ve-next-date"
              type="date"
              value={nextServiceDate}
              onChange={(e) => {
                setNextServiceDate(e.target.value);
                clearError("nextServiceDate");
              }}
              error={errors.nextServiceDate}
              required
            />
          </div>
          <p className="field-hint">
            Odometer saat ini {formatKm(vehicle.currentOdometer)}. Mengubah jadwal manual akan tercatat di audit log.
          </p>
        </section>

        <Textarea label="Catatan" id="ve-notes" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </form>
    </Modal>
  );
}
