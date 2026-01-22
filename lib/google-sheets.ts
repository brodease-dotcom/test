import { google } from 'googleapis';
import { DetentionCase, Load } from '@prisma/client';

type DetentionCaseWithLoad = DetentionCase & {
  load: Load;
};

let sheetsClient: ReturnType<typeof google.sheets> | null = null;

/**
 * Initialize Google Sheets API client
 */
function getSheetsClient() {
  if (sheetsClient) return sheetsClient;

  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (!email || !privateKey) {
    throw new Error(
      'Missing Google Sheets credentials: GOOGLE_SERVICE_ACCOUNT_EMAIL or GOOGLE_PRIVATE_KEY'
    );
  }

  const auth = new google.auth.JWT({
    email,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  sheetsClient = google.sheets({ version: 'v4', auth });
  return sheetsClient;
}

/**
 * Convert detention case to sheet row
 */
function caseToSheetRow(detentionCase: DetentionCaseWithLoad): unknown[] {
  return [
    detentionCase.loadId,
    detentionCase.load.customer,
    detentionCase.load.facility,
    detentionCase.status,
    detentionCase.requestedDate?.toISOString() ?? '',
    detentionCase.approvedAmount?.toString() ?? '',
    detentionCase.invoicedDate?.toISOString() ?? '',
    detentionCase.invoiceNumber ?? '',
    detentionCase.paymentDate?.toISOString() ?? '',
    detentionCase.notes ?? '',
  ];
}

/**
 * Sync a detention case to Google Sheets
 * Upserts a row based on load_id
 */
export async function syncToGoogleSheets(
  detentionCase: DetentionCaseWithLoad
): Promise<void> {
  const sheetId = process.env.GOOGLE_SHEET_ID;
  const tabName = process.env.GOOGLE_SHEET_TAB_NAME || 'Detention Tracking';

  if (!sheetId) {
    console.warn('GOOGLE_SHEET_ID not configured, skipping sync');
    return;
  }

  try {
    const sheets = getSheetsClient();

    // Get current data to find if row exists
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: `${tabName}!A:A`, // Get all load IDs
    });

    const rows = response.data.values || [];
    const rowIndex = rows.findIndex((row) => row[0] === detentionCase.loadId);

    const rowData = caseToSheetRow(detentionCase);

    if (rowIndex === -1) {
      // Append new row
      await sheets.spreadsheets.values.append({
        spreadsheetId: sheetId,
        range: `${tabName}!A:J`,
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [rowData],
        },
      });
      console.log(
        `[Google Sheets] Appended new row for load ${detentionCase.loadId}`
      );
    } else {
      // Update existing row (rowIndex + 1 because sheets are 1-indexed)
      const rowNumber = rowIndex + 1;
      await sheets.spreadsheets.values.update({
        spreadsheetId: sheetId,
        range: `${tabName}!A${rowNumber}:J${rowNumber}`,
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [rowData],
        },
      });
      console.log(
        `[Google Sheets] Updated row ${rowNumber} for load ${detentionCase.loadId}`
      );
    }
  } catch (error) {
    console.error('[Google Sheets] Sync failed:', error);
    // Don't throw - we don't want to fail the main operation if sheets sync fails
  }
}

/**
 * Initialize the Google Sheets with headers (call this once)
 */
export async function initializeGoogleSheets(): Promise<void> {
  const sheetId = process.env.GOOGLE_SHEET_ID;
  const tabName = process.env.GOOGLE_SHEET_TAB_NAME || 'Detention Tracking';

  if (!sheetId) {
    console.warn('GOOGLE_SHEET_ID not configured, skipping initialization');
    return;
  }

  try {
    const sheets = getSheetsClient();

    // Check if headers exist
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: sheetId,
      range: `${tabName}!A1:J1`,
    });

    if (!response.data.values || response.data.values.length === 0) {
      // Add headers
      await sheets.spreadsheets.values.update({
        spreadsheetId: sheetId,
        range: `${tabName}!A1:J1`,
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [
            [
              'Load',
              'Customer',
              'Facility',
              'Status',
              'Requested Date',
              'Approved Amount',
              'Invoiced Date',
              'Invoice #',
              'Payment Date',
              'Notes',
            ],
          ],
        },
      });
      console.log('[Google Sheets] Initialized with headers');
    }
  } catch (error) {
    console.error('[Google Sheets] Initialization failed:', error);
  }
}
