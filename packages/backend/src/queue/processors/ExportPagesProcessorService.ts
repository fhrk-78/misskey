/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { TextEncoderStream } from 'node:stream/web';
import { Inject, Injectable } from '@nestjs/common';
import { format as dateFormat } from 'date-fns';
import { DI } from '@/di-symbols.js';
import type { UsersRepository } from '@/models/_.js';
import type Logger from '@/logger.js';
import { DriveService } from '@/core/DriveService.js';
import { PageExportService } from '@/core/PageExportService.js';
import { createTemp } from '@/misc/create-temp.js';
import { bindThis } from '@/decorators.js';
import { FileWriterStream } from '@/misc/FileWriterStream.js';
import { NotificationService } from '@/core/NotificationService.js';
import { QueueLoggerService } from '../QueueLoggerService.js';
import type * as Bull from 'bullmq';
import type { DbJobDataWithUser } from '../types.js';

@Injectable()
export class ExportPagesProcessorService {
	private logger: Logger;

	constructor(
		@Inject(DI.usersRepository)
		private usersRepository: UsersRepository,

		private driveService: DriveService,
		private pageExportService: PageExportService,
		private queueLoggerService: QueueLoggerService,
		private notificationService: NotificationService,
	) {
		this.logger = this.queueLoggerService.logger.createSubLogger('export-pages');
	}

	@bindThis
	public async process(job: Bull.Job<DbJobDataWithUser>): Promise<void> {
		this.logger.info(`Exporting pages of ${job.data.user.id} ...`);

		const user = await this.usersRepository.findOneBy({ id: job.data.user.id });
		if (user == null) {
			return;
		}

		const [path, cleanup] = await createTemp();

		this.logger.info(`Temp file is ${path}`);

		try {
			// メモリが足りなくならないようにストリームで処理する
			await this.pageExportService.createWxrStream(user, (exported, total) => {
				job.updateProgress(total > 0 ? exported / total * 100 : 100);
			})
				.pipeThrough(new TextEncoderStream())
				.pipeTo(new FileWriterStream(path));

			this.logger.succ(`Exported to: ${path}`);

			const fileName = 'pages-' + dateFormat(new Date(), 'yyyy-MM-dd-HH-mm-ss') + '.xml';
			const driveFile = await this.driveService.addFile({ user, path, name: fileName, force: true, ext: 'xml' });

			this.logger.succ(`Exported to: ${driveFile.id}`);

			this.notificationService.createNotification(user.id, 'exportCompleted', {
				exportedEntity: 'page',
				fileId: driveFile.id,
			});
		} finally {
			cleanup();
		}
	}
}
