import { WebClient } from '@slack/web-api';

let slackClient: WebClient | null = null;

/**
 * Get or initialize Slack client
 */
function getSlackClient(): WebClient {
  if (slackClient) return slackClient;

  const token = process.env.SLACK_BOT_TOKEN;
  if (!token) {
    throw new Error('SLACK_BOT_TOKEN not configured');
  }

  slackClient = new WebClient(token);
  return slackClient;
}

interface SlackReminderParams {
  loadId: string;
  facility: string;
  status: string;
  overdueMessage: string;
  caseUrl: string;
}

/**
 * Send a Slack reminder notification
 */
export async function sendSlackReminder(
  channelId: string,
  params: SlackReminderParams
): Promise<void> {
  if (!process.env.SLACK_BOT_TOKEN) {
    console.warn('SLACK_BOT_TOKEN not configured, skipping Slack notification');
    return;
  }

  try {
    const client = getSlackClient();

    await client.chat.postMessage({
      channel: channelId,
      text: `🚨 Detention Case Reminder: ${params.loadId}`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: '🚨 Detention Case Reminder',
            emoji: true,
          },
        },
        {
          type: 'section',
          fields: [
            {
              type: 'mrkdwn',
              text: `*Load ID:*\n${params.loadId}`,
            },
            {
              type: 'mrkdwn',
              text: `*Facility:*\n${params.facility}`,
            },
            {
              type: 'mrkdwn',
              text: `*Current Status:*\n${params.status}`,
            },
            {
              type: 'mrkdwn',
              text: `*Issue:*\n${params.overdueMessage}`,
            },
          ],
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: {
                type: 'plain_text',
                text: 'View Case',
                emoji: true,
              },
              url: params.caseUrl,
              action_id: 'view_case',
            },
          ],
        },
      ],
    });

    console.log(
      `[Slack] Sent reminder for ${params.loadId} to channel ${channelId}`
    );
  } catch (error) {
    console.error('[Slack] Failed to send reminder:', error);
    // Don't throw - we don't want to fail the cron job if one notification fails
  }
}

/**
 * Get channel ID from environment based on reminder type
 */
export function getChannelForReminderType(
  type: 'detention' | 'ar' | 'cs_ar' | 'ops'
): string | undefined {
  switch (type) {
    case 'detention':
      return process.env.SLACK_DETENTION_CHANNEL_ID;
    case 'ar':
      return process.env.SLACK_AR_CHANNEL_ID;
    case 'cs_ar':
      return process.env.SLACK_CS_AR_CHANNEL_ID;
    case 'ops':
      return process.env.SLACK_OPS_CHANNEL_ID;
    default:
      return undefined;
  }
}
