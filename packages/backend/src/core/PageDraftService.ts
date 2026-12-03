/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { DI } from '@/di-symbols.js';
import {
	type DriveFilesRepository,
	type MiPage,
	MiPageDraft,
	type PageDraftsRepository,
	type PagesRepository,
} from '@/models/_.js';
import type { MiUser } from '@/models/User.js';
import type { MiDriveFile } from '@/models/DriveFile.js';
import { bindThis } from '@/decorators.js';
import { IdService } from '@/core/IdService.js';
import { IdentifiableError } from '@/misc/identifiable-error.js';
import { PageService } from '@/core/PageService.js';

export interface PageDraftBody {
	pageId: MiPage['id'] | null;
	title: string;
	name: string;
	summary: string | null;
	content: Array<Record<string, any>>;
	variables: Array<Record<string, any>>;
	script: string;
	eyeCatchingImage?: MiDriveFile | null;
	font: 'serif' | 'sans-serif';
	alignCenter: boolean;
	hideTitleWhenPinned: boolean;
}

@Injectable()
export class PageDraftService {
	constructor(
		@Inject(DI.pageDraftsRepository)
		private pageDraftsRepository: PageDraftsRepository,

		@Inject(DI.pagesRepository)
		private pagesRepository: PagesRepository,

		@Inject(DI.driveFilesRepository)
		private driveFilesRepository: DriveFilesRepository,

		private idService: IdService,
		private pageService: PageService,
	) {
	}

	@bindThis
	public async get(me: MiUser, draftId: MiPageDraft['id']): Promise<MiPageDraft | null> {
		return await this.pageDraftsRepository.findOneBy({
			id: draftId,
			userId: me.id,
		});
	}

	@bindThis
	public async getOrFail(me: MiUser, draftId: MiPageDraft['id']): Promise<MiPageDraft> {
		const draft = await this.get(me, draftId);

		if (draft == null) {
			throw new IdentifiableError('6a3c20d9-cefd-4099-8325-8724f3e6089b', 'No such page draft');
		}

		return draft;
	}

	@bindThis
	public async create(me: MiUser, body: PageDraftBody): Promise<MiPageDraft> {
		if (body.pageId != null) {
			const page = await this.pagesRepository.findOneBy({
				id: body.pageId,
				userId: me.id,
			});

			if (page == null) {
				throw new IdentifiableError('66aefd3c-fdb2-4a71-85ae-cc18bea85d3f', 'No such page');
			}
		}

		return await this.pageDraftsRepository.insertOne(new MiPageDraft({
			id: this.idService.gen(),
			updatedAt: new Date(),
			pageId: body.pageId,
			title: body.title,
			name: body.name,
			summary: body.summary,
			content: body.content,
			variables: body.variables,
			script: body.script,
			eyeCatchingImageId: body.eyeCatchingImage ? body.eyeCatchingImage.id : null,
			userId: me.id,
			alignCenter: body.alignCenter,
			hideTitleWhenPinned: body.hideTitleWhenPinned,
			font: body.font,
		}));
	}

	@bindThis
	public async update(me: MiUser, draftId: MiPageDraft['id'], body: Partial<Omit<PageDraftBody, 'pageId'>>): Promise<MiPageDraft> {
		const draft = await this.getOrFail(me, draftId);

		await this.pageDraftsRepository.update(draft.id, {
			updatedAt: new Date(),
			title: body.title,
			name: body.name,
			summary: body.summary,
			content: body.content,
			variables: body.variables,
			script: body.script,
			alignCenter: body.alignCenter,
			hideTitleWhenPinned: body.hideTitleWhenPinned,
			font: body.font,
			eyeCatchingImageId: body.eyeCatchingImage === undefined
				? undefined
				: (body.eyeCatchingImage?.id ?? null),
		});

		return await this.pageDraftsRepository.findOneByOrFail({ id: draft.id });
	}

	@bindThis
	public async delete(me: MiUser, draftId: MiPageDraft['id']): Promise<void> {
		const draft = await this.getOrFail(me, draftId);

		await this.pageDraftsRepository.delete(draft.id);
	}

	@bindThis
	public async publish(me: MiUser, draftId: MiPageDraft['id']): Promise<MiPage> {
		const draft = await this.getOrFail(me, draftId);

		const eyeCatchingImage = draft.eyeCatchingImageId != null
			? await this.driveFilesRepository.findOneBy({
				id: draft.eyeCatchingImageId,
				userId: me.id,
			})
			: null;

		const body = {
			title: draft.title,
			name: draft.name,
			summary: draft.summary,
			content: draft.content,
			variables: draft.variables,
			script: draft.script,
			eyeCatchingImage,
			font: draft.font,
			alignCenter: draft.alignCenter,
			hideTitleWhenPinned: draft.hideTitleWhenPinned,
		};

		const targetPage = draft.pageId != null
			? await this.pagesRepository.findOneBy({ id: draft.pageId })
			: null;

		let page: MiPage;
		if (targetPage != null) {
			if (targetPage.userId !== me.id) {
				throw new IdentifiableError('6a3c20d9-cefd-4099-8325-8724f3e6089b', 'No such page draft');
			}

			await this.pageService.update(me, targetPage.id, body);
			page = await this.pagesRepository.findOneByOrFail({ id: targetPage.id });
		} else {
			// 対象ページが削除されている場合は新しいページとして公開する
			page = await this.pageService.create(me, body);
		}

		await this.pageDraftsRepository.delete(draft.id);

		return page;
	}
}
