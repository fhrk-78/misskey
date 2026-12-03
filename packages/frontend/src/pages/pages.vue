<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader v-model:tab="tab" :actions="headerActions" :tabs="headerTabs" :swipable="true">
	<div class="_spacer" style="--MI_SPACER-w: 700px;">
		<div v-if="tab === 'featured'">
			<MkPagination v-slot="{items}" :paginator="featuredPagesPaginator">
				<div class="_gaps">
					<MkPagePreview v-for="page in items" :key="page.id" :page="page"/>
				</div>
			</MkPagination>
		</div>

		<div v-else-if="tab === 'my'" class="_gaps">
			<MkButton class="new" @click="create()"><i class="ti ti-plus"></i></MkButton>
			<MkPagination v-slot="{items}" :paginator="myPagesPaginator">
				<div class="_gaps">
					<MkPagePreview v-for="page in items" :key="page.id" :page="page"/>
				</div>
			</MkPagination>
		</div>

		<div v-else-if="tab === 'drafts'" class="_gaps">
			<MkPagination v-slot="{items}" :paginator="draftsPaginator">
				<div class="_gaps">
					<div v-for="draft in items" :key="draft.id" class="_panel" :class="$style.draft">
						<MkA :to="`/pages/draft/${ draft.id }`" :class="$style.draftLink">
							<div :class="$style.draftTitle">{{ draft.title || draft.name }}</div>
							<div v-if="draft.summary" :class="$style.draftSummary">{{ draft.summary }}</div>
							<div :class="$style.draftMeta">
								<span v-if="draft.pageId" :class="$style.draftBadge">{{ i18n.ts._pages.draftOfPublishedPage }}</span>
								<span><i class="ti ti-clock"></i> <MkTime :time="draft.updatedAt"/></span>
							</div>
						</MkA>
						<button class="_button" :class="$style.draftDelete" @click="deleteDraft(draft)"><i class="ti ti-trash"></i></button>
					</div>
				</div>
			</MkPagination>
		</div>

		<div v-else-if="tab === 'liked'">
			<MkPagination v-slot="{items}" :paginator="likedPagesPaginator">
				<div class="_gaps">
					<MkPagePreview v-for="like in items" :key="like.page.id" :page="like.page"/>
				</div>
			</MkPagination>
		</div>
	</div>
</PageWithHeader>
</template>

<script lang="ts" setup>
import { computed, markRaw, ref } from 'vue';
import * as Misskey from 'misskey-js';
import MkPagePreview from '@/components/MkPagePreview.vue';
import MkPagination from '@/components/MkPagination.vue';
import MkButton from '@/components/MkButton.vue';
import { i18n } from '@/i18n.js';
import { definePage } from '@/page.js';
import { useRouter } from '@/router.js';
import { Paginator } from '@/utility/paginator.js';
import * as os from '@/os.js';
import { $i } from '@/i.js';

const router = useRouter();

const tab = ref('featured');

const featuredPagesPaginator = markRaw(new Paginator('pages/featured', {
	noPaging: true,
}));
const myPagesPaginator = markRaw(new Paginator('i/pages', {
	limit: 5,
}));
const draftsPaginator = markRaw(new Paginator('pages/drafts/list', {
	limit: 10,
}));
const likedPagesPaginator = markRaw(new Paginator('i/page-likes', {
	limit: 5,
}));

function create() {
	router.push('/pages/new');
}

async function deleteDraft(draft: Misskey.entities.PageDraft) {
	const { canceled } = await os.confirm({
		type: 'warning',
		text: i18n.ts._pages.deleteDraftAreYouSure,
	});

	if (canceled) return;

	await os.apiWithDialog('pages/drafts/delete', {
		draftId: draft.id,
	});

	os.toast(i18n.ts._pages.draftDeleted);
	draftsPaginator.reload();
}

const headerActions = computed(() => [{
	icon: 'ti ti-plus',
	text: i18n.ts.create,
	handler: create,
}]);

const headerTabs = computed(() => [{
	key: 'featured',
	title: i18n.ts._pages.featured,
	icon: 'ti ti-flare',
}, {
	key: 'my',
	title: i18n.ts._pages.my,
	icon: 'ti ti-edit',
}, ...($i ? [{
	key: 'drafts',
	title: i18n.ts.draft,
	icon: 'ti ti-file-pencil',
}] : []), {
	key: 'liked',
	title: i18n.ts._pages.liked,
	icon: 'ti ti-heart',
}]);

definePage(() => ({
	title: i18n.ts.pages,
	icon: 'ti ti-note',
}));
</script>

<style lang="scss" module>
.draft {
	display: flex;
	align-items: center;
	gap: 8px;
	padding: 12px 16px;
}

.draftLink {
	display: block;
	flex: 1;
	min-width: 0;

	&:hover {
		text-decoration: none;
	}
}

.draftTitle {
	overflow: hidden;
	font-weight: bold;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.draftSummary {
	overflow: hidden;
	margin-top: 4px;
	font-size: 0.9em;
	opacity: 0.8;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.draftMeta {
	display: flex;
	gap: 8px;
	align-items: center;
	margin-top: 4px;
	font-size: 0.8em;
	opacity: 0.7;
}

.draftBadge {
	padding: 0 8px;
	border-radius: 999px;
	background: var(--MI_THEME-accentedBg);
	color: var(--MI_THEME-accent);
}

.draftDelete {
	padding: 8px;
	opacity: 0.7;

	&:hover {
		color: var(--MI_THEME-error);
		opacity: 1;
	}
}
</style>
