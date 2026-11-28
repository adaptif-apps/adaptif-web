import { neon } from "@neondatabase/serverless";

function getDatabaseUrl(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    import.meta.env.DATABASE_URL ||
    import.meta.env.POSTGRES_URL
  );
}

export function getAppSql() {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error("Missing DATABASE_URL / POSTGRES_URL environment variable.");
  }
  return neon(url);
}

let appSchemaPromise: Promise<void> | null = null;

export async function ensureAppSchema(): Promise<void> {
  if (appSchemaPromise) return appSchemaPromise;

  appSchemaPromise = (async () => {
    const sql = getAppSql();

    await sql`
      CREATE TABLE IF NOT EXISTS app_users (
        id SERIAL PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'client',
        permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
        password_hash TEXT NOT NULL,
        avatar_url TEXT NOT NULL DEFAULT '',
        is_active BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_client_accounts (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        contact_email TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'active',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_clients (
        id SERIAL PRIMARY KEY,
        account_id INTEGER REFERENCES app_client_accounts(id) ON DELETE SET NULL,
        name TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        brand_color TEXT NOT NULL DEFAULT '#48C8FF',
        logo_url TEXT NOT NULL DEFAULT '',
        description TEXT NOT NULL DEFAULT '',
        website_url TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'active',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      ALTER TABLE app_clients
      ADD COLUMN IF NOT EXISTS account_id INTEGER REFERENCES app_client_accounts(id) ON DELETE SET NULL
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_account_members (
        account_id INTEGER NOT NULL REFERENCES app_client_accounts(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
        added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (account_id, user_id)
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_client_members (
        client_id INTEGER NOT NULL REFERENCES app_clients(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
        added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (client_id, user_id)
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_invitations (
        id SERIAL PRIMARY KEY,
        token TEXT UNIQUE NOT NULL,
        email TEXT NOT NULL,
        name TEXT NOT NULL DEFAULT '',
        role TEXT NOT NULL DEFAULT 'client',
        client_id INTEGER REFERENCES app_clients(id) ON DELETE SET NULL,
        permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
        invited_by INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        expires_at TIMESTAMPTZ NOT NULL,
        accepted_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_statuses (
        id SERIAL PRIMARY KEY,
        client_id INTEGER REFERENCES app_clients(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        slug TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT '#48C8FF',
        position INTEGER NOT NULL DEFAULT 0
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_tickets (
        id SERIAL PRIMARY KEY,
        client_id INTEGER NOT NULL REFERENCES app_clients(id) ON DELETE CASCADE,
        parent_ticket_id INTEGER REFERENCES app_tickets(id) ON DELETE CASCADE,
        status_id INTEGER REFERENCES app_statuses(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        priority TEXT NOT NULL DEFAULT 'medium',
        assignee_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        created_by INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        start_date DATE,
        due_date DATE,
        position DOUBLE PRECISION NOT NULL DEFAULT 0,
        is_internal_only BOOLEAN NOT NULL DEFAULT false,
        links JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      ALTER TABLE app_tickets
      ADD COLUMN IF NOT EXISTS links JSONB NOT NULL DEFAULT '[]'::jsonb
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_ticket_comments (
        id SERIAL PRIMARY KEY,
        ticket_id INTEGER NOT NULL REFERENCES app_tickets(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        body TEXT NOT NULL,
        is_internal BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_ticket_activity (
        id SERIAL PRIMARY KEY,
        ticket_id INTEGER NOT NULL REFERENCES app_tickets(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        action TEXT NOT NULL,
        summary TEXT NOT NULL,
        is_internal BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_ticket_attachments (
        id SERIAL PRIMARY KEY,
        ticket_id INTEGER NOT NULL REFERENCES app_tickets(id) ON DELETE CASCADE,
        uploaded_by INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        file_name TEXT NOT NULL,
        file_url TEXT NOT NULL,
        file_type TEXT NOT NULL DEFAULT '',
        file_size INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_chat_rooms (
        id SERIAL PRIMARY KEY,
        type TEXT NOT NULL DEFAULT 'client',
        client_id INTEGER REFERENCES app_clients(id) ON DELETE CASCADE,
        account_id INTEGER REFERENCES app_client_accounts(id) ON DELETE CASCADE,
        name TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      ALTER TABLE app_chat_rooms
      ADD COLUMN IF NOT EXISTS account_id INTEGER REFERENCES app_client_accounts(id) ON DELETE CASCADE
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_chat_members (
        room_id INTEGER NOT NULL REFERENCES app_chat_rooms(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
        joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (room_id, user_id)
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_chat_messages (
        id SERIAL PRIMARY KEY,
        room_id INTEGER NOT NULL REFERENCES app_chat_rooms(id) ON DELETE CASCADE,
        sender_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        body TEXT NOT NULL DEFAULT '',
        visibility TEXT NOT NULL DEFAULT 'shared',
        attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_notifications (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
        actor_id INTEGER REFERENCES app_users(id) ON DELETE SET NULL,
        kind TEXT NOT NULL,
        bucket TEXT NOT NULL DEFAULT 'important',
        entity_type TEXT NOT NULL DEFAULT 'ticket',
        entity_id INTEGER NOT NULL,
        client_id INTEGER REFERENCES app_clients(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '',
        href TEXT NOT NULL DEFAULT '/app',
        is_read BOOLEAN NOT NULL DEFAULT false,
        is_cleared BOOLEAN NOT NULL DEFAULT false,
        snoozed_until TIMESTAMPTZ,
        email_sent_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      ALTER TABLE app_notifications
      ADD COLUMN IF NOT EXISTS email_sent_at TIMESTAMPTZ
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_ticket_watchers (
        ticket_id INTEGER NOT NULL REFERENCES app_tickets(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
        muted BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (ticket_id, user_id)
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS app_notification_preferences (
        user_id INTEGER PRIMARY KEY REFERENCES app_users(id) ON DELETE CASCADE,
        in_app_enabled BOOLEAN NOT NULL DEFAULT true,
        email_enabled BOOLEAN NOT NULL DEFAULT false,
        digest_mode TEXT NOT NULL DEFAULT 'instant',
        events JSONB NOT NULL DEFAULT '{}'::jsonb,
        quiet_hours JSONB NOT NULL DEFAULT '{"enabled":false,"start":"22:00","end":"08:00","timezone":"America/Argentina/Buenos_Aires"}'::jsonb,
        auto_watch_created BOOLEAN NOT NULL DEFAULT true,
        auto_watch_commented BOOLEAN NOT NULL DEFAULT true,
        notify_self BOOLEAN NOT NULL DEFAULT false,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;

    // Performance indexes for fast scoped queries
    await sql`CREATE INDEX IF NOT EXISTS idx_app_tickets_client ON app_tickets(client_id, parent_ticket_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_app_client_members_user ON app_client_members(user_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_app_invitations_created ON app_invitations(created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_app_chat_messages_room ON app_chat_messages(room_id, created_at ASC)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_app_notifications_user_inbox ON app_notifications(user_id, is_cleared, created_at DESC)`;

    // Seed default global statuses if none exist
    const existingStatuses = await sql`
      SELECT id FROM app_statuses WHERE client_id IS NULL LIMIT 1
    `;
    if (existingStatuses.length === 0) {
      await sql`
        INSERT INTO app_statuses (client_id, name, slug, color, position)
        VALUES
          (NULL, 'Backlog', 'backlog', '#64748b', 0),
          (NULL, 'To Do', 'todo', '#38bdf8', 1),
          (NULL, 'In Progress', 'in_progress', '#48C8FF', 2),
          (NULL, 'In Review', 'in_review', '#a78bfa', 3),
          (NULL, 'Done', 'done', '#34d399', 4)
      `;
    }
  })().catch((err) => {
    appSchemaPromise = null;
    throw err;
  });

  return appSchemaPromise;
}
