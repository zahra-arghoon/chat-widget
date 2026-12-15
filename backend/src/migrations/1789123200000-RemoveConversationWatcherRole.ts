import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveConversationWatcherRole1789123200000
  implements MigrationInterface
{
  name = 'RemoveConversationWatcherRole1789123200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "conversation_participants"
       SET "role" = 'participant'
       WHERE "role" = 'watcher'`,
    );
    await queryRunner.query(
      'ALTER TABLE "conversation_participants" DROP CONSTRAINT IF EXISTS "conversation_participants_role_check"',
    );
    await queryRunner.query(
      `ALTER TABLE "conversation_participants"
       ADD CONSTRAINT "conversation_participants_role_check"
       CHECK ("role" IN ('participant', 'assignee'))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "conversation_participants" DROP CONSTRAINT IF EXISTS "conversation_participants_role_check"',
    );
    await queryRunner.query(
      `ALTER TABLE "conversation_participants"
       ADD CONSTRAINT "conversation_participants_role_check"
       CHECK ("role" IN ('participant', 'assignee', 'watcher'))`,
    );
  }
}
