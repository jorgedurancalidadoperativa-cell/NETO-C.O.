export type AdminIdentity = {
  id: string;
  employee_number: string;
  full_name: string;
};

export type AdminAccessDependencies = {
  isRateLimited: () => Promise<boolean>;
  findActiveAdmin: (employeeNumber: string) => Promise<AdminIdentity | null>;
  recordFailedAttempt: () => Promise<void>;
  clearFailedAttempts: () => Promise<void>;
};

export type AdminAccessDecision =
  | { status: "invalid-number" }
  | { status: "rate-limited" }
  | { status: "not-authorized" }
  | { status: "authenticated"; admin: AdminIdentity };

export function normalizeAdminEmployeeNumber(value: unknown): string {
  return String(value ?? "").trim().replace(/\s+/g, "");
}

export function isValidAdminEmployeeNumber(value: string): boolean {
  return /^\d{5,32}$/.test(value);
}

export function isBlockedUntil(value: unknown, now = Date.now()): boolean {
  if (value === null || value === undefined || value === "") return false;
  const timestamp = new Date(String(value)).getTime();
  return Number.isFinite(timestamp) && timestamp > now;
}

export async function authenticateAdminByNumber(
  rawEmployeeNumber: unknown,
  dependencies: AdminAccessDependencies,
): Promise<AdminAccessDecision> {
  const employeeNumber = normalizeAdminEmployeeNumber(rawEmployeeNumber);
  if (!isValidAdminEmployeeNumber(employeeNumber)) {
    return { status: "invalid-number" };
  }

  if (await dependencies.isRateLimited()) {
    return { status: "rate-limited" };
  }

  const admin = await dependencies.findActiveAdmin(employeeNumber);
  if (!admin) {
    await dependencies.recordFailedAttempt();
    return { status: "not-authorized" };
  }

  await dependencies.clearFailedAttempts();
  return { status: "authenticated", admin };
}
