"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  CircleDashed,
  Download,
  FileCheck2,
  FileText,
  Gauge,
  Info,
  Loader2,
  Lock,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Truck,
  User,
  UserRound,
  Users,
  Wrench,
} from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { OwnershipBadge, Pill, Plate } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { AlertBanner, Input, Select, Textarea } from "@/components/ui/Form";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, errorField, errorMessage } from "@/lib/client";
import {
  addMonths,
  canonicalPlate,
  formatDate,
  formatKm,
  formatNumber,
  PLATE_REGEX,
  todayStr,
} from "@/lib/format";
import { OWNERSHIP_LABELS, VEHICLE_STATUS_LABELS, VEHICLE_TYPE_LABELS } from "@/lib/labels";
import type {
  Branch,
  DocType,
  OwnershipType,
  SessionUser,
  VehicleStatus,
  VehicleType,
} from "@/lib/types";

const VEHICLE_TYPES: VehicleType[] = ["CAR", "MOTORCYCLE", "VAN", "TRUCK"];
const STATUSES: VehicleStatus[] = ["ACTIVE", "IN_SERVICE", "INACTIVE"];
const OPTIONAL_DOCS: { key: OptionalDocKey; type: DocType; title: string; desc: string }[] = [
  { key: "TAX", type: "TAX", title: "Pajak Kendaraan", desc: "Masa berlaku pajak tahunan / lima tahunan." },
  { key: "INSURANCE", type: "INSURANCE", title: "Asuransi", desc: "Polis asuransi kendaraan (all risk / TLO)." },
  { key: "KIR", type: "KIR", title: "Uji Kir", desc: "Uji berkala untuk kendaraan angkutan / niaga." },
];

type OptionalDocKey = "TAX" | "INSURANCE" | "KIR";
type DocKey = "STNK" | OptionalDocKey;

interface DocState {
  enabled: boolean;
  number: string;
  expiryDate: string;
  reminderDays: string;
}

type DocsState = Record<DocKey, DocState>;

interface FormState {
  plateNumber: string;
  brand: string;
  model: string;
  variant: string;
  year: string;
  color: string;
  vendorService: string;
  vehicleType: VehicleType;
  ownershipType: OwnershipType;
  branchId: string;
  assignedUserName: string;
  assignedUserPhone: string;
  assignedUserEmail: string;
  status: VehicleStatus;
  currentOdometer: string;
  serviceIntervalKm: string;
  serviceIntervalMonths: string;
  nextServiceOdometer: string;
  nextServiceDate: string;
  notes: string;
}

interface PlateCheck {
  status: "idle" | "checking" | "available" | "duplicate" | "invalid" | "error";
  message?: string;
  existing?: { plateNumber: string; brand: string; model: string; branchName: string } | null;
}

interface RegisterResult {
  id: number;
  qrToken: string;
  plateNumber: string;
}

const STEPS = [
  { n: 1, title: "Informasi Kendaraan", desc: "Identitas, penempatan & jadwal servis" },
  { n: 2, title: "Verifikasi & Dokumen", desc: "Cek duplikat plat & kelengkapan STNK" },
  { n: 3, title: "QR Code Terbit", desc: "Label passport siap dicetak" },
] as const;

function defaultDocs(): DocsState {
  return {
    STNK: { enabled: true, number: "", expiryDate: "", reminderDays: "30" },
    TAX: { enabled: false, number: "", expiryDate: "", reminderDays: "30" },
    INSURANCE: { enabled: false, number: "", expiryDate: "", reminderDays: "30" },
    KIR: { enabled: false, number: "", expiryDate: "", reminderDays: "30" },
  };
}

