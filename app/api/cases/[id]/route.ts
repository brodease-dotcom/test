import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  getAuthFromHeaders,
  getAuthUser,
  hasPermission,
  redactForDriver,
  canViewCase,
} from '@/lib/auth';
import { syncToGoogleSheets } from '@/lib/google-sheets';

/**
 * GET /api/cases/:id
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const email = getAuthFromHeaders(request.headers);
  const user = await getAuthUser(email);

  if (!user || !hasPermission(user, 'read')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const detentionCase = await prisma.detentionCase.findUnique({
      where: { id },
      include: {
        load: true,
        events: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!detentionCase) {
      return NextResponse.json({ error: 'Case not found' }, { status: 404 });
    }

    // Check if user can view this case
    if (!canViewCase(user, detentionCase)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Redact for drivers
    const caseData = user.role === 'DRIVER'
      ? redactForDriver(user, detentionCase)
      : detentionCase;

    return NextResponse.json({ case: caseData });
  } catch (error) {
    console.error('Failed to fetch case:', error);
    return NextResponse.json(
      { error: 'Failed to fetch case' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/cases/:id
 * Update case fields (non-status changes)
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const email = getAuthFromHeaders(request.headers);
  const user = await getAuthUser(email);

  if (!user || !hasPermission(user, 'update')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();

    // Don't allow status changes via PATCH - use /transition endpoint
    if (body.status) {
      return NextResponse.json(
        { error: 'Use /api/cases/:id/transition endpoint to change status' },
        { status: 400 }
      );
    }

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

    // Build update data
    const updateData: Record<string, unknown> = {};
    const allowedFields = [
      'detentionMinutes',
      'detentionAmount',
      'notes',
      'approvalReference',
      'invoiceNumber',
      'paymentReference',
    ];

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    // Update case
    const updatedCase = await prisma.detentionCase.update({
      where: { id },
      data: updateData,
      include: { load: true },
    });

    // Log event if there were changes
    if (Object.keys(updateData).length > 0) {
      await prisma.event.create({
        data: {
          detentionCaseId: id,
          eventType: 'FIELD_UPDATE',
          actor: user.email,
          oldValue: existingCase,
          newValue: updateData,
        },
      });
    }

    // Sync to Google Sheets
    await syncToGoogleSheets(updatedCase);

    return NextResponse.json({ case: updatedCase });
  } catch (error) {
    console.error('Failed to update case:', error);
    return NextResponse.json(
      { error: 'Failed to update case' },
      { status: 500 }
    );
  }
}
