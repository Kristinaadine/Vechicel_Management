// Shared domain types for VehiQ VMS. Safe to import from both server and client.

export type Role = "ADMIN" | "GATE" | "BRANCH_ADMIN" | "MANAGEMENT";
export type OwnershipType = "PERSONAL" | "OPERATIONAL" | "LOGISTIC";
export type VehicleStatus = "ACTIVE" | "IN_SERVICE" | "INACTIVE";
export type VehicleType = "CAR" | "MOTORCYCLE" | "VAN" | "TRUCK";
export type DocType = "STNK" | "TAX" | "INSURANCE" | "KIR" | "OTHER";
export type ServiceType = "PERIODIC" | "REPAIR" | "INSPECTION" | "TIRES" | "OTHER";
export type IssueSeverity = "LOW" | "MEDIUM" | "HIGH";
export type IssueStatus = "OPEN" | "IN_REVIEW" | "RESOLVED";
export type FollowUpCategory = "MAINTENANCE" | "DOCUMENT" | "ISSUE";
export type FollowUpStatus = "OPEN" | "IN_PROGRESS" | "DONE";
export type AlertLevel = "OVERDUE" | "DUE_SOON" | "OK" | "UNKNOWN";
export type HealthLevel = "OVERDUE" | "DUE_SOON" | "OK" | "INACTIVE";
export type ScanMethod = "QR_CAMERA" | "QR_UPLOAD" | "QR_URL" | "MANUAL_PLATE" | "MANUAL_TOKEN";
export type GateDirection = "OUT" | "IN";

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  branchId: number | null;
  branchName: string | null;
  title: string | null;
}

export interface Branch {
  id: number;
  code: string;
  name: string;
  city: string;
}

export interface UserOption {
  id: number;
  name: string;
  email: string;
  role: Role;
  title: string | null;
  branchId: number | null;
  branchName: string | null;
}

export interface MaintenanceInfo {
  level: AlertLevel;
  kmRemaining: number | null;
  daysRemaining: number | null;
  reason: string;
  progress: number | null;
  /** True when the vehicle is overdue specifically because of mileage or service date. */
  overdue: boolean;
}

export interface HealthInfo {
  level: HealthLevel;
  label: string;
  summary: string;
  reasons: string[];
}

export interface VehiclePermissions {
  canEdit: boolean;
  canDelete: boolean;
  canAddOdometer: boolean;
  canRecordGateLog: boolean;
  canAddService: boolean;
  canEditService: boolean;
  canManageDocs: boolean;
  canAddIssue: boolean;
  canResolveIssue: boolean;
  canManageFollowUps: boolean;
  canSendReminder: boolean;
  canRotateQr: boolean;
}

