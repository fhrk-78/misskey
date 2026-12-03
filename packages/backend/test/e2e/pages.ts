/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

process.env.NODE_ENV = 'test';

import * as assert from 'node:assert';
import { beforeAll, describe, test } from 'vitest';
import type * as Misskey from 'misskey-js';
import { api, signup } from '../utils.js';

describe('ページの下書き', () => {
	let alice: Misskey.entities.SignupResponse;
	let bob: Misskey.entities.SignupResponse;

	const defaultDraft = (): Omit<Misskey.entities.PagesDraftsCreateRequest, 'pageId'> => ({
		title: 'draft',
		name: 'draft-page',
		summary: null,
		content: [{
			id: 'block1',
			type: 'text',
			text: 'Hello',
		}],
		variables: [],
		script: '',
		font: 'sans-serif',
		alignCenter: false,
		hideTitleWhenPinned: false,
	});

	const createDraft = async (
		parameters: Partial<Misskey.entities.PagesDraftsCreateRequest> = {},
		user: Misskey.entities.SignupResponse = alice,
	): Promise<Misskey.entities.PageDraft> => {
		const res = await api('pages/drafts/create', {
			...defaultDraft(),
			...parameters,
		}, user);

		assert.strictEqual(res.status, 200);
		return res.body as Misskey.entities.PageDraft;
	};

	const createPage = async (name: string, user: Misskey.entities.SignupResponse = alice): Promise<Misskey.entities.Page> => {
		const res = await api('pages/create', {
			...defaultDraft(),
			name,
			title: 'published',
		}, user);

		assert.strictEqual(res.status, 200);
		return res.body as Misskey.entities.Page;
	};

	const expectApiError = async (
		endpoint: 'pages/drafts/show' | 'pages/drafts/update' | 'pages/drafts/delete' | 'pages/drafts/publish',
		parameters: { draftId: string },
		user: Misskey.entities.SignupResponse,
		code: string,
	): Promise<void> => {
		const res = await api(endpoint, parameters, user);
		assert.strictEqual(res.status, 400);
		assert.strictEqual((res.body as any).error.code, code);
	};

	beforeAll(async () => {
		alice = await signup({ username: 'alice' });
		bob = await signup({ username: 'bob' });
	});

	test('下書きを作成・取得・一覧できる', async () => {
		const created = await createDraft({ name: 'create-and-show' });

		assert.strictEqual(created.name, 'create-and-show');
		assert.strictEqual(created.pageId, null);
		assert.strictEqual(created.title, 'draft');
		assert.strictEqual(created.userId, alice.id);

		const shown = await api('pages/drafts/show', { draftId: created.id }, alice);
		assert.strictEqual(shown.status, 200);
		assert.strictEqual((shown.body as Misskey.entities.PageDraft).id, created.id);

		const listed = await api('pages/drafts/list', {}, alice);
		assert.strictEqual(listed.status, 200);
		assert.ok((listed.body as Misskey.entities.PageDraft[]).some(draft => draft.id === created.id));

		const bobList = await api('pages/drafts/list', {}, bob);
		assert.strictEqual(bobList.status, 200);
		assert.ok(!(bobList.body as Misskey.entities.PageDraft[]).some(draft => draft.id === created.id));
	});

	test('下書きを更新できる', async () => {
		const created = await createDraft({ name: 'update-draft' });

		const res = await api('pages/drafts/update', {
			draftId: created.id,
			title: 'updated title',
			name: 'updated-name',
			content: [{
				id: 'block2',
				type: 'text',
				text: 'Updated',
			}],
		}, alice);

		assert.strictEqual(res.status, 200);
		const updated = res.body as Misskey.entities.PageDraft;
		assert.strictEqual(updated.title, 'updated title');
		assert.strictEqual(updated.name, 'updated-name');
		assert.deepStrictEqual(updated.content, [{
			id: 'block2',
			type: 'text',
			text: 'Updated',
		}]);
	});

	test('下書きを削除できる', async () => {
		const created = await createDraft({ name: 'delete-draft' });

		const res = await api('pages/drafts/delete', { draftId: created.id }, alice);
		assert.strictEqual(res.status, 204);

		await expectApiError('pages/drafts/show', { draftId: created.id }, alice, 'NO_SUCH_PAGE_DRAFT');
	});

	test('新しいページの下書きを公開するとページが作成され、下書きが削除される', async () => {
		const created = await createDraft({ name: 'publish-new' });

		const res = await api('pages/drafts/publish', { draftId: created.id }, alice);
		assert.strictEqual(res.status, 200);
		const page = res.body as Misskey.entities.Page;
		assert.strictEqual(page.name, 'publish-new');
		assert.strictEqual(page.title, 'draft');
		assert.deepStrictEqual(page.content, defaultDraft().content);

		await expectApiError('pages/drafts/show', { draftId: created.id }, alice, 'NO_SUCH_PAGE_DRAFT');

		const shownPage = await api('pages/show', { pageId: page.id }, alice);
		assert.strictEqual(shownPage.status, 200);
	});

	test('公開済みページの下書きは、公開するまでページに反映されない', async () => {
		const page = await createPage('edit-existing');

		const created = await createDraft({
			pageId: page.id,
			name: 'edit-existing',
			title: 'draft title',
		});

		const beforePublish = await api('pages/show', { pageId: page.id }, alice);
		assert.strictEqual((beforePublish.body as Misskey.entities.Page).title, 'published');

		const res = await api('pages/drafts/publish', { draftId: created.id }, alice);
		assert.strictEqual(res.status, 200);
		const published = res.body as Misskey.entities.Page;
		assert.strictEqual(published.id, page.id);
		assert.strictEqual(published.title, 'draft title');

		await expectApiError('pages/drafts/show', { draftId: created.id }, alice, 'NO_SUCH_PAGE_DRAFT');
	});

	test('下書きの公開時にページURLが重複していると失敗し、下書きは残る', async () => {
		await createPage('taken-name');

		const created = await createDraft({ name: 'taken-name' });

		await expectApiError('pages/drafts/publish', { draftId: created.id }, alice, 'NAME_ALREADY_EXISTS');

		const shown = await api('pages/drafts/show', { draftId: created.id }, alice);
		assert.strictEqual(shown.status, 200);
	});

	test('他人の下書きは操作できない', async () => {
		const created = await createDraft({ name: 'private-draft' });

		await expectApiError('pages/drafts/show', { draftId: created.id }, bob, 'NO_SUCH_PAGE_DRAFT');
		await expectApiError('pages/drafts/update', { draftId: created.id }, bob, 'NO_SUCH_PAGE_DRAFT');
		await expectApiError('pages/drafts/delete', { draftId: created.id }, bob, 'NO_SUCH_PAGE_DRAFT');
		await expectApiError('pages/drafts/publish', { draftId: created.id }, bob, 'NO_SUCH_PAGE_DRAFT');
	});

	test('Pagesのエクスポートをリクエストできる', async () => {
		const res = await api('i/export-pages', {}, alice);
		assert.strictEqual(res.status, 204);
	});

	test('他人のページを対象にした下書きは作成できない', async () => {
		const page = await createPage('bobs-page', bob);

		const res = await api('pages/drafts/create', {
			...defaultDraft(),
			pageId: page.id,
		}, alice);

		assert.strictEqual(res.status, 400);
		assert.strictEqual((res.body as any).error.code, 'NO_SUCH_PAGE');
	});
});
