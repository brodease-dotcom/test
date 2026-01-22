#!/usr/bin/env tsx

/**
 * Cron daemon that runs reminder checks every hour
 *
 * Usage: npm run cron:daemon
 */

import cron from 'node-cron';
import { execSync } from 'child_process';

console.log('[Cron Daemon] Starting detention reminder cron daemon');
console.log('[Cron Daemon] Will check for reminders every hour');

// Run every hour at the top of the hour
cron.schedule('0 * * * *', () => {
  console.log('[Cron Daemon] Running hourly reminder check...');
  try {
    execSync('tsx scripts/check-reminders.ts', { stdio: 'inherit' });
  } catch (error) {
    console.error('[Cron Daemon] Reminder check failed:', error);
  }
});

// Also run immediately on startup
console.log('[Cron Daemon] Running initial reminder check...');
try {
  execSync('tsx scripts/check-reminders.ts', { stdio: 'inherit' });
} catch (error) {
  console.error('[Cron Daemon] Initial reminder check failed:', error);
}

console.log('[Cron Daemon] Daemon is running. Press Ctrl+C to stop.');

// Keep the process alive
process.on('SIGINT', () => {
  console.log('\n[Cron Daemon] Shutting down gracefully...');
  process.exit(0);
});
