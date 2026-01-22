import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthFromHeaders, getAuthUser, hasPermission, redactForDriver } from '@/lib/auth';
import { syncToGoogleSheets } from '@/lib/google-sheets';
import { DetentionStatus } from '@prisma/client';

/**
 * GET /api/cases
 * Query params: load_id, driver_id, facility, status
 */
export async function GET(request: NextRequest) {
  const email = getAuthFromHeaders(request.headers);
  const user = await getAuthUser(email);

  if (!user || !hasPermission(user, 'read')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const loadId = searchParams.get('load_id');
  const driverId = searchParams.get('driver_id');
  const facility = searchParams.get('facility');
  const status = searchParams.get('status');

  try {
    const cases = await prisma.detentionCase.findMany({
      where: {
        ...(loadId && { loadId }),
        ...(status && { status: status as DetentionStatus }),
        load: {
          ...(driverId && { driverId }),
          ...(facility && { facility: { contains: facility, mode: 'insensitive' } }),
        },
      },
      include: {
        load: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    // Filter cases for drivers (only their own)
    const filteredCases = cases.filter((c) => {
      if (user.role !== 'DRIVER') return true;
      return c.load.driverId === user.id || c.load.driverId === user.email;
    });

    // Redact sensitive fields for drivers
    const redactedCases = filteredCases.map((c) => {
      const caseData = { ...c };
      if (user.role === 'DRIVER') {
        return redactForDriver(user, caseData);
      }
      return caseData;
    });

    return NextResponse.json({ cases: redactedCases });
  } catch (error) {
    console.error('Failed to fetch cases:', error);
    return NextResponse.json(
      { error: 'Failed to fetch cases' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/cases
 * Create or upsert a detention case
 */
export async function POST(request: NextRequest) {
  const email = getAuthFromHeaders(request.headers);
  const user = await getAuthUser(email);

  if (!user || !hasPermission(user, 'create')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();

    const {
      loadId,
      customer,
      driverId,
      facility,
      arrivalTime,
      departureTime,
      detentionMinutes,
      detentionAmount,
      notes,
    } = body;

    if (!loadId || !customer || !facility) {
      return NextResponse.json(
        { error: 'Missing required fields: loadId, customer, facility' },
        { status: 400 }
      );
    }

    // Upsert load
    const load = await prisma.load.upsert({
      where: { id: loadId },
      create: {
        id: loadId,
        customer,
        driverId,
        facility,
        arrivalTime: arrivalTime ? new Date(arrivalTime) : null,
        departureTime: departureTime ? new Date(departureTime) : null,
      },
      update: {
        customer,
        driverId,
        facility,
        arrivalTime: arrivalTime ? new Date(arrivalTime) : null,
        departureTime: departureTime ? new Date(departureTime) : null,
      },
    });

    // Check if detention case already exists
    const existingCase = await prisma.detentionCase.findUnique({
      where: { loadId },
      include: { load: true },
    });

    if (existingCase) {
      return NextResponse.json(
        { error: 'Detention case already exists for this load', case: existingCase },
        { status: 409 }
      );
    }

    // Create detention case
    const detentionCase = await prisma.detentionCase.create({
      data: {
        loadId,
        status: DetentionStatus.IDENTIFIED,
        detentionMinutes,
        detentionAmount,
        notes,
      },
      include: {
        load: true,
      },
    });

    // Create initial event
    await prisma.event.create({
      data: {
        detentionCaseId: detentionCase.id,
        eventType: 'STATUS_CHANGE',
        actor: user.email,
        oldValue: null,
        newValue: { status: 'IDENTIFIED' },
      },
    });

    // Sync to Google Sheets
    await syncToGoogleSheets(detentionCase);

    return NextResponse.json({ case: detentionCase }, { status: 201 });
  } catch (error) {
    console.error('Failed to create case:', error);
    return NextResponse.json(
      { error: 'Failed to create case' },
      { status: 500 }
    );
  }
}
