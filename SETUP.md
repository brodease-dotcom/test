# Quick Setup Guide

## Prerequisites Checklist

Before you can run this application, ensure you have:

- [ ] PostgreSQL installed and running
- [ ] Node.js 20+ and npm installed
- [ ] Database created: `detention_pay`
- [ ] Environment variables configured in `.env`

## Step-by-Step Setup

### 1. Database Setup

Create a PostgreSQL database:

```bash
createdb detention_pay
```

Or using psql:

```sql
CREATE DATABASE detention_pay;
```

### 2. Environment Configuration

Copy the example environment file and configure it:

```bash
cp .env.example .env
```

Edit `.env` and update:
- `DATABASE_URL` with your PostgreSQL connection string
- Slack credentials (optional for basic functionality)
- Google Sheets credentials (optional for basic functionality)

**Minimum required for testing:**
```env
DATABASE_URL="postgresql://user:password@localhost:5432/detention_pay"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Generate Prisma Client

This step is **critical** - the Prisma Client must be generated before the app can run or typecheck:

```bash
npm run db:generate
```

If you encounter errors with Prisma binaries download, try:

```bash
# Set environment variable to use alternate mirror
export PRISMA_BINARIES_MIRROR=https://prisma-builds.s3-eu-west-1.amazonaws.com
npm run db:generate

# Or ignore checksum errors (use with caution)
export PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING=1
npm run db:generate
```

### 5. Run Migrations

Create the database tables:

```bash
npm run db:migrate
```

You'll be prompted to name the migration. Suggested name: `init`

### 6. Seed Test Data

Populate the database with sample cases:

```bash
npm run db:seed
```

### 7. Start the Application

```bash
npm run dev
```

Visit http://localhost:3000 and login with one of the test users:
- `admin@company.com`
- `cs@company.com`
- `ar@company.com`
- `ops@company.com`

## Verification

### Check Database Connection

```bash
# Using npm script (recommended)
npm run db:studio

# Or directly with psql
psql postgresql://user:password@localhost:5432/detention_pay -c "SELECT * FROM users LIMIT 5;"
```

### TypeScript Compilation

Once Prisma client is generated, you can verify types:

```bash
npx tsc --noEmit
```

### Build for Production

```bash
npm run build
```

## Common Issues

### Error: "Module '@prisma/client' has no exported member"

**Solution:** Generate the Prisma client first:
```bash
npm run db:generate
```

### Error: "Can't reach database server"

**Solution:** Ensure PostgreSQL is running and `DATABASE_URL` is correct:
```bash
# Check PostgreSQL is running
pg_isready

# Test connection
psql $DATABASE_URL
```

### Error: "P3009: migrate found failed migration"

**Solution:** Reset the database (WARNING: deletes all data):
```bash
npx prisma migrate reset
```

### Error: "relation does not exist"

**Solution:** Run migrations:
```bash
npm run db:migrate
```

## Integration Setup (Optional)

### Slack Integration

1. Create Slack App: https://api.slack.com/apps
2. Add Bot Token Scopes: `chat:write`, `chat:write.public`
3. Install to workspace
4. Copy Bot User OAuth Token to `.env` as `SLACK_BOT_TOKEN`
5. Get channel IDs (right-click channel > View Details)
6. Add channel IDs to `.env`

Test the Slack integration:
```bash
npm run cron:reminders
```

### Google Sheets Integration

1. Create Google Cloud Project
2. Enable Google Sheets API
3. Create Service Account
4. Download JSON key file
5. Extract `client_email` and `private_key` from JSON
6. Add to `.env`
7. Create or open your Google Sheet
8. Share sheet with service account email (Editor permission)
9. Copy Sheet ID from URL to `.env`

## Development Workflow

1. Make schema changes in `prisma/schema.prisma`
2. Create migration: `npm run db:migrate`
3. Regenerate client: `npm run db:generate`
4. Restart dev server if running

## Next Steps

- [ ] Configure Slack integration
- [ ] Configure Google Sheets integration
- [ ] Review and customize user roles
- [ ] Set up production database
- [ ] Configure production environment variables
- [ ] Set up cron job for reminders
- [ ] Deploy to production environment

## Getting Help

- Check main [README.md](./README.md) for detailed documentation
- Review Prisma docs: https://www.prisma.io/docs
- Review Next.js docs: https://nextjs.org/docs
