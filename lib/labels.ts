import type {
  DocType,
  FollowUpCategory,
  FollowUpStatus,
  IssueSeverity,
  IssueStatus,
  OwnershipType,
  Role,
  ScanMethod,
  ServiceType,
  VehicleStatus,
  VehicleType,
} from "./types";

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrator / IT",
  GATE: "Security Gate",
  BRANCH_ADMIN: "Branch Administrator",
  MANAGEMENT: "Management / Leader",
};

export const ROLE_SHORT_LABELS: Record<Role, string> = {
  ADMIN: "Administrator",
  GATE: "Security Gate",
  BRANCH_ADMIN: "Branch Admin",
  MANAGEMENT: "Management",
};

export const OWNERSHIP_LABELS: Record<OwnershipType, string> = {
  PERSONAL: "Pribadi",
  OPERATIONAL: "Operasional",
  LOGISTIC: "Logistik",
};

export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  CAR: "Mobil",
  MOTORCYCLE: "Motor",
  VAN: "Van",
  TRUCK: "Truk / Pickup",
};

export const VEHICLE_STATUS_LABELS: Record<VehicleStatus, string> = {
  ACTIVE: "Aktif",
  IN_SERVICE: "Di bengkel",
  INACTIVE: "Nonaktif",
};

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  STNK: "STNK",
  TAX: "Pajak Kendaraan",
  INSURANCE: "Asuransi",
  KIR: "Uji Kir",
  OTHER: "Dokumen Lain",
};

export const DOC_TYPE_SHORT_LABELS: Record<DocType, string> = {
  STNK: "STNK",
  TAX: "Pajak",
  INSURANCE: "Asuransi",
  KIR: "Uji KIR",
  OTHER: "Lainnya",
};

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  PERIODIC: "Servis Berkala",
  REPAIR: "Perbaikan",
  INSPECTION: "Pemeriksaan",
  TIRES: "Ban & Kaki-kaki",
  OTHER: "Lainnya",
};

export const SEVERITY_LABELS: Record<IssueSeverity, string> = {
  LOW: "Rendah",
  MEDIUM: "Sedang",
  HIGH: "Tinggi",
};

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  OPEN: "Terbuka",
  IN_REVIEW: "Ditinjau",
  RESOLVED: "Selesai",
};

export const FOLLOWUP_CATEGORY_LABELS: Record<FollowUpCategory, string> = {
  MAINTENANCE: "Pemeliharaan",
  DOCUMENT: "Dokumen",
  ISSUE: "Masalah",
};

export const FOLLOWUP_STATUS_LABELS: Record<FollowUpStatus, string> = {
  OPEN: "Terbuka",
  IN_PROGRESS: "Dikerjakan",
  DONE: "Selesai",
};

export const SCAN_METHOD_LABELS: Record<ScanMethod, string> = {
  QR_CAMERA: "Scan Kamera",
  QR_UPLOAD: "Unggah Gambar QR",
  QR_URL: "Tautan QR",
  MANUAL_PLATE: "Input Nomor Polisi",
  MANUAL_TOKEN: "Input Kode QR",
};

export const ACTIVITY_LABELS: Record<string, string> = {
  "vehicle.create": "Kendaraan ditambahkan",
  "vehicle.update": "Data kendaraan diperbarui",
  "vehicle.delete": "Kendaraan dihapus",
  "odometer.create": "Odometer diperbarui",
  "service.create": "Servis dicatat",
  "service.delete": "Catatan servis dihapus",
  "document.create": "Dokumen ditambahkan",
  "document.update": "Dokumen diperbarui",
  "document.delete": "Dokumen dihapus",
  "issue.create": "Masalah dilaporkan",
  "issue.update": "Status masalah diperbarui",
  "followup.create": "Tindak lanjut dibuat",
  "followup.update": "Tindak lanjut diperbarui",
  "qr.scan": "QR dipindai",
  "qr.rotate": "Token QR dirotasi",
  "reminder.send": "Pengingat dikirim",
  "gate.checkout": "Kendaraan keluar gerbang",
  "gate.checkin": "Kendaraan masuk gerbang",
};

export const ACTIVITY_CATEGORY: Record<string, "vehicle" | "maintenance" | "document" | "followup" | "qr"> = {
  "vehicle.create": "vehicle",
  "vehicle.update": "vehicle",
  "vehicle.delete": "vehicle",
  "odometer.create": "maintenance",
  "service.create": "maintenance",
  "service.delete": "maintenance",
  "document.create": "document",
  "document.update": "document",
  "document.delete": "document",
  "issue.create": "followup",
  "issue.update": "followup",
  "followup.create": "followup",
  "followup.update": "followup",
  "qr.scan": "qr",
  "qr.rotate": "qr",
  "reminder.send": "followup",
};
