import { MigrationInterface, QueryRunner } from 'typeorm';
export class AddConversationJoinRequests1789209600000 implements MigrationInterface {
  name = 'AddConversationJoinRequests1789209600000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE IF NOT EXISTS "conversation_join_requests" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE RESTRICT,
      "requester_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
      "type" text NOT NULL CHECK ("type" IN ('join', 'takeover')),
      "status" text NOT NULL DEFAULT 'pending' CHECK ("status" IN ('pending', 'approved', 'rejected')),
      "resolved_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
      "resolved_at" timestamp,
      "created_at" timestamp NOT NULL DEFAULT now()
    )`);
    await q.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "idx_conversation_join_requests_pending" ON "conversation_join_requests" ("conversation_id", "requester_user_id") WHERE "status" = \'pending\'',
    );
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE IF EXISTS "conversation_join_requests"');
  }
}
