/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import ms from 'ms';
import { Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { PageDraftService } from '@/core/PageDraftService.js';
import { PageEntityService } from '@/core/entities/PageEntityService.js';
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
		ref: 'Page',
	},

	errors: {
		noSuchDraft: {
			message: 'No such page draft.',
			code: 'NO_SUCH_PAGE_DRAFT',
			id: 'd1bfef5a-4377-4ebd-9d59-d25a9792bf42',
		},
		nameAlreadyExists: {
			message: 'Specified name already exists.',
			code: 'NAME_ALREADY_EXISTS',
			id: '0fdd08fd-a71d-4b24-a9a0-d1fd80e22114',
		},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		draftId: { type: 'string', format: 'misskey:id' },
	},
	required: ['draftId'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		private pageDraftService: PageDraftService,
		private pageEntityService: PageEntityService,
	) {
		super(meta, paramDef, async (ps, me) => {
			try {
				const page = await this.pageDraftService.publish(me, ps.draftId);

				return await this.pageEntityService.pack(page, me);
			} catch (err) {
				if (err instanceof IdentifiableError) {
					if (err.id === '6a3c20d9-cefd-4099-8325-8724f3e6089b') throw new ApiError(meta.errors.noSuchDraft);
					if (err.id === '1a79e38e-3d83-4423-845b-a9d83ff93b61') throw new ApiError(meta.errors.nameAlreadyExists);
					if (err.id === 'd05bfe24-24b6-4ea2-a3ec-87cc9bf4daa4') throw new ApiError(meta.errors.nameAlreadyExists);
				}
				throw err;
			}
		});
	}
}
