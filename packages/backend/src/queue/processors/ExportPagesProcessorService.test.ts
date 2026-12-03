/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

process.env.NODE_ENV = 'test';

import { describe, test, expect, vi } from 'vitest';
import { ExportPagesProcessorService } from './ExportPagesProcessorService.js';

function createProcessor(overrides: {
	user?: Record<string, any> | null;
	createWxrStream?: () => ReadableStream<string>;
} = {}) {
	const user = overrides.user === undefined ? { id: 'user1' } : overrides.user;

	const usersRepository = {
		findOneBy: vi.fn().mockResolvedValue(user),
	};
	const addFile = vi.fn().mockResolvedValue({ id: 'file1' });
	const driveService = { addFile };
	const pageExportService = {
		createWxrStream: vi.fn(overrides.createWxrStream ?? (() => new ReadableStream<string>({
			start(controller) {
				controller.enqueue('<?xml version="1.0" encoding="UTF-8"?>');
				controller.close();
			},
		}))),
	};
	const logger = {
		info: vi.fn(),
		succ: vi.fn(),
		error: vi.fn(),
	};
	const queueLoggerService = {
		logger: {
			createSubLogger: () => logger,
		},
	};
	const createNotification = vi.fn();
	const notificationService = { createNotification };

	const service = new ExportPagesProcessorService(
		usersRepository as any,
		driveService as any,
		pageExportService as any,
		queueLoggerService as any,
		notificationService as any,
	);

	return { service, usersRepository, addFile, pageExportService, createNotification };
}

describe('ExportPagesProcessorService', () => {
	test('WXRをファイルとしてDriveに保存し、エクスポート完了通知を送る', async () => {
		const { service, addFile, createNotification } = createProcessor();
		const updateProgress = vi.fn();
		const job = { data: { user: { id: 'user1' } }, updateProgress } as any;

		await service.process(job);

		expect(addFile).toHaveBeenCalledTimes(1);
		expect(addFile).toHaveBeenCalledWith(expect.objectContaining({
			user: { id: 'user1' },
			name: expect.stringMatching(/^pages-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.xml$/),
			ext: 'xml',
			force: true,
		}));
		expect(createNotification).toHaveBeenCalledWith('user1', 'exportCompleted', {
			exportedEntity: 'page',
			fileId: 'file1',
		});
	});

	test('ユーザーが存在しない場合は何もしない', async () => {
		const { service, addFile, createNotification } = createProcessor({ user: null });
		const job = { data: { user: { id: 'user1' } }, updateProgress: vi.fn() } as any;

		await service.process(job);

		expect(addFile).not.toHaveBeenCalled();
		expect(createNotification).not.toHaveBeenCalled();
	});
});
