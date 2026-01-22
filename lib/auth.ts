import { UserRole } from '@prisma/client';
import { prisma } from './prisma';

export interface AuthUser {
  email: string;
  role: UserRole;
  id: string;
}

/**
 * Simple auth check - for MVP, just verify email is in allowed list
 * In production, this would validate a proper JWT or session
 */
export async function getAuthUser(
  emailOrToken: string | null
): Promise<AuthUser | null> {
  if (!emailOrToken) return null;

  // For MVP: just treat it as an email and look up the user
  const user = await prisma.user.findUnique({
    where: { email: emailOrToken },
  });

  if (!user) return null;

  return {
    email: user.email,
    role: user.role,
    id: user.id,
  };
}

/**
 * Extract auth token/email from request headers
 */
export function getAuthFromHeaders(headers: Headers): string | null {
  // Check for Authorization header
  const authHeader = headers.get('authorization');
  if (authHeader) {
    // Support both "Bearer <email>" and just "<email>"
    const token = authHeader.replace(/^Bearer\s+/i, '');
    return token;
  }

  // Check for custom X-User-Email header (for MVP convenience)
  return headers.get('x-user-email');
}

/**
 * Check if user has permission to perform an action
 */
export function hasPermission(
  user: AuthUser | null,
  action: 'read' | 'create' | 'update' | 'transition'
): boolean {
  if (!user) return false;

  // Drivers can only read
  if (user.role === UserRole.DRIVER) {
    return action === 'read';
  }

  // All internal roles can do everything
  return true;
}

/**
 * Redact sensitive fields from case data for drivers
 */
export function redactForDriver(
  user: AuthUser | null,
  data: Record<string, unknown>
): Record<string, unknown> {
  if (!user || user.role !== UserRole.DRIVER) {
    return data;
  }

  // Remove all amount/payment fields for drivers
  const redacted = { ...data };
  delete redacted.detentionAmount;
  delete redacted.approvedAmount;
  delete redacted.paymentReference;

  return redacted;
}

/**
 * Filter cases that a user can view
 */
export function canViewCase(
  user: AuthUser | null,
  caseData: { load?: { driverId?: string | null } }
): boolean {
  if (!user) return false;

  // Internal roles can view all cases
  if (user.role !== UserRole.DRIVER) {
    return true;
  }

  // Drivers can only view their own cases
  // For drivers, user.id should match the driverId pattern
  // In a real system, you'd have a proper driver table and FK
  // For MVP, we'll assume driver user emails contain driver ID or use a lookup
  return caseData.load?.driverId === user.id || caseData.load?.driverId === user.email;
}
