/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { PageDraftEntityService } from '@/core/entities/PageDraftEntityService.js';
import { PageDraftService } from '@/core/PageDraftService.js';
import { IdentifiableError } from '@/misc/identifiable-error.js';
import { ApiError } from '../../../error.js';

export const meta = {
	tags: ['pages'],

	requireCredential: true,

	prohibitMoved: true,

	kind: 'read:pages',

	res: {
		type: 'object',
		optional: false, nullable: false,
		ref: 'PageDraft',
	},

	errors: {
		noSuchDraft: {
			message: 'No such page draft.',
			code: 'NO_SUCH_PAGE_DRAFT',
			id: '5eb0ba72-1e74-43fb-af3c-d76310baeb9f',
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
		private pageDraftEntityService: PageDraftEntityService,
	) {
		super(meta, paramDef, async (ps, me) => {
			try {
				const draft = await this.pageDraftService.getOrFail(me, ps.draftId);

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
