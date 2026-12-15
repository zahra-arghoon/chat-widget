import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemovePendingConversationStatus1789641600000
  implements MigrationInterface
{
  name = 'RemovePendingConversationStatus1789641600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`UPDATE "conversations" SET "status" = 'open' WHERE "status" = 'pending'`);
    await queryRunner.query(`ALTER TABLE "conversations" DROP CONSTRAINT IF EXISTS "conversations_status_check"`);
    await queryRunner.query(`
      ALTER TABLE "conversations"
      ADD CONSTRAINT "conversations_status_check"
      CHECK ("status" IN ('open', 'resolved', 'closed'))
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "conversations" DROP CONSTRAINT IF EXISTS "conversations_status_check"`);
    await queryRunner.query(`
      ALTER TABLE "conversations"
      ADD CONSTRAINT "conversations_status_check"
      CHECK ("status" IN ('open', 'pending', 'resolved', 'closed'))
    `);
  }
}
