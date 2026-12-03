/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { MoreThan } from 'typeorm';
import * as mfm from 'mfm-js';
import { DI } from '@/di-symbols.js';
import type { Config } from '@/config.js';
import type { MiPage, PagesRepository } from '@/models/_.js';
import type { MiUser } from '@/models/User.js';
import type { Packed } from '@/misc/json-schema.js';
import { bindThis } from '@/decorators.js';
import { IdService } from '@/core/IdService.js';
import { MfmService } from '@/core/MfmService.js';
import { DriveFileEntityService } from '@/core/entities/DriveFileEntityService.js';

const XML_ESCAPE_MAP: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	'\'': '&apos;',
};

function sanitizeXml(text: string): string {
	// XML 1.0 で許可されていない制御文字を除去する
	return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

function escapeXml(text: string): string {
	return sanitizeXml(text).replace(/[&<>"']/g, (char) => XML_ESCAPE_MAP[char]);
}

function cdata(text: string): string {
	return `<![CDATA[${sanitizeXml(text).replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;
}

function formatWpDate(date: Date): string {
	return date.toISOString().slice(0, 19).replace('T', ' ');
}

function collectImageFileIds(blocks: Record<string, any>[], fileIds: Set<string>): void {
	for (const block of blocks) {
		if (block.type === 'image' && typeof block.fileId === 'string') {
			fileIds.add(block.fileId);
		} else if (block.type === 'section' && Array.isArray(block.children)) {
			collectImageFileIds(block.children, fileIds);
		}
	}
}

@Injectable()
export class PageExportService {
	constructor(
		@Inject(DI.config)
		private config: Config,

		@Inject(DI.pagesRepository)
		private pagesRepository: PagesRepository,

		private idService: IdService,
		private mfmService: MfmService,
		private driveFileEntityService: DriveFileEntityService,
	) {
	}

	/**
	 * ユーザーの Pages を WXR (WordPress eXtended RSS) 形式の XML ストリームとして生成する。
	 * メモリ使用量を抑えるため、ページを 100 件ずつ取得して逐次出力する。
	 */
	@bindThis
	public createWxrStream(user: MiUser, onProgress?: (exported: number, total: number) => void): ReadableStream<string> {
		const baseUrl = this.config.url.replace(/\/+$/, '');
		const userPageUrl = `${baseUrl}/@${user.username}/pages`;

		let cursor: MiPage['id'] | null = null;
		let postId = 0;
		let exportedCount = 0;
		const totalPromise = this.pagesRepository.countBy({ userId: user.id });

		const header = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:excerpt="http://wordpress.org/export/1.2/excerpt/" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:wfw="http://wellformedweb.org/CommentAPI/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:wp="http://wordpress.org/export/1.2/">
<channel>
	<title>${cdata(`${user.name ?? user.username} - Misskey Pages`)}</title>
	<link>${escapeXml(userPageUrl)}</link>
	<description>${cdata('Pages exported from Misskey')}</description>
	<pubDate>${new Date().toUTCString()}</pubDate>
	<wp:wxr_version>1.2</wp:wxr_version>
	<wp:base_site_url>${escapeXml(baseUrl)}</wp:base_site_url>
	<wp:base_blog_url>${escapeXml(userPageUrl)}</wp:base_blog_url>
	<wp:author>
		<wp:author_id>1</wp:author_id>
		<wp:author_login>${cdata(user.username)}</wp:author_login>
		<wp:author_email>${cdata('')}</wp:author_email>
		<wp:author_display_name>${cdata(user.name ?? user.username)}</wp:author_display_name>
		<wp:author_first_name>${cdata('')}</wp:author_first_name>
		<wp:author_last_name>${cdata('')}</wp:author_last_name>
	</wp:author>
	<generator>Misskey</generator>
`;

		const footer = `</channel>
</rss>
`;

		return new ReadableStream<string>({
			start: (controller) => {
				controller.enqueue(header);
			},
			pull: async (controller) => {
				const pages = await this.pagesRepository.find({
					where: {
						userId: user.id,
						...(cursor !== null ? { id: MoreThan(cursor) } : {}),
					},
					take: 100,
					order: { id: 1 },
				});

				if (pages.length === 0) {
					controller.enqueue(footer);
					controller.close();
					return;
				}

				cursor = pages.at(-1)?.id ?? null;

				const fileIds = new Set<string>();
				for (const page of pages) {
					collectImageFileIds(page.content, fileIds);
				}
				const files = await this.driveFileEntityService.packManyByIds([...fileIds]);
				const fileMap = new Map(files.map(file => [file.id, file]));

				let chunk = '';
				for (const page of pages) {
					postId++;
					chunk += this.serializePage(page, postId, user.username, userPageUrl, fileMap);
				}
				controller.enqueue(chunk);

				exportedCount += pages.length;
				onProgress?.(exportedCount, await totalPromise);
			},
		});
	}

	@bindThis
	public async generateWxr(user: MiUser): Promise<string> {
		let xml = '';
		for await (const chunk of this.createWxrStream(user)) {
			xml += chunk;
		}
		return xml;
	}

	private serializePage(
		page: MiPage,
		postId: number,
		username: string,
		baseUrl: string,
		files: Map<string, Packed<'DriveFile'>>,
	): string {
		const createdAt = this.idService.parse(page.id).date;
		const modifiedAt = page.updatedAt;
		const url = `${baseUrl}/${encodeURIComponent(page.name)}`;
		const contentHtml = this.blocksToHtml(page.content, files, 0);

		return `	<item>
		<title>${cdata(page.title || page.name)}</title>
		<link>${escapeXml(url)}</link>
		<pubDate>${createdAt.toUTCString()}</pubDate>
		<dc:creator>${cdata(username)}</dc:creator>
		<guid isPermaLink="false">${escapeXml(url)}</guid>
		<description></description>
		<content:encoded>${cdata(contentHtml)}</content:encoded>
		<excerpt:encoded>${cdata(page.summary ?? '')}</excerpt:encoded>
		<wp:post_id>${postId}</wp:post_id>
		<wp:post_date>${cdata(formatWpDate(createdAt))}</wp:post_date>
		<wp:post_date_gmt>${cdata(formatWpDate(createdAt))}</wp:post_date_gmt>
		<wp:post_modified>${cdata(formatWpDate(modifiedAt))}</wp:post_modified>
		<wp:post_modified_gmt>${cdata(formatWpDate(modifiedAt))}</wp:post_modified_gmt>
		<wp:comment_status>${cdata('closed')}</wp:comment_status>
		<wp:ping_status>${cdata('closed')}</wp:ping_status>
		<wp:post_name>${cdata(page.name)}</wp:post_name>
		<wp:status>${cdata('publish')}</wp:status>
		<wp:post_parent>0</wp:post_parent>
		<wp:menu_order>0</wp:menu_order>
		<wp:post_type>${cdata('page')}</wp:post_type>
		<wp:post_password>${cdata('')}</wp:post_password>
		<wp:is_sticky>0</wp:is_sticky>
	</item>
`;
	}

	private blocksToHtml(
		blocks: Record<string, any>[],
		files: Map<string, Packed<'DriveFile'>>,
		depth: number,
	): string {
		const html: string[] = [];

		for (const block of blocks) {
			switch (block.type) {
				case 'text': {
					if (typeof block.text !== 'string') break;
					const text = this.mfmService.toHtml(mfm.parse(block.text));
					if (text != null && text !== '') html.push(`<p>${text}</p>`);
					break;
				}
				case 'section': {
					if (!Array.isArray(block.children)) break;
					const level = Math.min(depth + 2, 6);
					if (typeof block.title === 'string' && block.title !== '') {
						html.push(`<h${level}>${escapeXml(block.title)}</h${level}>`);
					}
					const children = this.blocksToHtml(block.children, files, depth + 1);
					if (children !== '') html.push(children);
					break;
				}
				case 'image': {
					if (typeof block.fileId !== 'string') break;
					const file = files.get(block.fileId);
					if (file == null) break;
					html.push(`<figure><img src="${escapeXml(file.url)}" alt="${escapeXml(file.name)}" /></figure>`);
					break;
				}
				case 'note': {
					if (typeof block.note !== 'string' || block.note === '') break;
					const noteUrl = `${this.config.url.replace(/\/+$/, '')}/notes/${encodeURIComponent(block.note)}`;
					html.push(`<blockquote><a href="${escapeXml(noteUrl)}">${escapeXml(noteUrl)}</a></blockquote>`);
					break;
				}
			}
		}

		return html.join('\n');
	}
}
