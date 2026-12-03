/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import ms from 'ms';
import { Inject, Injectable } from '@nestjs/common';
import type { DriveFilesRepository, MiDriveFile } from '@/models/_.js';
import { pageNameSchema } from '@/models/Page.js';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { PageDraftEntityService } from '@/core/entities/PageDraftEntityService.js';
import { PageDraftService } from '@/core/PageDraftService.js';
import { DI } from '@/di-symbols.js';
import { IdentifiableError } from '@/misc/identifiable-error.js';
import { ApiError } from '../../../error.js';

export const meta = {
	tags: ['pages'],

	requireCredential: true,

	prohibitMoved: true,

	kind: 'write:pages',

	limit: {
		duration: ms('1hour'),
		max: 300,
	},

	res: {
		type: 'object',
		optional: false, nullable: false,
		ref: 'PageDraft',
	},

	errors: {
		noSuchDraft: {
			message: 'No such page draft.',
			code: 'NO_SUCH_PAGE_DRAFT',
			id: '077d45c5-0062-4cdf-a9df-82564a188162',
		},
		noSuchFile: {
			message: 'No such file.',
			code: 'NO_SUCH_FILE',
			id: '9daf0572-a2f2-469f-802c-c559b48fd3b4',
		},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		draftId: { type: 'string', format: 'misskey:id' },
		title: { type: 'string' },
		name: { ...pageNameSchema, minLength: 1 },
		summary: { type: 'string', nullable: true },
		content: { type: 'array', items: {
			type: 'object', additionalProperties: true,
		} },
		variables: { type: 'array', items: {
			type: 'object', additionalProperties: true,
		} },
		script: { type: 'string' },
		eyeCatchingImageId: { type: 'string', format: 'misskey:id', nullable: true },
		font: { type: 'string', enum: ['serif', 'sans-serif'] },
		alignCenter: { type: 'boolean' },
		hideTitleWhenPinned: { type: 'boolean' },
	},
	required: ['draftId'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		@Inject(DI.driveFilesRepository)
		private driveFilesRepository: DriveFilesRepository,

		private pageDraftService: PageDraftService,
		private pageDraftEntityService: PageDraftEntityService,
	) {
		super(meta, paramDef, async (ps, me) => {
			let eyeCatchingImage: MiDriveFile | null | undefined = undefined;
			if (ps.eyeCatchingImageId !== undefined) {
				if (ps.eyeCatchingImageId === null) {
					eyeCatchingImage = null;
				} else {
					eyeCatchingImage = await this.driveFilesRepository.findOneBy({
						id: ps.eyeCatchingImageId,
						userId: me.id,
					});

					if (eyeCatchingImage == null) {
						throw new ApiError(meta.errors.noSuchFile);
					}
				}
			}

			try {
				const draft = await this.pageDraftService.update(me, ps.draftId, {
					title: ps.title,
					name: ps.name,
					summary: ps.summary,
					content: ps.content,
					variables: ps.variables,
					script: ps.script,
					eyeCatchingImage,
					font: ps.font,
					alignCenter: ps.alignCenter,
					hideTitleWhenPinned: ps.hideTitleWhenPinned,
				});

				return await this.pageDraftEntityService.pack(draft, me);
			} catch (err) {
				if (err instanceof IdentifiableError && err.id === '6a3c20d9-cefd-4099-8325-8724f3e6089b') {
					throw new ApiError(meta.errors.noSuchDraft);
				}
				throw err;
			}
		});
	}
}
