<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<div :class="$style.pageSub" class="_gaps">
	<div class="_panel _gaps_s" :class="$style.pageSubChildren">
		<span :class="$style.pageSubHeading">{{ i18n.ts.pageAuthor }}</span>
		<div :class="$style.pageSubUser">
			<MkA :to="`/@${page.user.username}`" :class="$style.pageSubProfile">
				<MkAvatar :user="page.user" :class="$style.pageSubAvatar" indicator preview/>
				<span :class="$style.pageSubNames">
					<MkUserName :user="page.user" :class="$style.pageSubName" :nowrap="false"/>
					<MkAcct :user="page.user" :class="$style.pageSubAcct"/>
				</span>
			</MkA>
			<MkA :to="`/@${page.user.username}`" class="_button" :class="$style.pageSubLink">
				{{ i18n.ts.profile }}
				<i class="ti ti-arrow-up-right"></i>
			</MkA>
		</div>
	</div>
	<div class="_panel _gaps_s" :class="$style.pageSubChildren">
		<span :class="$style.pageSubHeading">{{ i18n.ts._pages.tableOfContents }}</span>
		<MkPageToC :content="page.content"/>
	</div>
	<div class="_panel _gaps_s" :class="$style.pageSubChildren">
		<div :class="$style.pageSubBottomArea">
			<MkA v-if="page.userId === $i?.id" v-tooltip="i18n.ts._pages.editThisPage" :to="`/pages/edit/${page.id}`" class="_button" :class="$style.generalActionButton"><i class="ti ti-pencil ti-fw"></i></MkA>
			<button v-tooltip="i18n.ts.copyLink" class="_button" :class="$style.generalActionButton" @click="copyLinkHandler"><i class="ti ti-link ti-fw"></i></button>
			<button v-tooltip="i18n.ts.share" class="_button" :class="$style.generalActionButton" @click="shareHandler"><i class="ti ti-share ti-fw"></i></button>
		</div>
	</div>
</div>
</template>

<script setup lang="ts">
import * as Misskey from 'misskey-js';
import { i18n } from '@/i18n';
import MkPageToC from '@/components/MkPageToC.vue';
import { $i } from '@/i';

defineProps<{
	page: Misskey.entities.Page,
	copyLinkHandler: () => void,
	shareHandler: (ev: PointerEvent) => void,
}>();
</script>

<style lang="scss" module>
.pageSub {
	position: sticky;

	top: 72px;
	width: 220px;
	box-sizing: border-box;

	z-index: 99;

	@media (max-width: 650px) {
		width: 100%;
		display: none;
	}
}

.pageSubChildren {
	padding: 1.5rem;
}

.pageSubHeading {
	font-size: 1.15rem;
	font-weight: bold;
	margin: 0;
}

.pageSubUser {
	display: flex;
	flex-direction: column;
	gap: var(--MI-margin);
}

.pageSubProfile {
	display: flex;
	align-items: center;
	gap: var(--MI-marginHalf);
	min-width: 0;
}

.pageSubAvatar {
	width: 3rem;
	height: 3rem;
	flex: 0 0 auto;
}

.pageSubNames {
	min-width: 0;
}

.pageSubName,
.pageSubAcct {
	display: block;
}

.pageSubName {
	font-weight: 700;
}

.pageSubAcct {
	font-size: 90%;
	opacity: 0.7;
}

.pageSubLink {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: var(--MI-marginHalf);
	padding: 0.6rem;
	border-radius: var(--MI-radius);
	background: var(--MI_THEME-buttonBg);

	&:hover {
		background: var(--MI_THEME-buttonHoverBg);
		text-decoration: none;
	}
}

.pageSubBottomArea {
	width: 100%;
	display: flex;
	gap: 1rem;
	justify-content: center;
}

.generalActionButton {
	height: 2.5rem;
	width: 2.5rem;
	text-align: center;
	border-radius: 99rem;

	& :global(.ti) {
		line-height: 2.5rem;
	}

	&:hover,
	&:focus-visible {
		background-color: var(--MI_THEME-accentedBg);
		color: var(--MI_THEME-accent);
		text-decoration: none;
		outline: none;
	}
}
</style>
