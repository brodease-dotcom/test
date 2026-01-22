# Detention Pay Tracker MVP

Internal web application for managing detention pay claims as a state machine with Slack reminders and Google Sheets sync.

## Overview

This MVP application tracks detention pay for PCA mills through a strict state machine workflow:
- **IDENTIFIED** → **REQUESTED** → **APPROVED** → **INVOICED** → **PAID** → **ENTERED_IN_TMS** → **DRIVER_PAID**

### Key Features

- ✅ State machine enforcement with validation
- ✅ Immutable event logging for all transitions
- ✅ Automated Slack reminders for overdue cases
- ✅ Bi-directional Google Sheets sync
- ✅ Role-based access control (CS, AR, OPS, LEADERSHIP, DRIVER)
- ✅ Driver view with amount field redaction
- ✅ REST API with validation
- ✅ Web UI for case management

## Tech Stack

- **Frontend**: Next.js 16 (App Router) + TypeScript + Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: PostgreSQL + Prisma ORM
- **Integrations**: Slack Web API, Google Sheets API
- **Cron**: node-cron for reminder scheduling

## Prerequisites

- Node.js 20+ and npm
- PostgreSQL 14+
- Slack Bot Token (for reminders)
- Google Service Account (for Sheets sync)

## Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/detention_pay?schema=public"

# Slack Integration
SLACK_BOT_TOKEN="xoxb-your-bot-token"
SLACK_DETENTION_CHANNEL_ID="C1234567890"
SLACK_AR_CHANNEL_ID="C1234567891"
SLACK_CS_AR_CHANNEL_ID="C1234567892"
SLACK_OPS_CHANNEL_ID="C1234567893"

# Google Sheets Integration
GOOGLE_SERVICE_ACCOUNT_EMAIL="your-service-account@project.iam.gserviceaccount.com"
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_PRIVATE_KEY\n-----END PRIVATE KEY-----"
GOOGLE_SHEET_ID="your-sheet-id-here"
GOOGLE_SHEET_TAB_NAME="Detention Tracking"

# Auth (simple token for MVP)
AUTH_ALLOWED_EMAILS="admin@company.com,cs@company.com,ar@company.com"
AUTH_SECRET="change-me-in-production"

# App URL
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### Getting Slack Credentials

1. Create a Slack App at https://api.slack.com/apps
2. Add OAuth scopes: `chat:write`, `chat:write.public`
3. Install app to workspace and copy the Bot Token
4. Get channel IDs by right-clicking channels → View Channel Details

### Getting Google Sheets Credentials

1. Create a Google Cloud Project
2. Enable Google Sheets API
3. Create a Service Account and download JSON key
4. Extract `client_email` and `private_key` from the JSON
5. Share your Google Sheet with the service account email
6. Copy the Sheet ID from the URL

## Installation

```bash
# Install dependencies
npm install

# Generate Prisma client
npm run db:generate

# Run migrations (creates tables)
npm run db:migrate

# Seed sample data
npm run db:seed
```

## Running the Application

### Development Mode

```bash
# Start the Next.js dev server
npm run dev

# The app will be available at http://localhost:3000
```

### Production Mode

```bash
# Build the application
npm run build

# Start production server
npm start
```

## Running Cron Jobs

### Option 1: Manual Run (for testing)

```bash
# Run reminder check once
npm run cron:reminders
```

### Option 2: Daemon Mode (runs hourly)

```bash
# Start the cron daemon (runs checks every hour)
npm run cron:daemon
```

### Option 3: System Cron (production)

Add to your crontab:

```bash
# Run every hour
0 * * * * cd /path/to/app && npm run cron:reminders
```

## Reminder Rules

The cron job checks for overdue cases and sends Slack notifications:

| Status | Condition | Overdue After | Notifies |
|--------|-----------|---------------|----------|
| REQUESTED | Not approved | 7 days | #detention channel |
| APPROVED | Not invoiced | 48 hours | AR channel |
| INVOICED | Not paid | 30 days | CS+AR channel |
| PAID | Not entered in TMS | 48 hours | OPS channel |

## Database Schema

### Tables

- **loads**: Load information (load_id, customer, facility, driver, times)
- **detention_cases**: Case data with status and stage-specific fields
- **events**: Immutable audit log of all changes
- **users**: User accounts with roles

### State Machine

```
IDENTIFIED
    ↓
REQUESTED (requires: requestedDate)
    ↓
APPROVED (requires: approvedAmount)
    ↓
INVOICED (requires: invoicedDate, invoiceNumber)
    ↓
PAID (requires: paymentDate)
    ↓
ENTERED_IN_TMS (requires: tmsEntryDate)
    ↓
DRIVER_PAID (requires: driverPaidDate) [TERMINAL]
```

## API Endpoints

### Authentication

All endpoints require authentication via header:
- `X-User-Email: your.email@company.com`
- OR `Authorization: Bearer your.email@company.com`

### Endpoints

