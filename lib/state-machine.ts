import { DetentionStatus } from '@prisma/client';

// Valid state transitions map
export const VALID_TRANSITIONS: Record<DetentionStatus, DetentionStatus[]> = {
  IDENTIFIED: [DetentionStatus.REQUESTED],
  REQUESTED: [DetentionStatus.APPROVED],
  APPROVED: [DetentionStatus.INVOICED],
  INVOICED: [DetentionStatus.PAID],
  PAID: [DetentionStatus.ENTERED_IN_TMS],
  ENTERED_IN_TMS: [DetentionStatus.DRIVER_PAID],
  DRIVER_PAID: [], // Terminal state
};

/**
 * Validates if a status transition is allowed
 */
export function isValidTransition(
  from: DetentionStatus,
  to: DetentionStatus
): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

/**
 * Gets the list of valid next statuses for a given status
 */
export function getValidNextStatuses(
  currentStatus: DetentionStatus
): DetentionStatus[] {
  return VALID_TRANSITIONS[currentStatus];
}

/**
 * Validates that required fields are present for a given status
 */
export function validateStatusFields(
  status: DetentionStatus,
  data: Record<string, unknown>
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  switch (status) {
    case DetentionStatus.REQUESTED:
      if (!data.requestedDate) {
        errors.push('requestedDate is required for REQUESTED status');
      }
      break;

    case DetentionStatus.APPROVED:
      if (!data.approvedAmount) {
        errors.push('approvedAmount is required for APPROVED status');
      }
      break;

    case DetentionStatus.INVOICED:
      if (!data.invoicedDate) {
        errors.push('invoicedDate is required for INVOICED status');
      }
      if (!data.invoiceNumber) {
        errors.push('invoiceNumber is required for INVOICED status');
      }
      break;

    case DetentionStatus.PAID:
      if (!data.paymentDate) {
        errors.push('paymentDate is required for PAID status');
      }
      break;

    case DetentionStatus.ENTERED_IN_TMS:
      if (!data.tmsEntryDate) {
        errors.push('tmsEntryDate is required for ENTERED_IN_TMS status');
      }
      break;

    case DetentionStatus.DRIVER_PAID:
      if (!data.driverPaidDate) {
        errors.push('driverPaidDate is required for DRIVER_PAID status');
      }
      break;
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