export function NewVehicleClient({ user, branches }: { user: SessionUser; branches: Branch[] }) {
  const router = useRouter();
  const toast = useToast();
  const today = todayStr();

  const makeInitialForm = useCallback((): FormState => {
    return {
      plateNumber: "",
      brand: "",
      model: "",
      variant: "",
      year: today.slice(0, 4),
      color: "",
      vendorService: "",
      vehicleType: "CAR",
      ownershipType: "OPERATIONAL",
      branchId: user.branchId !== null ? String(user.branchId) : String(branches[0]?.id ?? ""),
      assignedUserName: "",
      assignedUserPhone: "",
      assignedUserEmail: "",
      status: "ACTIVE",
      currentOdometer: "",
      serviceIntervalKm: "5000",
      serviceIntervalMonths: "6",
      nextServiceOdometer: "",
      nextServiceDate: "",
      notes: "",
    };
  }, [today, user.branchId, branches]);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState<FormState>(makeInitialForm);
  const [docs, setDocs] = useState<DocsState>(defaultDocs);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [plateCheck, setPlateCheck] = useState<PlateCheck>({ status: "idle" });
  const [registering, setRegistering] = useState(false);
  const [result, setResult] = useState<RegisterResult | null>(null);
  const [qrUrl, setQrUrl] = useState<string>("");
  const checkSeq = useRef(0);
  const topRef = useRef<HTMLDivElement>(null);

  const lockBranch = user.role === "GATE" || user.role === "BRANCH_ADMIN";
  const lockOwnership = user.role === "GATE";
  const branchOptions = useMemo(
    () => (lockBranch && user.branchId !== null ? branches.filter((b) => b.id === user.branchId) : branches),
    [branches, lockBranch, user.branchId],
  );

  // Auto-suggested next-service values until the user edits them manually.
  const [odoTouched, setOdoTouched] = useState(false);
  const [dateTouched, setDateTouched] = useState(false);

  const currentOdoNumber = form.currentOdometer.trim() === "" ? NaN : Number(form.currentOdometer);
  const intervalKmNumber = form.serviceIntervalKm.trim() === "" ? NaN : Number(form.serviceIntervalKm);
  const intervalMonthsNumber = form.serviceIntervalMonths.trim() === "" ? NaN : Number(form.serviceIntervalMonths);

  const suggestedNextOdometer =
    Number.isFinite(currentOdoNumber) && Number.isFinite(intervalKmNumber)
      ? String(Math.round(currentOdoNumber + intervalKmNumber))
      : "";
  const suggestedNextDate = Number.isFinite(intervalMonthsNumber) && intervalMonthsNumber >= 1
    ? addMonths(today, Math.round(intervalMonthsNumber))
    : "";
  const nextOdometerValue = odoTouched ? form.nextServiceOdometer : suggestedNextOdometer;
  const nextDateValue = dateTouched ? form.nextServiceDate : suggestedNextDate;

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
  }

  function updateDoc(key: DocKey, patch: Partial<DocState>) {
    setDocs((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
    if (patch.number !== undefined) clearDocErrors(key, "number");
    if (patch.expiryDate !== undefined) clearDocErrors(key, "expiryDate");
    if (patch.reminderDays !== undefined) clearDocErrors(key, "reminderDays");
  }

  function clearDocErrors(key: DocKey, field: "number" | "expiryDate" | "reminderDays") {
    const errKey = `doc.${key}.${field}`;
    setErrors((prev) => {
      if (!(errKey in prev)) return prev;
      const next = { ...prev };
      delete next[errKey];
      return next;
    });
  }

  const scrollTop = () => {
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // ---------------------------------------------------------------------------
  // Step 1 validation
  // ---------------------------------------------------------------------------
  function validateStep1(): Record<string, string> {
    const e: Record<string, string> = {};
    const plate = canonicalPlate(form.plateNumber);
    if (!plate) e.plateNumber = "Nomor polisi wajib diisi.";
    else if (!PLATE_REGEX.test(plate)) e.plateNumber = "Format nomor polisi tidak valid. Contoh: B 1284 KZJ.";
    if (form.brand.trim().length < 2) e.brand = "Merek minimal 2 karakter.";
    if (form.model.trim().length < 1) e.model = "Model wajib diisi.";
    const yearNum = Number(form.year);
    const maxYear = new Date().getFullYear() + 1;
    if (!Number.isInteger(yearNum) || yearNum < 1980 || yearNum > maxYear) {
      e.year = `Tahun harus antara 1980 dan ${maxYear}.`;
    }
    if (!form.branchId) e.branchId = "Cabang wajib dipilih.";
    if (form.assignedUserName.trim().length < 2) e.assignedUserName = "Nama pengguna/pengemudi wajib diisi.";
    const email = form.assignedUserEmail.trim();
    if (email !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.assignedUserEmail = "Format email tidak valid.";
    const phone = form.assignedUserPhone.trim();
    if (phone !== "" && !/^[0-9+\-\s()]{6,24}$/.test(phone)) e.assignedUserPhone = "Nomor telepon tidak valid (6–24 digit).";

    if (!Number.isInteger(currentOdoNumber) || currentOdoNumber < 0) {
      e.currentOdometer = "Odometer awal wajib diisi (angka bulat ≥ 0).";
    }
    if (!Number.isInteger(intervalKmNumber) || intervalKmNumber < 1000 || intervalKmNumber > 50000) {
      e.serviceIntervalKm = "Interval servis 1.000–50.000 km.";
    }
    if (!Number.isInteger(intervalMonthsNumber) || intervalMonthsNumber < 1 || intervalMonthsNumber > 36) {
      e.serviceIntervalMonths = "Interval bulan 1–36.";
    }
    const nextOdo = Number(nextOdometerValue);
    if (nextOdometerValue.trim() === "" || !Number.isInteger(nextOdo) || nextOdo < 0) {
      e.nextServiceOdometer = "Target odometer servis berikutnya wajib diisi.";
    } else if (Number.isFinite(currentOdoNumber) && nextOdo < currentOdoNumber) {
      e.nextServiceOdometer = "Target servis tidak boleh lebih kecil dari odometer saat ini.";
    }
    if (!nextDateValue) e.nextServiceDate = "Tanggal servis berikutnya wajib diisi.";
    return e;
  }

  function goToStep2() {
    const e = validateStep1();
    if (Object.keys(e).length > 0) {
      setErrors((prev) => ({ ...prev, ...e }));
      toast.error("Periksa kembali data kendaraan", "Beberapa kolom wajib belum valid. Ikuti petunjuk berwarna merah.");
      return;
    }
    // Canonicalize plate before verification.
    setForm((prev) => ({ ...prev, plateNumber: canonicalPlate(prev.plateNumber) }));
    setErrors((prev) => {
      const next = { ...prev };
      for (const k of ["plateNumber", "brand", "model", "year", "branchId", "assignedUserName", "assignedUserEmail", "assignedUserPhone", "currentOdometer", "serviceIntervalKm", "serviceIntervalMonths", "nextServiceOdometer", "nextServiceDate"]) {
        delete next[k];
      }
      return next;
    });
    setPlateCheck({ status: "checking" });
    setStep(2);
    scrollTop();
  }

  // ---------------------------------------------------------------------------
  // Duplicate plate verification (step 2)
  // ---------------------------------------------------------------------------
  const runPlateCheck = useCallback(async (rawPlate: string) => {
    const seq = ++checkSeq.current;
    const plate = canonicalPlate(rawPlate);
    if (!PLATE_REGEX.test(plate)) {
      setPlateCheck({ status: "invalid", message: "Format nomor polisi belum valid. Contoh: B 1284 KZJ." });
      return;
    }
    setPlateCheck({ status: "checking" });
    try {
      const res = await apiRequest<{
        available: boolean;
        valid: boolean;
        plate: string;
        existing: { plateNumber: string; brand: string; model: string; branchName: string } | null;
        message: string;
      }>(`/api/vehicles/check?plate=${encodeURIComponent(plate)}`);
      if (seq !== checkSeq.current) return;
      if (!res.valid) {
        setPlateCheck({ status: "invalid", message: res.message });
      } else if (res.available) {
        setPlateCheck({ status: "available", message: "Nomor polisi belum terdaftar dan siap digunakan." });
      } else {
        setPlateCheck({ status: "duplicate", message: res.message, existing: res.existing });
      }
    } catch (error) {
      if (seq !== checkSeq.current) return;
      setPlateCheck({ status: "error", message: errorMessage(error) });
    }
  }, []);

  // Run check whenever step 2 opens with the canonical plate.
  const canonicalInputPlate = canonicalPlate(form.plateNumber);
  useEffect(() => {
    if (step !== 2) return;
    void runPlateCheck(canonicalInputPlate);
  }, [step, canonicalInputPlate, runPlateCheck]);

  // ---------------------------------------------------------------------------
  // Documents validation
  // ---------------------------------------------------------------------------
  function validateDocs(includeStnk: boolean): Record<string, string> {
    const e: Record<string, string> = {};
    const checkDoc = (key: DocKey, requiredNumber: boolean) => {
      const d = docs[key];
      const label = key === "STNK" ? "STNK" : key === "TAX" ? "Pajak" : key === "INSURANCE" ? "Asuransi" : "Uji Kir";
      const minLen = key === "STNK" ? 5 : 3;
      if (requiredNumber && d.number.trim().length < minLen) {
        e[`doc.${key}.number`] = `Nomor ${label} wajib diisi (minimal ${minLen} karakter).`;
      } else if (d.number.trim() !== "" && d.number.trim().length < 3) {
        e[`doc.${key}.number`] = `Nomor ${label} minimal 3 karakter.`;
      }
      if (!d.expiryDate) {
        e[`doc.${key}.expiryDate`] = `Tanggal berlaku ${label} wajib diisi.`;
      }
      const rem = Number(d.reminderDays);
      if (d.reminderDays.trim() === "" || !Number.isInteger(rem) || rem < 0 || rem > 365) {
        e[`doc.${key}.reminderDays`] = "Pengingat 0–365 hari.";
      }
    };
    if (includeStnk) checkDoc("STNK", true);
    for (const o of OPTIONAL_DOCS) {
      if (docs[o.key].enabled) checkDoc(o.key, true);
    }
    return e;
  }

  function goToStep1() {
    setStep(1);
    scrollTop();
  }

  // ---------------------------------------------------------------------------
  // Register
  // ---------------------------------------------------------------------------
  async function handleRegister() {
    if (registering) return;
    const step1Errors = validateStep1();
    if (Object.keys(step1Errors).length > 0) {
      setErrors(step1Errors);
      setStep(1);
      toast.error("Data kendaraan belum lengkap", "Perbaiki kolom yang ditandai lalu lanjutkan verifikasi kembali.");
      scrollTop();
      return;
    }
    if (plateCheck.status !== "available") {
      toast.error("Verifikasi nomor polisi belum lolos", "Pastikan nomor polisi valid dan tidak duplikat sebelum registrasi.");
      void runPlateCheck(form.plateNumber);
      return;
    }
    const docErrors = validateDocs(true);
    if (Object.keys(docErrors).length > 0) {
      setErrors((prev) => ({ ...prev, ...docErrors }));
      toast.error("Dokumen belum lengkap", "STNK wajib diisi. Periksa juga dokumen tambahan yang diaktifkan.");
      return;
    }

    const plate = canonicalPlate(form.plateNumber);
    const nextOdo = Number(nextOdometerValue);
    const documents = [
      {
        type: "STNK" as DocType,
        documentNumber: docs.STNK.number.trim(),
        expiryDate: docs.STNK.expiryDate,
        reminderDays: Math.round(Number(docs.STNK.reminderDays)),
        notes: null,
      },
      ...OPTIONAL_DOCS.filter((o) => docs[o.key].enabled).map((o) => ({
        type: o.type,
        documentNumber: docs[o.key].number.trim(),
        expiryDate: docs[o.key].expiryDate,
        reminderDays: Math.round(Number(docs[o.key].reminderDays)),
        notes: null,
      })),
    ];

    setRegistering(true);
    try {
      const res = await apiRequest<RegisterResult>("/api/vehicles", {
        method: "POST",
        body: {
          plateNumber: plate,
          brand: form.brand.trim(),
          model: form.model.trim(),
          variant: form.variant.trim() === "" ? null : form.variant.trim(),
          year: form.year.trim() === "" ? null : Number(form.year),
          color: form.color.trim() === "" ? null : form.color.trim(),
          vendorService: form.vendorService.trim() === "" ? null : form.vendorService.trim(),
          vehicleType: form.vehicleType,
          ownershipType: form.ownershipType,
          branchId: Number(form.branchId),
          assignedUserName: form.assignedUserName.trim(),
          assignedUserPhone: form.assignedUserPhone.trim() === "" ? null : form.assignedUserPhone.trim(),
          assignedUserEmail: form.assignedUserEmail.trim() === "" ? null : form.assignedUserEmail.trim(),
          status: form.status,
          serviceIntervalKm: Number(form.serviceIntervalKm),
          serviceIntervalMonths: Number(form.serviceIntervalMonths),
          currentOdometer: Number(form.currentOdometer),
          nextServiceOdometer: nextOdo,
          nextServiceDate: nextDateValue,
          notes: form.notes.trim() === "" ? null : form.notes.trim(),
          documents,
        },
      });
      setResult({ id: res.id, qrToken: res.qrToken, plateNumber: res.plateNumber });
      setQrUrl("");
      setStep(3);
      setRegistering(false);
      scrollTop();
      toast.success("Kendaraan berhasil diregistrasi", `${res.plateNumber} · QR Vehicle Passport berhasil dibuat.`);
    } catch (error) {
      setRegistering(false);
      const field = errorField(error);
      const message = errorMessage(error);
      if (field === "plateNumber") {
        setPlateCheck({ status: "duplicate", message });
        toast.error("Nomor polisi sudah terdaftar", message);
      } else if (field && field.startsWith("documents")) {
        setStep(2);
        const docKey = field.split(".")[1];
        const sub = field.split(".")[2];
        const mapped = docKey === "STNK" ? "doc.STNK.number" : `doc.${docKey}.${sub ?? "number"}`;
        setErrors((prev) => ({ ...prev, [mapped]: message }));
        toast.error("Dokumen belum lengkap", message);
      } else if (field && ["brand", "model", "year", "branchId", "assignedUserName", "assignedUserEmail", "assignedUserPhone", "serviceIntervalKm", "serviceIntervalMonths", "nextServiceOdometer", "nextServiceDate"].includes(field)) {
        setErrors((prev) => ({ ...prev, [field]: message }));
        setStep(1);
        toast.error("Data kendaraan perlu diperbaiki", message);
      } else {
        toast.error("Registrasi gagal", message);
      }
    }
  }

  // Fetch QR URL once registered.
  useEffect(() => {
    if (step !== 3 || !result) return;
    let cancelled = false;
    apiRequest<{ url: string }>(`/api/vehicles/${result.id}/qr?format=json`)
      .then((res) => {
        if (!cancelled) setQrUrl(res.url);
      })
      .catch(() => {
        if (!cancelled) setQrUrl(`${window.location.origin}/scan/${result.qrToken}`);
      });
    return () => {
      cancelled = true;
    };
  }, [step, result]);

  function resetAll() {
    checkSeq.current++;
    setForm(makeInitialForm());
    setDocs(defaultDocs());
    setErrors({});
    setPlateCheck({ status: "idle" });
    setResult(null);
    setQrUrl("");
    setOdoTouched(false);
    setDateTouched(false);
    setRegistering(false);
    setStep(1);
    scrollTop();
  }

  async function copyLink() {
    if (!qrUrl) return;
    try {
      await navigator.clipboard.writeText(qrUrl);
      toast.success("Tautan QR disalin", qrUrl);
    } catch {
      toast.error("Gagal menyalin", "Salin tautan secara manual dari kotak tautan QR.");
    }
  }

  // Checklists for step 2 verification panel.
  const docErrorsNow = validateDocs(true);
  const step1ErrorsNow = validateStep1();
  const checklist = [
    { label: "Nomor polisi valid", ok: !step1ErrorsNow.plateNumber, hint: canonicalInputPlate || "Belum diisi" },
    {
      label: "Nomor polisi unik (belum terdaftar)",
      ok: plateCheck.status === "available",
      pending: plateCheck.status === "checking",
      hint:
        plateCheck.status === "available"
          ? "Tersedia"
          : plateCheck.status === "checking"
            ? "Memeriksa…"
            : plateCheck.status === "duplicate"
              ? "Duplikat"
              : "Menunggu verifikasi",
    },
    { label: "STNK lengkap (nomor & masa berlaku)", ok: !docErrorsNow["doc.STNK.number"] && !docErrorsNow["doc.STNK.expiryDate"], hint: docs.STNK.number.trim() ? docs.STNK.number.trim() : "Belum diisi" },
    {
      label: "Dokumen tambahan valid",
      ok: OPTIONAL_DOCS.every((o) => !docs[o.key].enabled || (!docErrorsNow[`doc.${o.key}.number`] && !docErrorsNow[`doc.${o.key}.expiryDate`] && !docErrorsNow[`doc.${o.key}.reminderDays`])),
      hint: OPTIONAL_DOCS.some((o) => docs[o.key].enabled) ? `${OPTIONAL_DOCS.filter((o) => docs[o.key].enabled).length} dokumen aktif` : "Tidak ada",
    },
    { label: "Jadwal servis awal valid", ok: !step1ErrorsNow.currentOdometer && !step1ErrorsNow.nextServiceOdometer && !step1ErrorsNow.nextServiceDate && !step1ErrorsNow.serviceIntervalKm && !step1ErrorsNow.serviceIntervalMonths, hint: nextOdometerValue && nextDateValue ? `${formatKm(Number(nextOdometerValue))} · ${formatDate(nextDateValue)}` : "Belum lengkap" },
  ];
  const docsReady = Object.keys(docErrorsNow).length === 0;
  const canRegister = plateCheck.status === "available" && docsReady && Object.keys(step1ErrorsNow).length === 0 && !registering;

  const branchName = branches.find((b) => String(b.id) === form.branchId)?.name ?? "—";

  return (
    <div ref={topRef} className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Link href="/vehicles" className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-pine-700 transition hover:gap-2">
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke daftar kendaraan
          </Link>
          <h1 className="text-[26px] font-extrabold leading-[1.12] tracking-[-0.035em] text-pine-950 sm:text-[32px]">
            Registrasi Kendaraan
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Lengkapi data kendaraan, verifikasi keunikan nomor polisi, lalu terbitkan QR Vehicle Passport secara otomatis.
          </p>
        </div>
        {step < 3 && (
          <Pill tone="info" className="self-start sm:self-auto">
            <ShieldCheck className="h-3.5 w-3.5" />
            {user.role === "GATE" ? "Khusus kendaraan operasional cabang" : lockBranch ? `Cabang ${user.branchName ?? "—"}` : "Akses semua cabang"}
          </Pill>
        )}
      </div>

      {/* Stepper */}
      <ol className="card grid grid-cols-1 gap-0 overflow-hidden sm:grid-cols-3">
        {STEPS.map((s, i) => {
          const active = step === s.n;
          const done = step > s.n;
          return (
            <li
              key={s.n}
              className={clsx(
                "relative flex items-center gap-3.5 px-5 py-4 sm:px-5",
                i > 0 && "border-t border-line sm:border-l sm:border-t-0",
                active && "bg-pine-50/60",
              )}
            >
              <span
                className={clsx(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold transition",
                  done
                    ? "bg-pine-900 text-lime-accent"
                    : active
                      ? "bg-lime-accent text-pine-950 shadow-[0_8px_18px_-10px_rgba(120,160,20,0.9)]"
                      : "bg-white text-slate-400 ring-1 ring-inset ring-line",
                )}
              >
                {done ? <Check className="h-4 w-4" strokeWidth={3} /> : s.n}
              </span>
              <div className="min-w-0">
                <p className={clsx("text-[13px] font-bold leading-tight", active || done ? "text-pine-950" : "text-slate-500")}>{s.title}</p>
                <p className="mt-0.5 truncate text-[11px] text-muted">{s.desc}</p>
              </div>
              {active && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-lime-accent sm:inset-x-0" />}
            </li>
          );
        })}
      </ol>

      {/* ------------------------------------------------------------------ STEP 1 */}
      {step === 1 && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-5">
            {/* Identitas */}
            <section className="card p-5 sm:p-6">
              <div className="mb-5 flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pine-50 text-pine-800">
                  <Sparkles className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold text-pine-950">Identitas Kendaraan</h2>
                  <p className="mt-0.5 text-xs text-muted">Data fisik kendaraan sesuai STNK dan kondisi unit.</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Input
                  label="Nomor polisi"
                  id="reg-plate"
                  placeholder="B 1284 KZJ"
                  value={form.plateNumber}
                  onChange={(e) => setField("plateNumber", e.target.value.toUpperCase())}
                  onBlur={() => setForm((p) => ({ ...p, plateNumber: canonicalPlate(p.plateNumber) }))}
                  error={errors.plateNumber}
                  hint="Format otomatis: B 1284 KZJ (boleh diketik tanpa spasi)."
                  className="font-mono uppercase tracking-wider"
                  required
                  autoFocus
                />
                <Input
                  label="Merek"
                  id="reg-brand"
                  placeholder="Toyota"
                  maxLength={40}
                  value={form.brand}
                  onChange={(e) => setField("brand", e.target.value)}
                  error={errors.brand}
                  required
                />
                <Input
                  label="Model"
                  id="reg-model"
                  placeholder="Avanza 1.3 G"
                  maxLength={40}
                  value={form.model}
                  onChange={(e) => setField("model", e.target.value)}
                  error={errors.model}
                  required
                />
                <Input
                  label="Varian (opsional)"
                  id="reg-variant"
                  placeholder="M/T · Matic"
                  maxLength={60}
                  value={form.variant}
                  onChange={(e) => setField("variant", e.target.value)}
                />
                <Input
                  label="Tahun"
                  id="reg-year"
                  type="number"
                  min={1980}
                  max={new Date().getFullYear() + 1}
                  value={form.year}
                  onChange={(e) => setField("year", e.target.value)}
                  error={errors.year}
                  required
                />
                <Input
                  label="Warna (opsional)"
                  id="reg-color"
                  placeholder="Hitam Metalik"
                  maxLength={40}
                  value={form.color}
                  onChange={(e) => setField("color", e.target.value)}
                />
                <Input
                  label="Vendor servis (opsional)"
                  id="reg-vendor"
                  placeholder="Nasmoco Janti"
                  maxLength={120}
                  value={form.vendorService}
                  onChange={(e) => setField("vendorService", e.target.value)}
                />
                <Select
                  label="Jenis kendaraan"
                  id="reg-type"
                  value={form.vehicleType}
                  onChange={(e) => setField("vehicleType", e.target.value as VehicleType)}
                  wrapperClassName="sm:col-span-2 lg:col-span-1"
                >
                  {VEHICLE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {VEHICLE_TYPE_LABELS[t]}
                    </option>
                  ))}
                </Select>
              </div>
            </section>

            {/* Kategori & penempatan */}
            <section className="card p-5 sm:p-6">
              <div className="mb-5 flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pine-50 text-pine-800">
                  <Building2 className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold text-pine-950">Kategori &amp; Penempatan</h2>
                  <p className="mt-0.5 text-xs text-muted">Tentukan kepemilikan, cabang pengelola, dan pengguna kendaraan.</p>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                {(["OPERATIONAL", "LOGISTIC", "PERSONAL"] as OwnershipType[]).map((type) => {
                  const active = form.ownershipType === type;
                  const disabled = lockOwnership && type === "PERSONAL";
                  const Icon = type === "OPERATIONAL" ? Briefcase : type === "LOGISTIC" ? Truck : User;
                  return (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={active}
                      disabled={disabled}
                      onClick={() => setField("ownershipType", type)}
                      className={clsx(
                        "relative flex items-start gap-3 rounded-2xl border p-4 text-left transition",
                        active
                          ? "border-pine-700 bg-pine-50/70 ring-2 ring-pine-700/10"
                          : "border-line bg-white hover:border-pine-200 hover:bg-[#fafbf9]",
                        disabled && "cursor-not-allowed opacity-50 hover:border-line hover:bg-white",
                      )}
                    >
                      <span className={clsx("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", active ? "bg-pine-900 text-lime-accent" : "bg-[#f4f7f2] text-pine-700")}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-sm font-bold text-pine-950">
                          {OWNERSHIP_LABELS[type]}
                          {disabled && <Lock className="h-3 w-3 text-slate-400" />}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                          {type === "OPERATIONAL"
                            ? "Kendaraan dinas / pool perusahaan untuk operasional harian."
                            : type === "LOGISTIC"
                              ? "Armada truk / angkutan logistik dan distribusi barang."
                              : "Kendaraan pribadi karyawan yang dikelola perusahaan."}
                        </span>
                      </span>
                      <span className={clsx("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border", active ? "border-pine-800 bg-pine-900 text-lime-accent" : "border-slate-200 text-transparent")}>
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                    </button>
                  );
                })}
              </div>
              {lockOwnership && (
                <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-muted">
                  <Lock className="h-3 w-3" /> Security Gate hanya dapat meregistrasi kendaraan operasional di cabangnya sendiri.
                </p>
              )}

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <Select
                  label="Cabang pengelola"
                  id="reg-branch"
                  value={form.branchId}
                  onChange={(e) => setField("branchId", e.target.value)}
                  disabled={lockBranch}
                  error={errors.branchId}
                  hint={lockBranch ? "Terkunci sesuai cakupan akun Anda." : "Kendaraan akan terlihat oleh pengguna cabang ini."}
                  required
                >
                  {branchOptions.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code}) — {b.city}
                    </option>
                  ))}
                </Select>
                <Select
                  label="Status unit"
                  id="reg-status"
                  value={form.status}
                  onChange={(e) => setField("status", e.target.value as VehicleStatus)}
                  hint="Pilih “Di bengkel” bila kendaraan sedang masuk perbaikan."
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {VEHICLE_STATUS_LABELS[s]}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Input
                  label="Nama pengguna / pengemudi"
                  id="reg-user"
                  placeholder="Agus Setiawan"
                  maxLength={80}
                  value={form.assignedUserName}
                  onChange={(e) => setField("assignedUserName", e.target.value)}
                  error={errors.assignedUserName}
                  required
                />
                <Input
                  label="Nomor telepon (opsional)"
                  id="reg-phone"
                  type="tel"
                  placeholder="0812-3456-7890"
                  maxLength={24}
                  value={form.assignedUserPhone}
                  onChange={(e) => setField("assignedUserPhone", e.target.value)}
                  error={errors.assignedUserPhone}
                />
                <Input
                  label="Email pengguna (opsional)"
                  id="reg-email"
                  type="email"
                  placeholder="agus@perusahaan.id"
                  value={form.assignedUserEmail}
                  onChange={(e) => setField("assignedUserEmail", e.target.value)}
                  error={errors.assignedUserEmail}
                  wrapperClassName="sm:col-span-2 lg:col-span-1"
                />
              </div>
            </section>

            {/* Odometer & jadwal servis */}
            <section className="card p-5 sm:p-6">
              <div className="mb-5 flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pine-50 text-pine-800">
                  <Wrench className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold text-pine-950">Odometer &amp; Jadwal Servis</h2>
                  <p className="mt-0.5 text-xs text-muted">Jadwal servis berikutnya disarankan otomatis dari interval, dapat disesuaikan manual.</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  label="Odometer saat ini (km)"
                  id="reg-odo"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  placeholder="42500"
                  value={form.currentOdometer}
                  onChange={(e) => setField("currentOdometer", e.target.value)}
                  error={errors.currentOdometer}
                  className="font-mono"
                  required
                />
                <Input
                  label="Interval servis (km)"
                  id="reg-int-km"
                  type="number"
                  inputMode="numeric"
                  min={1000}
                  max={50000}
                  step={500}
                  value={form.serviceIntervalKm}
                  onChange={(e) => setField("serviceIntervalKm", e.target.value)}
                  error={errors.serviceIntervalKm}
                  className="font-mono"
                  required
                />
                <Input
                  label="Interval servis (bulan)"
                  id="reg-int-months"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={36}
                  value={form.serviceIntervalMonths}
                  onChange={(e) => setField("serviceIntervalMonths", e.target.value)}
                  error={errors.serviceIntervalMonths}
                  className="font-mono"
                  required
                />
                <Input
                  label="Target servis berikutnya (km)"
                  id="reg-next-odo"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={100}
                  value={nextOdometerValue}
                  onChange={(e) => {
                    setOdoTouched(true);
                    setField("nextServiceOdometer", e.target.value);
                  }}
                  error={errors.nextServiceOdometer}
                  hint={!odoTouched ? "Disarankan otomatis: odometer + interval." : "Disesuaikan manual."}
                  className="font-mono"
                  required
                />
                <Input
                  label="Tanggal servis berikutnya"
                  id="reg-next-date"
                  type="date"
                  min={today}
                  value={nextDateValue}
                  onChange={(e) => {
                    setDateTouched(true);
                    setField("nextServiceDate", e.target.value);
                  }}
                  error={errors.nextServiceDate}
                  hint={!dateTouched ? "Disarankan otomatis: hari ini + interval bulan." : "Disesuaikan manual."}
                  required
                />
              </div>
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1">
                {(odoTouched || dateTouched) && (
                  <button
                    type="button"
                    onClick={() => {
                      setOdoTouched(false);
                      setDateTouched(false);
                      setErrors((p) => ({ ...p, nextServiceOdometer: undefined, nextServiceDate: undefined }));
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-pine-700 hover:underline"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Kembalikan ke saran otomatis
                  </button>
                )}
              </div>
              <div className="mt-4">
                <Textarea
                  label="Catatan (opsional)"
                  id="reg-notes"
                  rows={2}
                  maxLength={500}
                  placeholder="Contoh: Kendaraan operasional lapangan area Jakarta Selatan."
                  value={form.notes}
                  onChange={(e) => setField("notes", e.target.value)}
                />
              </div>
            </section>

            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <Link href="/vehicles" className={buttonClasses("ghost", "md")}>
                Batal
              </Link>
              <Button variant="primary" size="lg" onClick={goToStep2}>
                Lanjut ke Verifikasi
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Sticky summary */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="relative overflow-hidden rounded-3xl bg-pine-950 p-5 text-white shadow-[0_30px_70px_-36px_rgba(7,27,28,0.8)] sm:p-6">
              <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-lime-accent/15 blur-3xl" />
              <div className="relative">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-lime-accent">Ringkasan Registrasi</p>
                <div className="mt-3">
                  {canonicalInputPlate ? (
                    <Plate value={canonicalInputPlate} size="lg" />
                  ) : (
                    <span className="inline-flex rounded-lg border border-dashed border-white/25 px-3 py-1.5 font-mono text-sm text-white/40">
                      Nomor polisi belum diisi
                    </span>
                  )}
                </div>
                <p className="mt-3 text-[17px] font-bold leading-snug tracking-[-0.01em]">
                  {form.brand.trim() || form.model.trim() ? `${form.brand.trim() || "Merek"} ${form.model.trim()}` : "Kendaraan baru"}
                </p>
                <p className="mt-1 text-xs text-white/50">
                  {form.year || "—"} · {VEHICLE_TYPE_LABELS[form.vehicleType]}
                  {form.color.trim() ? ` · ${form.color.trim()}` : ""}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  <OwnershipBadge type={form.ownershipType} className="ring-white/15" />
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-2.5 py-1 text-[11px] font-bold text-white/75 ring-1 ring-inset ring-white/10">
                    <Building2 className="h-3 w-3 text-lime-accent" />
                    {branchName}
                  </span>
                </div>

                <dl className="mt-5 space-y-3 border-t border-white/10 pt-4 text-[12.5px]">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-white/45">Pengguna</dt>
                    <dd className="text-right font-semibold text-white">{form.assignedUserName.trim() || "—"}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-white/45">Odometer</dt>
                    <dd className="text-right font-mono font-semibold text-white">{Number.isFinite(currentOdoNumber) ? formatKm(currentOdoNumber) : "—"}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-white/45">Interval servis</dt>
                    <dd className="text-right font-semibold text-white">
                      {Number.isFinite(intervalKmNumber) && intervalKmNumber > 0 ? `${formatNumber(intervalKmNumber)} km` : "—"} / {Number.isFinite(intervalMonthsNumber) && intervalMonthsNumber > 0 ? `${intervalMonthsNumber} bln` : "—"}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-white/45">Servis berikutnya</dt>
                    <dd className="text-right font-semibold text-lime-accent">
                      {nextDateValue ? formatDate(nextDateValue) : "—"}
                      <span className="block font-mono text-[11.5px] font-medium text-white/60">
                        {nextOdometerValue && Number.isFinite(Number(nextOdometerValue)) ? formatKm(Number(nextOdometerValue)) : "—"}
                      </span>
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.05] p-3.5">
                  <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-lime-accent">
                    <QrCode className="h-3.5 w-3.5" />
                    Setelah registrasi
                  </p>
                  <ul className="mt-2.5 space-y-1.5 text-[11.5px] leading-snug text-white/65">
                    <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-accent" />QR Vehicle Passport unik langsung terbit.</li>
                    <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-accent" />Jadwal servis &amp; pengingat dokumen aktif otomatis.</li>
                    <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-lime-accent" />Registrasi tercatat di audit log.</li>
                  </ul>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ------------------------------------------------------------------ STEP 2 */}
      {step === 2 && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            {/* STNK */}
            <section className="card overflow-hidden">
              <div className="flex items-start gap-3 border-b border-line bg-[#fafbf8] px-5 py-4 sm:px-6">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine-900 text-lime-accent">
                  <FileText className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] font-bold text-pine-950">STNK</h2>
                    <Pill tone="danger">Wajib</Pill>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">Surat Tanda Nomor Kendaraan adalah dokumen utama yang wajib tercatat.</p>
                </div>
              </div>
              <div className="grid gap-4 p-5 sm:grid-cols-3 sm:p-6">
                <Input
                  label="Nomor STNK"
                  id="doc-stnk-number"
                  placeholder="Contoh: 1234567890"
                  maxLength={60}
                  value={docs.STNK.number}
                  onChange={(e) => updateDoc("STNK", { number: e.target.value })}
                  error={errors["doc.STNK.number"]}
                  required
                  wrapperClassName="sm:col-span-1"
                />
                <Input
                  label="Berlaku sampai"
                  id="doc-stnk-expiry"
                  type="date"
                  value={docs.STNK.expiryDate}
                  onChange={(e) => updateDoc("STNK", { expiryDate: e.target.value })}
                  error={errors["doc.STNK.expiryDate"]}
                  required
                />
                <Input
                  label="Pengingat (hari)"
                  id="doc-stnk-reminder"
                  type="number"
                  min={0}
                  max={365}
                  value={docs.STNK.reminderDays}
                  onChange={(e) => updateDoc("STNK", { reminderDays: e.target.value })}
                  error={errors["doc.STNK.reminderDays"]}
                  hint="Notifikasi muncul H-sebelum jatuh tempo."
                  required
                />
              </div>
            </section>

            {/* Optional docs */}
            <section className="card p-5 sm:p-6">
              <div className="mb-4 flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pine-50 text-pine-800">
                  <FileCheck2 className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold text-pine-950">Dokumen Tambahan (opsional)</h2>
                  <p className="mt-0.5 text-xs text-muted">Aktifkan dokumen yang sudah tersedia saat ini. Dokumen lain dapat ditambahkan nanti dari halaman detail kendaraan.</p>
                </div>
              </div>

              <div className="space-y-3">
                {OPTIONAL_DOCS.map((o) => {
                  const d = docs[o.key];
                  const errs = {
                    number: errors[`doc.${o.key}.number`],
                    expiryDate: errors[`doc.${o.key}.expiryDate`],
                    reminderDays: errors[`doc.${o.key}.reminderDays`],
                  };
                  return (
                    <div key={o.key} className={clsx("rounded-2xl border transition", d.enabled ? "border-pine-200 bg-pine-50/30" : "border-line bg-white")}>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={d.enabled}
                        onClick={() => updateDoc(o.key, { enabled: !d.enabled })}
                        className="flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left"
                      >
                        <span className={clsx("flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition", d.enabled ? "bg-pine-800" : "bg-slate-200")}>
                          <span className={clsx("h-4 w-4 rounded-full bg-white shadow-sm transition-transform", d.enabled && "translate-x-4")} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold text-pine-950">{o.title}</span>
                          <span className="mt-0.5 block text-xs text-muted">{o.desc}</span>
                        </span>
                        {d.enabled && <Pill tone="success">Aktif</Pill>}
                      </button>
                      {d.enabled && (
                        <div className="grid gap-4 border-t border-pine-200/70 px-4 pb-4 pt-4 sm:grid-cols-3">
                          <Input
                            label={`Nomor ${o.title}`}
                            id={`doc-${o.key}-number`}
                            placeholder="Nomor dokumen"
                            maxLength={60}
                            value={d.number}
                            onChange={(e) => updateDoc(o.key, { number: e.target.value })}
                            error={errs.number}
                            required
                          />
                          <Input
                            label="Berlaku sampai"
                            id={`doc-${o.key}-expiry`}
                            type="date"
                            value={d.expiryDate}
                            onChange={(e) => updateDoc(o.key, { expiryDate: e.target.value })}
                            error={errs.expiryDate}
                            required
                          />
                          <Input
                            label="Pengingat (hari)"
                            id={`doc-${o.key}-reminder`}
                            type="number"
                            min={0}
                            max={365}
                            value={d.reminderDays}
                            onChange={(e) => updateDoc(o.key, { reminderDays: e.target.value })}
                            error={errs.reminderDays}
                            required
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pine-600" />
                Satu kendaraan hanya boleh memiliki satu dokumen untuk setiap jenis (STNK, Pajak, Asuransi, Uji Kir). Gunakan
                dokumen “Lainnya” untuk dokumen tambahan seperti surat keterangan atau izin khusus.
              </p>
            </section>

            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <Button variant="secondary" size="lg" onClick={goToStep1} disabled={registering}>
                <ArrowLeft className="h-4 w-4" />
                Kembali ke Informasi
              </Button>
              <Button variant="accent" size="lg" onClick={handleRegister} loading={registering} disabled={!canRegister}>
                {!registering && <ShieldCheck className="h-4 w-4" />}
                Verifikasi &amp; Registrasi
              </Button>
            </div>
          </div>

          {/* Verification panel */}
          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <section className="card overflow-hidden">
              <div className="border-b border-line px-5 py-4">
                <h2 className="flex items-center gap-2 text-[15px] font-bold text-pine-950">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-pine-50 text-pine-700">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  Verifikasi Data
                </h2>
                <p className="mt-1 pl-9 text-xs text-muted">Pemeriksaan duplikasi nomor polisi & kelengkapan data.</p>
              </div>

              <div className="space-y-3 p-5">
                {/* Big plate */}
                <div className="rounded-2xl bg-pine-950 px-4 py-4 text-center text-white">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-lime-accent">Nomor Polisi</p>
                  <p className="mt-1.5 font-mono text-2xl font-bold tracking-[0.08em]">{canonicalInputPlate || "—"}</p>
                  <p className="mt-1 text-[11px] text-white/50">
                    {form.brand.trim() || "Merek"} {form.model.trim()} · {form.year}
                  </p>
                </div>

                {/* Plate check status */}
                {plateCheck.status === "checking" && (
                  <div className="flex items-center gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-3 text-[13px] font-semibold text-sky-800">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Memeriksa keunikan nomor polisi…
                  </div>
                )}
                {plateCheck.status === "available" && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="text-[13px] leading-snug">
                      <p className="font-bold">Nomor polisi tersedia</p>
                      <p className="mt-0.5 text-xs opacity-80">{plateCheck.message}</p>
                    </div>
                  </div>
                )}
                {plateCheck.status === "duplicate" && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-rose-800">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="min-w-0 text-[13px] leading-snug">
                      <p className="font-bold">Nomor polisi sudah terdaftar</p>
                      <p className="mt-0.5 text-xs opacity-90">{plateCheck.message}</p>
                      {plateCheck.existing && (
                        <p className="mt-1.5 text-xs opacity-80">
                          Terdaftar sebagai <strong>{plateCheck.existing.brand} {plateCheck.existing.model}</strong> di cabang {plateCheck.existing.branchName}.
                        </p>
                      )}
                      <button type="button" onClick={goToStep1} className="mt-2 inline-flex cursor-pointer items-center gap-1 text-xs font-bold underline underline-offset-2">
                        <ArrowLeft className="h-3 w-3" /> Ubah nomor polisi
                      </button>
                    </div>
                  </div>
                )}
                {plateCheck.status === "invalid" && (
                  <AlertBanner tone="warning" icon={<AlertTriangle className="h-4 w-4" />} title="Format nomor polisi belum valid">
                    {plateCheck.message}{" "}
                    <button type="button" onClick={goToStep1} className="cursor-pointer font-bold underline underline-offset-2">
                      Ubah
                    </button>
                  </AlertBanner>
                )}
                {plateCheck.status === "error" && (
                  <AlertBanner tone="danger" icon={<AlertCircle className="h-4 w-4" />} title="Gagal memeriksa nomor polisi">
                    {plateCheck.message}{" "}
                    <button type="button" onClick={() => runPlateCheck(form.plateNumber)} className="cursor-pointer font-bold underline underline-offset-2">
                      Coba lagi
                    </button>
                  </AlertBanner>
                )}

                {/* Checklist */}
                <ul className="space-y-2.5 border-t border-line pt-4">
                  {checklist.map((c) => (
                    <li key={c.label} className="flex items-start gap-2.5 text-[12.5px]">
                      <span
                        className={clsx(
                          "mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full",
                          c.ok ? "bg-emerald-100 text-emerald-700" : c.pending ? "bg-sky-100 text-sky-700" : "bg-slate-100 text-slate-400",
                        )}
                      >
                        {c.ok ? <Check className="h-3 w-3" strokeWidth={3} /> : c.pending ? <CircleDashed className="h-3 w-3 animate-spin" /> : <AlertTriangle className="h-2.5 w-2.5" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={clsx("block font-semibold leading-snug", c.ok ? "text-pine-950" : "text-slate-600")}>{c.label}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-muted">{c.hint}</span>
                      </span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => runPlateCheck(form.plateNumber)}
                  disabled={plateCheck.status === "checking"}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-pine-700 transition hover:gap-2 disabled:cursor-default disabled:opacity-50"
                >
                  <RefreshCw className={clsx("h-3.5 w-3.5", plateCheck.status === "checking" && "animate-spin")} />
                  Periksa ulang nomor polisi
                </button>
              </div>
            </section>

            <div className="rounded-2xl border border-dashed border-[#cfdad2] bg-white/70 px-4 py-3.5 text-xs leading-relaxed text-muted">
              <p className="font-bold text-pine-900">{user.name}</p>
              <p className="mt-0.5">
                Registrasi atas nama {branchName}. Setelah tombol <strong>Verifikasi &amp; Registrasi</strong> ditekan, data
                dikunci di server dan QR code unik langsung diterbitkan.
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* ------------------------------------------------------------------ STEP 3 */}
      {step === 3 && result && (
        <div className="mx-auto max-w-4xl">
          <section className="relative overflow-hidden rounded-3xl bg-pine-950 px-5 py-8 text-white shadow-[0_36px_80px_-36px_rgba(7,27,28,0.85)] sm:px-10 sm:py-10">
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute -left-20 top-0 h-72 w-72 rounded-full bg-pine-600/35 blur-[90px]" />
              <div className="absolute -bottom-28 right-[-5%] h-80 w-80 rounded-full bg-[#3c5d17]/40 blur-[100px]" />
              <div className="bg-dots-dark absolute inset-0 opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" />
            </div>

            <div className="relative z-10 flex flex-col items-center text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-accent text-pine-950 shadow-[0_18px_36px_-14px_rgba(200,241,105,0.7)]">
                <Check className="h-7 w-7" strokeWidth={3} />
              </span>
              <p className="mt-5 text-[10.5px] font-bold uppercase tracking-[0.18em] text-lime-accent">Registrasi Berhasil</p>
              <h2 className="mt-2 text-[26px] font-extrabold leading-tight tracking-[-0.035em] sm:text-[32px]">
                QR Vehicle Passport telah terbit
              </h2>
              <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-white/60">
                Kendaraan <span className="font-semibold text-white">{result.plateNumber}</span> sudah tercatat. Cetak dan
                tempel QR di kendaraan agar dapat dipindai kapan saja oleh Security Gate atau pengguna berwenang.
              </p>

              <div className="mt-7 grid w-full max-w-2xl gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
                {/* QR card */}
                <div className="mx-auto w-[230px] rounded-[26px] bg-white p-4 text-pine-950 shadow-[0_28px_60px_-24px_rgba(0,0,0,0.6)]">
                  <div className="flex items-center justify-between px-1 pb-2.5">
                    <span className="flex items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[0.14em] text-pine-800">
                      <LogoMark size={18} />
                      VehiQ Passport
                    </span>
                    <QrCode className="h-3.5 w-3.5 text-pine-600" />
                  </div>
                  <div className="overflow-hidden rounded-2xl border border-line bg-[#f7f9f6] p-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/vehicles/${result.id}/qr?v=${encodeURIComponent(result.qrToken)}`}
                      alt={`QR code kendaraan ${result.plateNumber}`}
                      width={220}
                      height={220}
                      className="aspect-square w-full rounded-xl bg-white"
                    />
                  </div>
                  <div className="px-1 pb-1 pt-3 text-center">
                    <p className="font-mono text-[17px] font-bold tracking-[0.08em]">{result.plateNumber}</p>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-muted">
                      {form.brand.trim()} {form.model.trim()} · {branchName}
                    </p>
                  </div>
                </div>

                {/* QR actions */}
                <div className="min-w-0 space-y-3 text-left">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-lime-accent">Tautan QR Passport</p>
                    {qrUrl ? (
                      <div className="mt-2 flex items-center gap-2">
                        <code className="min-w-0 flex-1 truncate rounded-xl bg-pine-950/60 px-3 py-2.5 font-mono text-[11.5px] text-white/80 ring-1 ring-inset ring-white/10">
                          {qrUrl}
                        </code>
                        <button
                          type="button"
                          onClick={copyLink}
                          className="shrink-0 cursor-pointer rounded-xl bg-white/10 px-3 py-2.5 text-xs font-bold text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/15"
                        >
                          Salin
                        </button>
                      </div>
                    ) : (
                      <p className="mt-2 flex items-center gap-2 text-xs text-white/50">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Menyiapkan tautan QR…
                      </p>
                    )}
                    <p className="mt-2.5 text-[11.5px] leading-relaxed text-white/50">
                      QR berisi tautan ke passport kendaraan. Data yang tampil selalu data live dari database — bukan data
                      statis yang tercetak di QR.
                    </p>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <a
                      href={`/api/vehicles/${result.id}/qr?download=1&v=${encodeURIComponent(result.qrToken)}`}
                      className={buttonClasses("accent", "md", "w-full")}
                      download
                    >
                      <Download className="h-4 w-4" />
                      Unduh QR (PNG)
                    </a>
                    <Link href={`/vehicles/${result.id}/qr`} target="_blank" className={buttonClasses("dark", "md", "w-full")}>
                      <Printer className="h-4 w-4" />
                      Cetak Label QR
                    </Link>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Link href={`/vehicles/${result.id}`} className={buttonClasses("secondary", "md", "w-full border-transparent bg-white text-pine-950 hover:bg-white/90")}>
                      Buka Detail Kendaraan
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <button type="button" onClick={resetAll} className={buttonClasses("dark", "md", "w-full")}>
                      <Plus className="h-4 w-4" />
                      Registrasi Kendaraan Lain
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-7 grid w-full max-w-2xl gap-2.5 text-left sm:grid-cols-3">
                {[
                  { icon: Gauge, title: "Odometer tercatat", desc: Number.isFinite(Number(form.currentOdometer)) ? formatKm(Number(form.currentOdometer)) : "—" },
                  { icon: CalendarClock, title: "Servis berikutnya", desc: `${formatDate(nextDateValue)} · ${formatKm(Number(nextOdometerValue))}` },
                  { icon: Users, title: "Pengguna kendaraan", desc: form.assignedUserName.trim() || "—" },
                ].map((item) => (
                  <div key={item.title} className="rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3">
                    <item.icon className="h-4 w-4 text-lime-accent" />
                    <p className="mt-2 text-[10.5px] font-bold uppercase tracking-[0.1em] text-white/45">{item.title}</p>
                    <p className="mt-0.5 truncate text-[13px] font-semibold text-white">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted">
            <button
              type="button"
              onClick={() => {
                router.refresh();
                router.push(`/vehicles/${result.id}`);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-pine-700 hover:underline"
            >
              Lihat passport lengkap kendaraan <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <span className="inline-flex items-center gap-1.5">
              <UserRound className="h-3.5 w-3.5" /> Diregistrasi oleh {user.name}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
