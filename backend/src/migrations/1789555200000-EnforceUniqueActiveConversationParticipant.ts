import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnforceUniqueActiveConversationParticipant1789555200000
  implements MigrationInterface
{
  name = 'EnforceUniqueActiveConversationParticipant1789555200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      WITH ranked AS (
        SELECT participant.id,
          ROW_NUMBER() OVER (
            PARTITION BY participant.conversation_id, participant.user_id
            ORDER BY
              CASE
                WHEN participant.role = 'assignee'
                  AND participant.user_id = conversation.assigned_operator_id THEN 0
                ELSE 1
              END,
              participant.started_at DESC,
              participant.created_at DESC
          ) AS row_number
        FROM conversation_participants participant
        INNER JOIN conversations conversation ON conversation.id = participant.conversation_id
        WHERE participant.ended_at IS NULL AND participant.user_id IS NOT NULL
      )
      UPDATE conversation_participants participant
      SET ended_at = now()
      FROM ranked
      WHERE participant.id = ranked.id AND ranked.row_number > 1
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "idx_conversation_participants_active_user_unique"
      ON "conversation_participants"("conversation_id", "user_id")
      WHERE "ended_at" IS NULL AND "user_id" IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP INDEX IF EXISTS "idx_conversation_participants_active_user_unique"',
    );
  }
}
