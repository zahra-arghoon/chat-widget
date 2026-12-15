import { MigrationInterface, QueryRunner } from 'typeorm';

export class HashVisitorSessionTokens1788864000000
  implements MigrationInterface
{
  name = 'HashVisitorSessionTokens1788864000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "visitor_sessions" ADD COLUMN IF NOT EXISTS "session_token_hash" TEXT',
    );
    if (await queryRunner.hasColumn('visitor_sessions', 'session_token')) {
      await queryRunner.query(
        `UPDATE "visitor_sessions"
         SET "session_token_hash" = encode(digest("session_token", 'sha256'), 'hex')
         WHERE "session_token_hash" IS NULL`,
      );
    }
    await queryRunner.query(
      'ALTER TABLE "visitor_sessions" ALTER COLUMN "session_token_hash" SET NOT NULL',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "idx_visitor_sessions_token_hash" ON "visitor_sessions" ("session_token_hash")',
    );
    if (await queryRunner.hasColumn('visitor_sessions', 'session_token')) {
      await queryRunner.query(
        'ALTER TABLE "visitor_sessions" DROP COLUMN "session_token"',
      );
    }
  }

  public async down(): Promise<void> {
    throw new Error(
      'Cannot restore plaintext visitor session tokens from their hashes.',
    );
  }
}
