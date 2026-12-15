import { MigrationInterface, QueryRunner } from 'typeorm';

export class BaselineSchema1753356000000 implements MigrationInterface {
  name = 'BaselineSchema1753356000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "email" TEXT NOT NULL,
        "password" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "phone" TEXT,
        "avatar" TEXT,
        "last_login" TIMESTAMP,
        "deleted_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_users_email_unique_active"
      ON "users"("email") WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "password_reset_tokens" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
        "token_hash" TEXT NOT NULL UNIQUE,
        "expires_at" TIMESTAMP NOT NULL,
        "used_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_password_reset_tokens_user_active"
      ON "password_reset_tokens" ("user_id")
      WHERE "used_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "sites" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "owner_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
        "name" TEXT NOT NULL,
        "domain" TEXT NOT NULL,
        "site_key" TEXT NOT NULL,
        "api_key" TEXT NOT NULL,
        "deleted_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_sites_domain_unique_active"
      ON "sites"("domain") WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_sites_site_key_unique_active"
      ON "sites"("site_key") WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_sites_api_key_unique_active"
      ON "sites"("api_key") WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_sites_owner_id"
      ON "sites"("owner_id")
    `);
    await queryRunner.query(`
      CREATE TABLE "user_invites" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "email" TEXT NOT NULL,
        "site_id" uuid NOT NULL REFERENCES "sites"("id") ON DELETE RESTRICT,
        "role" TEXT NOT NULL CHECK ("role" IN ('admin', 'operator')),
        "invited_by_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
        "token_hash" TEXT NOT NULL UNIQUE,
        "expires_at" TIMESTAMP NOT NULL,
        "accepted_at" TIMESTAMP,
        "last_sent_at" TIMESTAMP NOT NULL DEFAULT now(),
        "revoked_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_site_invites_email_site_pending"
      ON "user_invites"("email", "site_id")
      WHERE "accepted_at" IS NULL AND "revoked_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE INDEX "idx_user_invites_site_id"
      ON "user_invites"("site_id")
    `);

    await queryRunner.query(`
      CREATE TABLE "site_members" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
        "site_id" uuid NOT NULL REFERENCES "sites"("id") ON DELETE RESTRICT,
        "role" TEXT NOT NULL CHECK ("role" IN ('admin', 'operator')),
        "deleted_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now()
        )
    `);
    await queryRunner.query(`
      CREATE INDEX "unique_active_site_member"
      ON "site_members"("user_id","site_id") WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_site_members_site_active"
      ON "site_members"("site_id") WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "site_configs" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "site_id" uuid NOT NULL UNIQUE REFERENCES "sites"("id") ON DELETE RESTRICT,
        "welcome_message" TEXT NOT NULL DEFAULT '',
        "prechat_enabled" BOOLEAN NOT NULL DEFAULT false,
        "required_visitor_fields" JSONB NOT NULL DEFAULT '[]',
        "color" TEXT NOT NULL DEFAULT '#4F46E5',
        "auto_open_delay" INTEGER NOT NULL DEFAULT 0,
        "wait_threshold_seconds" INTEGER NOT NULL DEFAULT 900,
        "widget_settings" JSONB NOT NULL DEFAULT '{}',
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    //TO CHECK:same visitor can not visit same site with different public id.

    await queryRunner.query(`
      CREATE TABLE "visitors" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "site_id" uuid NOT NULL REFERENCES "sites"("id") ON DELETE RESTRICT,
        "public_id" TEXT NOT NULL,
        "name" TEXT,
        "email" TEXT,
        "phone" TEXT,
        "display_name" TEXT,
        "first_seen_at" TIMESTAMP,
        "last_seen_at" TIMESTAMP,
        "deleted_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        UNIQUE ("site_id", "public_id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_visitors_site_created_active"
      ON "visitors"("site_id", "created_at" DESC) WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      CREATE TABLE "visitor_sessions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "visitor_id" uuid NOT NULL REFERENCES "visitors"("id") ON DELETE RESTRICT,
        "session_token_hash" TEXT NOT NULL UNIQUE,
        "user_agent" TEXT,
        "ip" INET,
        "country" TEXT,
        "device" TEXT,
        "browser" TEXT,
        "os" TEXT,
        "socket_connection_id" TEXT NULL,
        "ended_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now()
        )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_visitor_sessions_visitor_created" ON "visitor_sessions"("visitor_id", "created_at" DESC)
    `);

    await queryRunner.query(`
      CREATE TABLE "operator_status" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "site_member_id" uuid NOT NULL UNIQUE REFERENCES "site_members"("id") ON DELETE RESTRICT,
        "status" TEXT NOT NULL DEFAULT 'offline' CHECK ("status" IN ('online', 'offline', 'away')),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "conversations" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "title" TEXT,
        "site_id" uuid NOT NULL REFERENCES "sites"("id") ON DELETE RESTRICT,
        "visitor_id" uuid NOT NULL REFERENCES "visitors"("id") ON DELETE RESTRICT,
        "assigned_operator_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "status" TEXT NOT NULL DEFAULT 'open'
          CHECK ("status" IN ('open', 'resolved', 'closed')),
        "priority" TEXT NOT NULL DEFAULT 'normal'
          CHECK ("priority" IN ('low', 'normal', 'high', 'urgent')),
        "admin_answered" BOOLEAN NOT NULL DEFAULT false,
        "closed_at" TIMESTAMP,
        "deleted_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    //TO CHECK: doesnt this index need siteId as well to be more efficient?
    // like you wanna get the conversations of a visitor in a site and you need
    // security check  that if the siteiid of the client is the same with the visitors
    //  id it wanna check so it s filter of both either way.and each visitor is only
    //  belonging to one site.
    await queryRunner.query(`
      CREATE INDEX "idx_conversations_visitor_id" ON "conversations"("visitor_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_conversations_site_created_active"
      ON "conversations"("site_id", "created_at" DESC) WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_conversations_assigned_operator"
      ON "conversations"("assigned_operator_id") WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_conversations_site_active"
      ON "conversations"("site_id") WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "conversation_participants" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE RESTRICT,
        "user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "role" TEXT NOT NULL CHECK ("role" IN ('participant', 'assignee')),
        "started_at" TIMESTAMP NOT NULL DEFAULT now(),
        "ended_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    //maybe needing one more index
    await queryRunner.query(`
      CREATE INDEX "idx_conversation_participants_conversation"
      ON "conversation_participants"("conversation_id")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_conversation_participants_active_user_unique"
      ON "conversation_participants"("conversation_id", "user_id")
      WHERE "ended_at" IS NULL AND "user_id" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "conversation_events" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE RESTRICT,
        "actor_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "type" TEXT NOT NULL,
        "metadata" JSONB NOT NULL DEFAULT '{}',
        "created_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_conversation_events_conversation"
      ON "conversation_events"("conversation_id", "created_at")
    `);

    await queryRunner.query(`
      CREATE TABLE "conversation_join_requests" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE RESTRICT,
        "requester_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
        "type" TEXT NOT NULL CHECK ("type" IN ('join', 'takeover')),
        "status" TEXT NOT NULL DEFAULT 'pending' CHECK ("status" IN ('pending', 'approved', 'rejected')),
        "resolved_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "resolved_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "idx_conversation_join_requests_pending"
      ON "conversation_join_requests"("conversation_id", "requester_user_id")
      WHERE "status" = 'pending'
    `);

    await queryRunner.query(`
      CREATE TABLE "tags" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "site_id" uuid NOT NULL REFERENCES "sites"("id") ON DELETE RESTRICT,
        "name" TEXT NOT NULL,
        "color" TEXT,
        "deleted_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        UNIQUE ("site_id", "name")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "conversation_tags" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE RESTRICT,
        "tag_id" uuid NOT NULL REFERENCES "tags"("id") ON DELETE RESTRICT,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        UNIQUE ("conversation_id", "tag_id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "files" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "site_id" uuid NOT NULL REFERENCES "sites"("id") ON DELETE RESTRICT,
        "conversation_id" uuid REFERENCES "conversations"("id") ON DELETE SET NULL,
        "url" TEXT NOT NULL,
        "mime_type" TEXT,
        "size" INTEGER,
        "deleted_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_files_conversation_created"
      ON "files"("conversation_id", "created_at")
    `);

    await queryRunner.query(`
      CREATE TABLE "messages" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE RESTRICT,
        "sender_id" uuid,
        "reply_to_id" uuid REFERENCES "messages"("id") ON DELETE SET NULL,
        "sender_type" TEXT NOT NULL DEFAULT 'visitor'
          CHECK ("sender_type" IN ('visitor', 'operator', 'system', 'internal')),
        "text" TEXT,
        "file_id" uuid REFERENCES "files"("id") ON DELETE SET NULL,
        "status" TEXT NOT NULL DEFAULT 'sent'
          CHECK ("status" IN ('sent', 'delivered', 'read')),
        "edited_at" TIMESTAMP,
        "read_at" TIMESTAMP,
        "message_log" JSONB NOT NULL DEFAULT '[]',
        "deleted_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_messages_conversation_created"
      ON "messages"("conversation_id", "created_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "messages"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "files"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "conversation_tags"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tags"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "conversation_events"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "conversation_join_requests"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "conversation_participants"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "conversations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "operator_status"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "visitor_sessions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "visitors"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "site_configs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "site_members"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "user_invites"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sites"`);
    await queryRunner.query('DROP TABLE "password_reset_tokens"');
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
  }
}
