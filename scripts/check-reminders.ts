#!/usr/bin/env tsx

/**
 * Cron job to check for overdue detention cases and send Slack reminders
 *
 * Run this script periodically (e.g., hourly via cron or a scheduler)
 * Example cron: 0 * * * * cd /path/to/app && npm run cron:reminders
 */

import { PrismaClient, DetentionStatus } from '@prisma/client';
import { sendSlackReminder, getChannelForReminderType } from '../lib/slack';

const prisma = new PrismaClient();

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

interface ReminderCheck {
  status: DetentionStatus;
  dateField: string;
  daysOverdue: number;
  channelType: 'detention' | 'ar' | 'cs_ar' | 'ops';
  message: string;
}

const REMINDER_RULES: ReminderCheck[] = [
  {
    status: DetentionStatus.REQUESTED,
    dateField: 'requestedDate',
    daysOverdue: 7,
    channelType: 'detention',
    message: 'Request pending approval for over 7 days',
  },
  {
    status: DetentionStatus.APPROVED,
    dateField: 'createdAt', // Use event timestamp for approved
    daysOverdue: 2,
    channelType: 'ar',
    message: 'Approved over 48 hours ago, not yet invoiced',
  },
  {
    status: DetentionStatus.INVOICED,
    dateField: 'invoicedDate',
    daysOverdue: 30,
    channelType: 'cs_ar',
    message: 'Invoice outstanding for over 30 days',
  },
  {
    status: DetentionStatus.PAID,
    dateField: 'paymentDate',
    daysOverdue: 2,
    channelType: 'ops',
    message: 'Payment received over 48 hours ago, not entered in TMS',
  },
];

async function checkReminders() {
  console.log('[Reminders] Starting reminder check at', new Date().toISOString());

  for (const rule of REMINDER_RULES) {
    console.log(`[Reminders] Checking ${rule.status} cases...`);

    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - rule.daysOverdue);

      // Build where clause based on status
      const whereClause: Record<string, unknown> = {
        status: rule.status,
      };

      // For APPROVED status, we need to check the event timestamp
      // For other statuses, use the date field directly
      if (rule.status === DetentionStatus.APPROVED) {
        // Find cases where the last APPROVED event is older than cutoff
        const cases = await prisma.detentionCase.findMany({
          where: { status: DetentionStatus.APPROVED },
          include: {
            load: true,
            events: {
              where: { eventType: 'STATUS_CHANGE', newValue: { path: ['status'], equals: 'APPROVED' } },
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        });

        // Filter to those with approval event older than cutoff
        const overdueCases = cases.filter(c => {
          const approvalEvent = c.events[0];
          return approvalEvent && approvalEvent.createdAt <= cutoffDate;
        });

        await processOverdueCases(overdueCases, rule, cutoffDate);
      } else {
        // For other statuses, use the date field directly
        whereClause[rule.dateField] = {
          lte: cutoffDate,
        };

        const cases = await prisma.detentionCase.findMany({
          where: whereClause,
          include: {
            load: true,
          },
        });

        await processOverdueCases(cases, rule, cutoffDate);
      }
    } catch (error) {
      console.error(`[Reminders] Error checking ${rule.status} cases:`, error);
    }
  }

  console.log('[Reminders] Reminder check completed at', new Date().toISOString());
}

async function processOverdueCases(
  cases: Array<{ id: string; loadId: string; load: { facility: string }; status: DetentionStatus }>,
  rule: ReminderCheck,
  cutoffDate: Date
) {
  if (cases.length === 0) {
    console.log(`[Reminders] No overdue ${rule.status} cases found`);
    return;
  }

  console.log(`[Reminders] Found ${cases.length} overdue ${rule.status} cases`);

  const channelId = getChannelForReminderType(rule.channelType);
  if (!channelId) {
    console.warn(
      `[Reminders] Channel not configured for ${rule.channelType}, skipping notifications`
    );
    return;
  }

  for (const detentionCase of cases) {
    const caseUrl = `${APP_URL}/cases/${detentionCase.id}`;

    await sendSlackReminder(channelId, {
      loadId: detentionCase.loadId,
      facility: detentionCase.load.facility,
      status: detentionCase.status,
      overdueMessage: rule.message,
      caseUrl,
    });

    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 100));
  }
}

// Run the check
checkReminders()
  .catch((error) => {
    console.error('[Reminders] Fatal error:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