```
GET    /api/cases                    # List cases (supports filters)
POST   /api/cases                    # Create new case
GET    /api/cases/:id                # Get case details with events
PATCH  /api/cases/:id                # Update case fields
POST   /api/cases/:id/transition     # Transition to new status
```

### Example: Create a Case

```bash
curl -X POST http://localhost:3000/api/cases \
  -H "Content-Type: application/json" \
  -H "X-User-Email: cs@company.com" \
  -d '{
    "loadId": "1249C620C12031",
    "customer": "PCA - Wallula",
    "facility": "PCA Wallula Mill",
    "driverId": "DRV001",
    "detentionMinutes": 180,
    "detentionAmount": 150.00,
    "notes": "Excessive wait time"
  }'
```

### Example: Transition Status

```bash
curl -X POST http://localhost:3000/api/cases/{id}/transition \
  -H "Content-Type: application/json" \
  -H "X-User-Email: cs@company.com" \
  -d '{
    "to_status": "REQUESTED"
  }'
```

## User Roles

| Role | Permissions |
|------|-------------|
| **CS** | Create cases, request approval, view all |
| **AR** | Invoice cases, record payments, view all |
| **OPS** | Mark TMS entry, driver payments, view all |
| **LEADERSHIP** | Full access, view all |
| **DRIVER** | Read-only, own cases only, amounts hidden |

## UI Usage

### Login

1. Navigate to http://localhost:3000
2. Enter your email (must be in users table)
3. Click Login

### Search Cases

Use filters:
- Load ID (exact match)
- Status (dropdown)
- Facility (partial match)
- Driver ID (exact match)

### View Case Details

1. Click "View Details" on any case
2. See current status and all fields
3. View timeline of all events

### Transition Status

1. Click "Change Status" button
2. Select target status from dropdown (only valid transitions shown)
3. Fill in required fields (e.g., invoice number for INVOICED)
4. Click "Confirm Transition"

## Seeded Test Data

The seed script creates:
- 6 users (admin, CS, AR, OPS, 2 drivers)
- 5 loads with detention cases across different statuses
- Multiple events per case showing history

Test users:
- `admin@company.com` (LEADERSHIP)
- `cs@company.com` (CS)
- `ar@company.com` (AR)
- `ops@company.com` (OPS)
- `driver1@company.com` (DRIVER)
- `driver2@company.com` (DRIVER)

## Google Sheets Sync

Every case creation or update automatically syncs to Google Sheets:
- Creates new row if load_id doesn't exist
- Updates existing row if load_id matches
- Columns: Load, Customer, Facility, Status, Requested Date, Approved Amount, Invoiced Date, Invoice #, Payment Date, Notes

To initialize sheet headers:
```typescript
import { initializeGoogleSheets } from './lib/google-sheets';
await initializeGoogleSheets();
```

## Development Commands

```bash
npm run dev              # Start dev server
npm run build            # Build for production
npm run start            # Start production server
npm run lint             # Run ESLint

npm run db:migrate       # Run migrations
npm run db:generate      # Generate Prisma client
npm run db:seed          # Seed database
npm run db:studio        # Open Prisma Studio

npm run cron:reminders   # Run reminder check once
npm run cron:daemon      # Start cron daemon
```

## Project Structure

```
/app
  /api/cases            # API routes
  /cases/[id]           # Case detail page
  page.tsx              # Home page (list view)
  layout.tsx            # Root layout
/lib
  prisma.ts             # Prisma client
  auth.ts               # Authentication & authorization
  state-machine.ts      # State transition validation
  slack.ts              # Slack integration
  google-sheets.ts      # Google Sheets sync
/prisma
  schema.prisma         # Database schema
  seed.ts               # Seed data script
/scripts
  check-reminders.ts    # Reminder cron job
  cron-daemon.ts        # Cron daemon
```

## Troubleshooting

### Database Connection Issues

```bash
# Check PostgreSQL is running
pg_isready

# Test connection
psql postgresql://user:password@localhost:5432/detention_pay
```

### Prisma Issues

```bash
# Reset database (WARNING: deletes all data)
npx prisma migrate reset

# Regenerate client
npm run db:generate
```

### Slack Notifications Not Sending

- Verify `SLACK_BOT_TOKEN` is correct
- Check bot has `chat:write` permissions
- Ensure bot is added to channels
- Verify channel IDs are correct

### Google Sheets Sync Failing

- Verify service account email and private key
- Ensure sheet is shared with service account
- Check sheet ID is correct
- Verify API is enabled in Google Cloud Console

## Future Enhancements (Post-MVP)

- [ ] Proper OAuth authentication (Google/Microsoft)
- [ ] Email notifications
- [ ] Customer portal for self-service
- [ ] Multi-stop detention support
- [ ] QuickBooks API integration
- [ ] TMS API integration
- [ ] Advanced reporting and analytics
- [ ] Bulk import from CSV/Excel
- [ ] Attachment support (PODs, etc.)

## License

Internal use only - Proprietary

## Support

For issues or questions, contact the development team.
