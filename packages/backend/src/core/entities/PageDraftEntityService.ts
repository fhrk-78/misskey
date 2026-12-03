/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { DI } from '@/di-symbols.js';
import type { PageDraftsRepository } from '@/models/_.js';
import { awaitAll } from '@/misc/prelude/await-all.js';
import type { Packed } from '@/misc/json-schema.js';
import type { MiPageDraft } from '@/models/PageDraft.js';
import type { MiUser } from '@/models/User.js';
import { bindThis } from '@/decorators.js';
import { IdService } from '@/core/IdService.js';
import { UserEntityService } from './UserEntityService.js';
import { DriveFileEntityService } from './DriveFileEntityService.js';

@Injectable()
export class PageDraftEntityService {
	constructor(
		@Inject(DI.pageDraftsRepository)
		private pageDraftsRepository: PageDraftsRepository,

		private userEntityService: UserEntityService,
		private driveFileEntityService: DriveFileEntityService,
		private idService: IdService,
	) {
	}

	@bindThis
	public async pack(
		src: MiPageDraft['id'] | MiPageDraft,
		me?: { id: MiUser['id'] } | null | undefined,
		hint?: {
			packedUser?: Packed<'UserLite'>;
		},
	): Promise<Packed<'PageDraft'>> {
		const draft = typeof src === 'object' ? src : await this.pageDraftsRepository.findOneByOrFail({ id: src });

		return await awaitAll({
			id: draft.id,
			createdAt: this.idService.parse(draft.id).date.toISOString(),
			updatedAt: draft.updatedAt.toISOString(),
			userId: draft.userId,
			user: hint?.packedUser ?? this.userEntityService.pack(draft.user ?? draft.userId, me),
			pageId: draft.pageId,
			content: draft.content,
			variables: draft.variables,
			title: draft.title,
			name: draft.name,
			summary: draft.summary,
			hideTitleWhenPinned: draft.hideTitleWhenPinned,
			alignCenter: draft.alignCenter,
			font: draft.font,
			script: draft.script,
			eyeCatchingImageId: draft.eyeCatchingImageId,
			eyeCatchingImage: draft.eyeCatchingImageId ? await this.driveFileEntityService.pack(draft.eyeCatchingImageId) : null,
		});
	}

	@bindThis
	public async packMany(
		drafts: MiPageDraft[],
		me?: { id: MiUser['id'] } | null | undefined,
	): Promise<Packed<'PageDraft'>[]> {
		const _users = drafts.map(({ user, userId }) => user ?? userId);
		const _userMap = await this.userEntityService.packMany(_users, me)
			.then(users => new Map(users.map(u => [u.id, u])));
		return Promise.all(drafts.map(draft => this.pack(draft, me, { packedUser: _userMap.get(draft.userId) })));
	}
}
