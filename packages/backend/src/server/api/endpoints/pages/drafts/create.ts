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
		noSuchPage: {
			message: 'No such page.',
			code: 'NO_SUCH_PAGE',
			id: '9ee7cf96-111b-4bab-9fef-6b0106e8b04c',
		},
		noSuchFile: {
			message: 'No such file.',
			code: 'NO_SUCH_FILE',
			id: '296f4498-b3d7-422f-a43e-57047b5dc034',
		},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		pageId: { type: 'string', format: 'misskey:id', nullable: true },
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
		font: { type: 'string', enum: ['serif', 'sans-serif'], default: 'sans-serif' },
		alignCenter: { type: 'boolean', default: false },
		hideTitleWhenPinned: { type: 'boolean', default: false },
	},
	required: ['title', 'name', 'content', 'variables', 'script'],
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
			let eyeCatchingImage: MiDriveFile | null = null;
			if (ps.eyeCatchingImageId != null) {
				eyeCatchingImage = await this.driveFilesRepository.findOneBy({
					id: ps.eyeCatchingImageId,
					userId: me.id,
				});

				if (eyeCatchingImage == null) {
					throw new ApiError(meta.errors.noSuchFile);
				}
			}

			try {
				const draft = await this.pageDraftService.create(me, {
					pageId: ps.pageId ?? null,
					title: ps.title,
					name: ps.name,
					summary: ps.summary ?? null,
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
				if (err instanceof IdentifiableError && err.id === '66aefd3c-fdb2-4a71-85ae-cc18bea85d3f') {
					throw new ApiError(meta.errors.noSuchPage);
				}
				throw err;
			}
		});
	}
}
