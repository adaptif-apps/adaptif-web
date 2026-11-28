/**
 * Logs chronological ticket activity events (ClickUp-style Activity stream).
 */
export async function logTicketActivity(
  sql: any,
  opts: {
    ticketId: number;
    userId: number | null;
    action: string;
    summary: string;
    isInternal?: boolean;
  }
) {
  try {
    await sql`
      INSERT INTO app_ticket_activity (ticket_id, user_id, action, summary, is_internal)
      VALUES (
        ${opts.ticketId},
        ${opts.userId},
        ${opts.action},
        ${opts.summary},
        ${Boolean(opts.isInternal)}
      )
    `;
  } catch {
    // Non-blocking audit log
  }
}
