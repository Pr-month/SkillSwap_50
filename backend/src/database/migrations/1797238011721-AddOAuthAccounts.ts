import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOAuthAccounts1797238011721 implements MigrationInterface {
  name = 'AddOAuthAccounts1797238011721';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "oauth_accounts" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "provider" character varying(50) NOT NULL, "providerId" character varying(255) NOT NULL, CONSTRAINT "UQ_oauth_accounts_provider_provider_id" UNIQUE ("provider", "providerId"), CONSTRAINT "PK_oauth_accounts_id" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_oauth_accounts_user_id" ON "oauth_accounts" ("userId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "oauth_accounts" ADD CONSTRAINT "FK_oauth_accounts_user_id" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "oauth_accounts" DROP CONSTRAINT "FK_oauth_accounts_user_id"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_oauth_accounts_user_id"`);
    await queryRunner.query(`DROP TABLE "oauth_accounts"`);
  }
}
