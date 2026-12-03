/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export class AddPageDraft1796301508634 {
	name = 'AddPageDraft1796301508634'

	/**
	 * @param {QueryRunner} queryRunner
	 */
	async up(queryRunner) {
		await queryRunner.query(`CREATE TABLE "page_draft" ("id" character varying(32) NOT NULL, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "title" character varying(256) NOT NULL, "name" character varying(256) NOT NULL, "summary" character varying(256), "alignCenter" boolean NOT NULL, "hideTitleWhenPinned" boolean NOT NULL DEFAULT false, "font" character varying(32) NOT NULL, "userId" character varying(32) NOT NULL, "pageId" character varying(32), "eyeCatchingImageId" character varying(32), "content" jsonb NOT NULL DEFAULT '[]', "variables" jsonb NOT NULL DEFAULT '[]', "script" character varying(16384) NOT NULL DEFAULT '', CONSTRAINT "PK_2c4086e6c9334ad4961bb5cfe49" PRIMARY KEY ("id"))`);
		await queryRunner.query(`COMMENT ON COLUMN "page_draft"."updatedAt" IS 'The updated date of the PageDraft.'`);
		await queryRunner.query(`CREATE INDEX "IDX_6eaeb43b189256c5c27103b2ac" ON "page_draft" ("userId") `);
		await queryRunner.query(`CREATE INDEX "IDX_3cf3a815d5ba06b1c458d587e2" ON "page_draft" ("pageId") `);
		await queryRunner.query(`COMMENT ON COLUMN "page_draft"."userId" IS 'The ID of author.'`);
		await queryRunner.query(`ALTER TABLE "page_draft" ADD CONSTRAINT "FK_6eaeb43b189256c5c27103b2ac2" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
		await queryRunner.query(`ALTER TABLE "page_draft" ADD CONSTRAINT "FK_3cf3a815d5ba06b1c458d587e2a" FOREIGN KEY ("pageId") REFERENCES "page"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
		await queryRunner.query(`ALTER TABLE "page_draft" ADD CONSTRAINT "FK_b1feaa062b1af6f4d26000c0e8a" FOREIGN KEY ("eyeCatchingImageId") REFERENCES "drive_file"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
	}

	/**
	 * @param {QueryRunner} queryRunner
	 */
	async down(queryRunner) {
		await queryRunner.query(`ALTER TABLE "page_draft" DROP CONSTRAINT "FK_b1feaa062b1af6f4d26000c0e8a"`);
		await queryRunner.query(`ALTER TABLE "page_draft" DROP CONSTRAINT "FK_3cf3a815d5ba06b1c458d587e2a"`);
		await queryRunner.query(`ALTER TABLE "page_draft" DROP CONSTRAINT "FK_6eaeb43b189256c5c27103b2ac2"`);
		await queryRunner.query(`COMMENT ON COLUMN "page_draft"."userId" IS NULL`);
		await queryRunner.query(`DROP INDEX "public"."IDX_3cf3a815d5ba06b1c458d587e2"`);
		await queryRunner.query(`DROP INDEX "public"."IDX_6eaeb43b189256c5c27103b2ac"`);
		await queryRunner.query(`COMMENT ON COLUMN "page_draft"."updatedAt" IS NULL`);
		await queryRunner.query(`DROP TABLE "page_draft"`);
	}
}
