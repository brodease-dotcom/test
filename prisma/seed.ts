import { PrismaClient, UserRole, DetentionStatus } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting seed...');

  // Clear existing data (in reverse order of dependencies)
  await prisma.event.deleteMany();
  await prisma.detentionCase.deleteMany();
  await prisma.load.deleteMany();
  await prisma.user.deleteMany();

  // Create users
  console.log('Creating users...');
  const users = await Promise.all([
    prisma.user.create({
      data: {
        email: 'admin@company.com',
        role: UserRole.LEADERSHIP,
        slackId: 'U123ADMIN',
      },
    }),
    prisma.user.create({
      data: {
        email: 'cs@company.com',
        role: UserRole.CS,
        slackId: 'U123CS',
      },
    }),
    prisma.user.create({
      data: {
        email: 'ar@company.com',
        role: UserRole.AR,
        slackId: 'U123AR',
      },
    }),
    prisma.user.create({
      data: {
        email: 'ops@company.com',
        role: UserRole.OPS,
        slackId: 'U123OPS',
      },
    }),
    prisma.user.create({
      data: {
        email: 'driver1@company.com',
        role: UserRole.DRIVER,
        slackId: 'U123DRIVER1',
      },
    }),
    prisma.user.create({
      data: {
        email: 'driver2@company.com',
        role: UserRole.DRIVER,
        slackId: 'U123DRIVER2',
      },
    }),
  ]);

  console.log(`✓ Created ${users.length} users`);

  // Create loads
  console.log('Creating loads...');
  const now = new Date();
  const loads = await Promise.all([
    prisma.load.create({
      data: {
        id: '1249C620C12026',
        customer: 'PCA - Wallula',
        driverId: 'DRV001',
        facility: 'PCA Wallula Mill',
        arrivalTime: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000), // 10 days ago
        departureTime: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000 + 4 * 60 * 60 * 1000), // 4 hours later
      },
    }),
    prisma.load.create({
      data: {
        id: '1249C620C12027',
        customer: 'PCA - Valdosta',
        driverId: 'DRV001',
        facility: 'PCA Valdosta Mill',
        arrivalTime: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
        departureTime: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000), // 3 hours later
      },
    }),
    prisma.load.create({
      data: {
        id: '1249C620C12028',
        customer: 'PCA - Jackson',
        driverId: 'DRV002',
        facility: 'PCA Jackson Mill',
        arrivalTime: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
        departureTime: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000 + 5 * 60 * 60 * 1000), // 5 hours later
      },
    }),
    prisma.load.create({
      data: {
        id: '1249C620C12029',
        customer: 'PCA - Filer City',
        driverId: 'DRV002',
        facility: 'PCA Filer City Mill',
        arrivalTime: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
        departureTime: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000), // 2 hours later
      },
    }),
    prisma.load.create({
      data: {
        id: '1249C620C12030',
        customer: 'PCA - Wallula',
        driverId: 'DRV001',
        facility: 'PCA Wallula Mill',
        arrivalTime: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
        departureTime: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000 + 6 * 60 * 60 * 1000), // 6 hours later
      },
    }),
  ]);

  console.log(`✓ Created ${loads.length} loads`);

  // Create detention cases
  console.log('Creating detention cases...');

  // Case 1: IDENTIFIED (just identified)
  const case1 = await prisma.detentionCase.create({
    data: {
      loadId: '1249C620C12026',
      status: DetentionStatus.IDENTIFIED,
      detentionMinutes: 240, // 4 hours
      detentionAmount: 200.00,
      notes: 'Excessive wait time at facility. Driver reported delays.',
    },
  });

  await prisma.event.create({
    data: {
      detentionCaseId: case1.id,
      eventType: 'STATUS_CHANGE',
      actor: 'system',
      oldValue: null,
      newValue: { status: 'IDENTIFIED' },
    },
  });

  // Case 2: REQUESTED (8 days ago - should trigger reminder!)
  const case2 = await prisma.detentionCase.create({
    data: {
      loadId: '1249C620C12027',
      status: DetentionStatus.REQUESTED,
      detentionMinutes: 180, // 3 hours
      detentionAmount: 150.00,
      requestedDate: new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000),
      notes: 'Submitted for customer approval.',
    },
  });

  await prisma.event.createMany({
    data: [
      {
        detentionCaseId: case2.id,
        eventType: 'STATUS_CHANGE',
        actor: 'system',
        oldValue: null,
        newValue: { status: 'IDENTIFIED' },
        createdAt: new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000 - 1000),
      },
      {
        detentionCaseId: case2.id,
        eventType: 'STATUS_CHANGE',
        actor: 'cs@company.com',
        oldValue: { status: 'IDENTIFIED' },
        newValue: { status: 'REQUESTED', requestedDate: new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000) },
        createdAt: new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000),
      },
    ],
  });

  // Case 3: APPROVED (3 days ago - should trigger reminder!)
  const case3 = await prisma.detentionCase.create({
    data: {
      loadId: '1249C620C12028',
      status: DetentionStatus.APPROVED,
      detentionMinutes: 300, // 5 hours
      detentionAmount: 250.00,
      requestedDate: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
      approvedAmount: 225.00,
      approvalReference: 'PCA-APR-2026-001',
      notes: 'Customer approved partial amount.',
    },
  });

  await prisma.event.createMany({
    data: [
      {
        detentionCaseId: case3.id,
        eventType: 'STATUS_CHANGE',
        actor: 'system',
        oldValue: null,
        newValue: { status: 'IDENTIFIED' },
        createdAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000 - 2000),
      },
      {
        detentionCaseId: case3.id,
        eventType: 'STATUS_CHANGE',
        actor: 'cs@company.com',
        oldValue: { status: 'IDENTIFIED' },
        newValue: { status: 'REQUESTED', requestedDate: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000) },
        createdAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000 - 1000),
      },
      {
        detentionCaseId: case3.id,
        eventType: 'STATUS_CHANGE',
        actor: 'customer',
        oldValue: { status: 'REQUESTED' },
        newValue: { status: 'APPROVED', approvedAmount: 225.00, approvalReference: 'PCA-APR-2026-001' },
        createdAt: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
      },
    ],
  });

  // Case 4: INVOICED (2 days ago)
  const case4 = await prisma.detentionCase.create({
    data: {
      loadId: '1249C620C12029',
      status: DetentionStatus.INVOICED,
      detentionMinutes: 120, // 2 hours
      detentionAmount: 100.00,
      requestedDate: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000),
      approvedAmount: 100.00,
      approvalReference: 'PCA-APR-2026-002',
      invoicedDate: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      invoiceNumber: 'INV-2026-0042',
      notes: 'Invoice sent to customer.',
    },
  });

  await prisma.event.createMany({
    data: [
      {
        detentionCaseId: case4.id,
        eventType: 'STATUS_CHANGE',
        actor: 'system',
        oldValue: null,
        newValue: { status: 'IDENTIFIED' },
        createdAt: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000 - 3000),
      },
      {
        detentionCaseId: case4.id,
        eventType: 'STATUS_CHANGE',
        actor: 'cs@company.com',
        oldValue: { status: 'IDENTIFIED' },
        newValue: { status: 'REQUESTED', requestedDate: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000) },
        createdAt: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000 - 2000),
      },
      {
        detentionCaseId: case4.id,
        eventType: 'STATUS_CHANGE',
        actor: 'customer',
        oldValue: { status: 'REQUESTED' },
        newValue: { status: 'APPROVED', approvedAmount: 100.00, approvalReference: 'PCA-APR-2026-002' },
        createdAt: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
      },
      {
        detentionCaseId: case4.id,
        eventType: 'STATUS_CHANGE',
        actor: 'ar@company.com',
        oldValue: { status: 'APPROVED' },
        newValue: { status: 'INVOICED', invoicedDate: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000), invoiceNumber: 'INV-2026-0042' },
        createdAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      },
    ],
  });

  // Case 5: PAID (1 day ago)
  const case5 = await prisma.detentionCase.create({
    data: {
      loadId: '1249C620C12030',
      status: DetentionStatus.PAID,
      detentionMinutes: 360, // 6 hours
      detentionAmount: 300.00,
      requestedDate: new Date(now.getTime() - 35 * 24 * 60 * 60 * 1000),
      approvedAmount: 300.00,
      approvalReference: 'PCA-APR-2026-003',
      invoicedDate: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
      invoiceNumber: 'INV-2026-0041',
      paymentDate: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
      paymentReference: 'CHK-456789',
      notes: 'Payment received via check.',
    },
  });

  await prisma.event.createMany({
    data: [
      {
        detentionCaseId: case5.id,
        eventType: 'STATUS_CHANGE',
        actor: 'system',
        oldValue: null,
        newValue: { status: 'IDENTIFIED' },
        createdAt: new Date(now.getTime() - 35 * 24 * 60 * 60 * 1000),
      },
      {
        detentionCaseId: case5.id,
        eventType: 'STATUS_CHANGE',
        actor: 'cs@company.com',
        oldValue: { status: 'IDENTIFIED' },
        newValue: { status: 'REQUESTED' },
        createdAt: new Date(now.getTime() - 35 * 24 * 60 * 60 * 1000 + 1000),
      },
      {
        detentionCaseId: case5.id,
        eventType: 'STATUS_CHANGE',
        actor: 'customer',
        oldValue: { status: 'REQUESTED' },
        newValue: { status: 'APPROVED' },
        createdAt: new Date(now.getTime() - 32 * 24 * 60 * 60 * 1000),
      },
      {
        detentionCaseId: case5.id,
        eventType: 'STATUS_CHANGE',
        actor: 'ar@company.com',
        oldValue: { status: 'APPROVED' },
        newValue: { status: 'INVOICED' },
        createdAt: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
      },
      {
        detentionCaseId: case5.id,
        eventType: 'STATUS_CHANGE',
        actor: 'ar@company.com',
        oldValue: { status: 'INVOICED' },
        newValue: { status: 'PAID', paymentDate: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000), paymentReference: 'CHK-456789' },
        createdAt: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
      },
    ],
  });

  console.log('✓ Created 5 detention cases with events');
  console.log('');
  console.log('✅ Seed completed successfully!');
  console.log('');
  console.log('Summary:');
  console.log('  - 6 users (1 admin, 1 CS, 1 AR, 1 OPS, 2 drivers)');
  console.log('  - 5 loads');
  console.log('  - 5 detention cases across different statuses:');
  console.log('    • IDENTIFIED: 1');
  console.log('    • REQUESTED: 1 (overdue, should trigger reminder)');
  console.log('    • APPROVED: 1 (overdue, should trigger reminder)');
  console.log('    • INVOICED: 1');
  console.log('    • PAID: 1 (should trigger reminder to enter in TMS)');
  console.log('');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
