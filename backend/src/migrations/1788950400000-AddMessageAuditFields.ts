import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMessageAuditFields1788950400000 implements MigrationInterface {
  name = 'AddMessageAuditFields1788950400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "messages" ADD COLUMN IF NOT EXISTS "edited_at" TIMESTAMP',
    );
    await queryRunner.query(
      'ALTER TABLE "messages" ADD COLUMN IF NOT EXISTS "read_at" TIMESTAMP',
    );
    await queryRunner.query(
      `ALTER TABLE "messages" ADD COLUMN IF NOT EXISTS "message_log" jsonb NOT NULL DEFAULT '[]'::jsonb`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "messages" DROP COLUMN IF EXISTS "message_log"');
    await queryRunner.query('ALTER TABLE "messages" DROP COLUMN IF EXISTS "read_at"');
    await queryRunner.query('ALTER TABLE "messages" DROP COLUMN IF EXISTS "edited_at"');
  }
}
