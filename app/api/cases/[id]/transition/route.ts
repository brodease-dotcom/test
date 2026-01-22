import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  getAuthFromHeaders,
  getAuthUser,
  hasPermission,
  canViewCase,
} from '@/lib/auth';
import {
  isValidTransition,
  validateStatusFields,
  getValidNextStatuses,
} from '@/lib/state-machine';
import { syncToGoogleSheets } from '@/lib/google-sheets';
import { DetentionStatus } from '@prisma/client';

/**
 * POST /api/cases/:id/transition
 * Transition case to a new status with validation
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const email = getAuthFromHeaders(request.headers);
  const user = await getAuthUser(email);

  if (!user || !hasPermission(user, 'transition')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { to_status, patch_fields = {} } = body;

    if (!to_status) {
      return NextResponse.json(
        { error: 'Missing required field: to_status' },
        { status: 400 }
      );
    }

    // Validate status value
    if (!Object.values(DetentionStatus).includes(to_status)) {
      return NextResponse.json(
        { error: `Invalid status: ${to_status}` },
        { status: 400 }
      );
    }

    // Get existing case
    const existingCase = await prisma.detentionCase.findUnique({
      where: { id },
      include: { load: true },
    });

    if (!existingCase) {
      return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    }

    // Check permissions
    if (!canViewCase(user, existingCase)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const currentStatus = existingCase.status;

    // Check if already at target status
    if (currentStatus === to_status) {
      return NextResponse.json(
        { error: `Case is already in ${to_status} status` },
        { status: 400 }
      );
    }

    // Validate transition
    if (!isValidTransition(currentStatus, to_status)) {
      const validNext = getValidNextStatuses(currentStatus);
      return NextResponse.json(
        {
          error: `Invalid transition from ${currentStatus} to ${to_status}`,
          validNextStatuses: validNext,
        },
        { status: 400 }
      );
    }

    // Prepare update data with status-specific fields
    const updateData: Record<string, unknown> = {
      status: to_status,
      ...patch_fields,
    };

    // Add automatic timestamp fields based on target status
    const now = new Date();
    switch (to_status) {
      case DetentionStatus.REQUESTED:
        if (!updateData.requestedDate) {
          updateData.requestedDate = now;
        }
        break;
      case DetentionStatus.INVOICED:
        if (!updateData.invoicedDate) {
          updateData.invoicedDate = now;
        }
        break;
      case DetentionStatus.PAID:
        if (!updateData.paymentDate) {
          updateData.paymentDate = now;
        }
        break;
      case DetentionStatus.ENTERED_IN_TMS:
        if (!updateData.tmsEntryDate) {
          updateData.tmsEntryDate = now;
        }
        break;
      case DetentionStatus.DRIVER_PAID:
        if (!updateData.driverPaidDate) {
          updateData.driverPaidDate = now;
        }
        break;
    }

    // Validate required fields for the new status
    const validation = validateStatusFields(to_status, updateData);
    if (!validation.valid) {
      return NextResponse.json(
        { error: 'Validation failed', errors: validation.errors },
        { status: 400 }
      );
    }

    // Perform the transition
    const updatedCase = await prisma.detentionCase.update({
      where: { id },
      data: updateData,
      include: { load: true },
    });

    // Log the transition event
    await prisma.event.create({
      data: {
        detentionCaseId: id,
        eventType: 'STATUS_CHANGE',
        actor: user.email,
        oldValue: { status: currentStatus, ...existingCase },
        newValue: { status: to_status, ...updateData },
      },
    });

    // Sync to Google Sheets
    await syncToGoogleSheets(updatedCase);

    return NextResponse.json({
      case: updatedCase,
      message: `Successfully transitioned from ${currentStatus} to ${to_status}`,
    });
  } catch (error) {
    console.error('Failed to transition case:', error);
    return NextResponse.json(
      { error: 'Failed to transition case' },
      { status: 500 }
    );
  }
}