export interface DocumentView {
  id: number;
  vehicleId: number;
  type: DocType;
  documentNumber: string | null;
  expiryDate: string;
  reminderDays: number;
  notes: string | null;
  level: AlertLevel;
  daysRemaining: number;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceRecordView {
  id: number;
  vehicleId: number;
  serviceDate: string;
  odometer: number;
  serviceType: ServiceType;
  description: string;
  workshop: string | null;
  cost: number;
  createdBy: number | null;
  createdByName: string | null;
  createdAt: string;
}

export interface OdometerReadingView {
  id: number;
  vehicleId: number;
  reading: number;
  readingDate: string;
  source: "QR_SCAN" | "MANUAL" | "SERVICE";
  recordedBy: number | null;
  recordedByName: string | null;
  notes: string | null;
  createdAt: string;
}

export interface GateLogView {
  id: number;
  vehicleId: number;
  direction: GateDirection;
  driverName: string;
  destination: string | null;
  odometer: number;
  notes: string | null;
  recordedBy: number | null;
  recordedByName: string | null;
  recordedAt: string;
}

export interface IssueView {
  id: number;
  vehicleId: number;
  title: string;
  description: string;
  severity: IssueSeverity;
  status: IssueStatus;
  reportedBy: number | null;
  reportedByName: string | null;
  resolutionNote: string | null;
  createdAt: string;
  updatedAt: string;
  // Enriched fields (present in list views)
  plateNumber?: string;
  brand?: string;
  model?: string;
  branchId?: number;
  branchName?: string;
}

export interface FollowUpView {
  id: number;
  vehicleId: number;
  category: FollowUpCategory;
  title: string;
  notes: string | null;
  picUserId: number | null;
  dueDate: string | null;
  status: FollowUpStatus;
  createdBy: number | null;
  createdAt: string;
  updatedBy: number | null;
  updatedAt: string;
  // Enriched fields
  picName?: string | null;
  createdByName?: string | null;
  updatedByName?: string | null;
  plateNumber?: string;
  brand?: string;
  model?: string;
  branchId?: number;
  branchName?: string;
}

export interface ScanLogView {
  id: number;
  method: ScanMethod;
  createdAt: string;
  userName: string | null;
  vehicleId?: number;
  plateNumber?: string;
  brand?: string;
  model?: string;
  branchName?: string;
}

export interface VehicleListItem {
  id: number;
  plateNumber: string;
  brand: string;
  model: string;
  variant: string | null;
  year: number | null;
  color: string | null;
  vendorService: string | null;
  vehicleType: VehicleType;
  ownershipType: OwnershipType;
  branchId: number;
  branchName: string;
  branchCode: string;
  assignedUserName: string;
  assignedUserPhone: string | null;
  assignedUserEmail: string | null;
  status: VehicleStatus;
  currentOdometer: number;
  odometerUpdatedAt: string | null;
  serviceIntervalKm: number;
  serviceIntervalMonths: number;
  lastServiceDate: string | null;
  lastServiceOdometer: number | null;
  nextServiceDate: string | null;
  nextServiceOdometer: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  maintenance: MaintenanceInfo;
  docLevel: AlertLevel;
  docsTotal: number;
  docsExpired: number;
  docsDueSoon: number;
  openIssues: number;
  health: HealthInfo;
}

export interface VehicleDetail extends VehicleListItem {
  qrToken: string;
  perms: VehiclePermissions;
  documents: DocumentView[];
  serviceRecords: ServiceRecordView[];
  odometerReadings: OdometerReadingView[];
  gateLogs: GateLogView[];
  latestGateLog: GateLogView | null;
  issues: IssueView[];
  followUps: FollowUpView[];
  scanLogs: ScanLogView[];
}

export interface ActivityLogView {
  id: number;
  userId: number | null;
  actorName: string;
  actorRole: Role;
  action: string;
  entityType: string;
  entityId: number | null;
  vehicleId: number | null;
  description: string;
  createdAt: string;
  vehiclePlate?: string | null;
}

export interface NotificationView {
  id: number;
  title: string;
  message: string;
  type: string;
  link: string | null;
  vehicleId: number | null;
  isRead: boolean;
  createdAt: string;
}

export interface BranchStat {
  branchId: number;
  branchName: string;
  branchCode: string;
  total: number;
  operational: number;
  logistic: number;
  personal: number;
  overdue: number;
  dueSoon: number;
  ok: number;
}

export interface DocumentWithVehicle extends DocumentView {
  plateNumber: string;
  brand: string;
  model: string;
  branchId: number;
  branchName: string;
  ownershipType: OwnershipType;
  assignedUserName: string;
  vehicleCurrentOdometer: number;
}

export interface DashboardData {
  totalVehicles: number;
  operationalCount: number;
  logisticCount: number;
  personalCount: number;
  overdueVehicles: number;
  overdueMaintenance: number;
  overdueDocs: number;
  dueSoonVehicles: number;
  healthyVehicles: number;
  activeFollowUps: number;
  overdueFollowUps: number;
  expiringDocs: DocumentWithVehicle[];
  branchStats: BranchStat[];
  recentActivity: ActivityLogView[];
  activeFollowUpList: FollowUpView[];
  priorityVehicles: VehicleListItem[];
  scanCountLast7Days: number;
}

export interface ReportData {
  totalVehicles: number;
  operationalCount: number;
  logisticCount: number;
  personalCount: number;
  maintenanceCompliancePct: number;
  documentCompliancePct: number;
  branches: BranchStat[];
  priorityVehicles: VehicleListItem[];
  generatedAt: string;
}

export interface ApiError {
  error: string;
  field?: string;
  details?: Record<string, string[]>;
}
