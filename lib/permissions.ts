import type { HealthLevel, OwnershipType, Role, SessionUser, VehiclePermissions } from "./types";

// Pure RBAC helpers shared by server and client. Every API mutation re-checks
// these rules server-side; hiding a button in the UI is never the only guard.

export interface VehicleScope {
  branchId: number;
  ownershipType: OwnershipType;
}

export interface UserScope {
  id: number;
  role: Role;
  branchId: number | null;
}

export function canViewAllBranches(role: Role): boolean {
  return role === "ADMIN" || role === "MANAGEMENT";
}

export function canViewVehicle(user: UserScope, vehicle: VehicleScope): boolean {
  if (canViewAllBranches(user.role)) return true;
  if (user.branchId === null || user.branchId !== vehicle.branchId) return false;
  return true;
}

export function canCreateVehicle(user: UserScope): boolean {
  return user.role === "ADMIN" || user.role === "BRANCH_ADMIN";
}

export function canViewReports(user: UserScope): boolean {
  return user.role === "ADMIN" || user.role === "MANAGEMENT";
}

export function canViewAudit(user: UserScope): boolean {
  return user.role === "ADMIN";
}

export function canViewUserOptions(user: UserScope): boolean {
  return user.role === "ADMIN" || user.role === "BRANCH_ADMIN" || user.role === "MANAGEMENT";
}

export function canManageOwnFollowUps(user: UserScope): boolean {
  return user.role === "ADMIN" || user.role === "BRANCH_ADMIN";
}

export function canEditFollowUp(user: UserScope, vehicleBranchId: number): boolean {
  if (user.role === "ADMIN") return true;
  if (user.role === "BRANCH_ADMIN") return user.branchId === vehicleBranchId;
  return false;
}

export function canViewDocumentScope(user: UserScope, vehicleBranchId: number): boolean {
  if (canViewAllBranches(user.role)) return true;
  return user.branchId !== null && user.branchId === vehicleBranchId;
}

function isBranchScoped(user: UserScope, branchId: number): boolean {
  return user.branchId !== null && user.branchId === branchId;
}

export function vehiclePermissions(user: UserScope, v: VehicleScope): VehiclePermissions {
  const inBranch = isBranchScoped(user, v.branchId);

  switch (user.role) {
    case "ADMIN":
      return {
        canEdit: true,
        canDelete: true,
        canAddOdometer: true,
        canRecordGateLog: true,
        canAddService: true,
        canEditService: true,
        canManageDocs: true,
        canAddIssue: true,
        canResolveIssue: true,
        canManageFollowUps: true,
        canSendReminder: true,
        canRotateQr: true,
      };
    case "BRANCH_ADMIN":
      return {
        canEdit: inBranch,
        canDelete: false,
        canAddOdometer: inBranch,
        canRecordGateLog: inBranch,
        canAddService: inBranch,
        canEditService: inBranch,
        canManageDocs: inBranch,
        canAddIssue: inBranch,
        canResolveIssue: inBranch,
        canManageFollowUps: inBranch,
        canSendReminder: inBranch,
        canRotateQr: false,
      };
    case "GATE":
      return {
        canEdit: false,
        canDelete: false,
        canAddOdometer: inBranch,
        canRecordGateLog: inBranch,
        canAddService: false,
        canEditService: false,
        canManageDocs: false,
        canAddIssue: false,
        canResolveIssue: false,
        canManageFollowUps: false,
        canSendReminder: false,
        canRotateQr: false,
      };
    case "MANAGEMENT":
      return {
        canEdit: false,
        canDelete: false,
        canAddOdometer: false,
        canRecordGateLog: false,
        canAddService: false,
        canEditService: false,
        canManageDocs: false,
        canAddIssue: false,
        canResolveIssue: false,
        canManageFollowUps: false,
        canSendReminder: false,
        canRotateQr: false,
      };
  }
}

export function healthTone(level: HealthLevel): string {
  switch (level) {
    case "OVERDUE":
      return "danger";
    case "DUE_SOON":
      return "warning";
    case "OK":
      return "success";
    default:
      return "neutral";
  }
}

export function getPortalDescription(role: Role): string {
  switch (role) {
    case "ADMIN":
      return "Kelola seluruh data kendaraan, dokumen, servis, QR, dan pengguna.";
    case "GATE":
      return "Identifikasi kendaraan lewat QR, perbarui odometer, dan laporkan masalah.";
    case "BRANCH_ADMIN":
      return "Kelola kendaraan, dokumen, dan tindak lanjut di cabang Anda.";
    case "MANAGEMENT":
      return "Pantau armada, kepatuhan dokumen, dan tindak lanjut lintas cabang.";
  }
}

export function toScopeUser(user: SessionUser): UserScope {
  return { id: user.id, role: user.role, branchId: user.branchId };
}
