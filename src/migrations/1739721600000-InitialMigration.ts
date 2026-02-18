import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialMigration1739721600000 implements MigrationInterface {
  name = 'InitialMigration1739721600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add your schema changes here. Example:
    // await queryRunner.query(`
    //   CREATE TABLE "user" (
    //     "id" SERIAL NOT NULL,
    //     "email" varchar NOT NULL,
    //     "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    //     PRIMARY KEY ("id")
    //   )
    // `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Revert the schema changes from up().
  }
}
