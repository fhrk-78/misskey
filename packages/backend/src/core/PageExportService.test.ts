/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

process.env.NODE_ENV = 'test';

import { describe, test, expect, vi } from 'vitest';
import { PageExportService } from './PageExportService.js';

function createService(pages: Record<string, any>[], html = 'Hello <b>world</b>') {
	const find = vi.fn()
		.mockResolvedValueOnce(pages)
		.mockResolvedValueOnce([]);

	const config = { url: 'https://example.com/' } as any;
	const pagesRepository = {
		find,
		countBy: vi.fn().mockResolvedValue(pages.length),
	} as any;
	const idService = { parse: () => ({ date: new Date('2024-01-02T03:04:05Z') }) } as any;
	const mfmService = { toHtml: () => html } as any;
	const driveFileEntityService = {
		packManyByIds: async (fileIds: string[]) => fileIds.map(fileId => ({
			id: fileId,
			url: `https://example.com/files/${fileId}`,
			name: `${fileId}.png`,
		})),
	} as any;

	return {
		service: new PageExportService(config, pagesRepository, idService, mfmService, driveFileEntityService),
		find,
	};
}

function createPage(overrides: Record<string, any> = {}) {
	return {
		id: 'page1',
		userId: 'user1',
		title: 'My Page',
		name: 'my-page',
		summary: 'This is a summary.',
		font: 'sans-serif',
		alignCenter: false,
		hideTitleWhenPinned: false,
		updatedAt: new Date('2024-02-03T04:05:06Z'),
		content: [
			{ id: 'block1', type: 'text', text: 'Hello' },
			{
				id: 'block2',
				type: 'section',
				title: 'Section',
				children: [
					{ id: 'block3', type: 'image', fileId: 'file1' },
					{ id: 'block4', type: 'note', note: 'note1' },
				],
			},
		],
		...overrides,
	};
}

const user = { id: 'user1', username: 'alice', name: 'Alice' } as any;

describe('PageExportService', () => {
	test('WXR形式のXMLを生成する', async () => {
		const { service } = createService([createPage()]);

		const xml = await service.generateWxr(user);

		expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
		expect(xml).toContain('<wp:wxr_version>1.2</wp:wxr_version>');
		expect(xml).toContain('<wp:base_site_url>https://example.com</wp:base_site_url>');
		expect(xml).toContain('<wp:author_login><![CDATA[alice]]></wp:author_login>');
		expect(xml).toContain('<title><![CDATA[My Page]]></title>');
		expect(xml).toContain('<link>https://example.com/@alice/pages/my-page</link>');
		expect(xml).toContain('<wp:post_name><![CDATA[my-page]]></wp:post_name>');
		expect(xml).toContain('<wp:status><![CDATA[publish]]></wp:status>');
		expect(xml).toContain('<wp:post_type><![CDATA[page]]></wp:post_type>');
		expect(xml).toContain('<excerpt:encoded><![CDATA[This is a summary.]]></excerpt:encoded>');
		expect(xml).toContain('<p>Hello <b>world</b></p>');
		expect(xml).toContain('<h2>Section</h2>');
		expect(xml).toContain('<figure><img src="https://example.com/files/file1" alt="file1.png" /></figure>');
		expect(xml).toContain('<blockquote><a href="https://example.com/notes/note1">https://example.com/notes/note1</a></blockquote>');
		expect(xml.endsWith('</rss>\n')).toBe(true);
	});

	test('XMLの特殊文字やCDATA終端をエスケープする', async () => {
		const { service } = createService([createPage({
			title: 'A & B <C>',
			name: 'a&b',
		})], 'A ]]> B');

		const xml = await service.generateWxr(user);

		expect(xml).toContain('<title><![CDATA[A & B <C>]]></title>');
		expect(xml).toContain('<link>https://example.com/@alice/pages/a%26b</link>');
		expect(xml).toContain('A ]]]]><![CDATA[> B');
	});

	test('XML 1.0で禁止されている制御文字を除去する', async () => {
		const { service } = createService([createPage({
			title: `title\u0000\u0008\u000B`,
		})]);

		const xml = await service.generateWxr(user);

		expect(xml).toContain('<title><![CDATA[title]]></title>');
		expect(xml).not.toContain('\u0000');
	});

	test('ページがない場合は空のWXRを生成する', async () => {
		const { service, find } = createService([]);

		const xml = await service.generateWxr(user);

		expect(find).toHaveBeenCalledTimes(1);
		expect(xml).toContain('<channel>');
		expect(xml).not.toContain('<item>');
		expect(xml.endsWith('</rss>\n')).toBe(true);
	});

	test('100件ずつページを取得する', async () => {
		const { service, find } = createService([createPage()]);

		await service.generateWxr(user);

		expect(find).toHaveBeenCalledWith(expect.objectContaining({ take: 100, order: { id: 1 } }));
	});
});
