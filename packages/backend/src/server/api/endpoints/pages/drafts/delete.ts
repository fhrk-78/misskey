/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Injectable } from '@nestjs/common';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { PageDraftService } from '@/core/PageDraftService.js';
import { IdentifiableError } from '@/misc/identifiable-error.js';
import { ApiError } from '../../../error.js';

export const meta = {
	tags: ['pages'],

	requireCredential: true,

	prohibitMoved: true,

	kind: 'write:pages',

	errors: {
		noSuchDraft: {
			message: 'No such page draft.',
			code: 'NO_SUCH_PAGE_DRAFT',
			id: '7d867494-733d-407d-a42e-9986e0507979',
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
	) {
		super(meta, paramDef, async (ps, me) => {
			try {
				await this.pageDraftService.delete(me, ps.draftId);
			} catch (err) {
				if (err instanceof IdentifiableError && err.id === '6a3c20d9-cefd-4099-8325-8724f3e6089b') {
					throw new ApiError(meta.errors.noSuchDraft);
				}
				throw err;
			}
		});
	}
}
