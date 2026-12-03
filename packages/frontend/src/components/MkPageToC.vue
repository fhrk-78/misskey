<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<ul :class="$style.listUl">
	<li v-for="section in sections" :key="section.id">
		<a style="color: var(--MI_THEME-link);" :href="`#${section.id}`">{{ section.title }}</a>
		<MkPageToC v-if="section.type === 'section'" :content="section.children"/>
	</li>
</ul>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import type { entities } from 'misskey-js';

const { content } = defineProps<{
	content: entities.PageBlock[];
}>();

const sections = computed(() => content.filter(block => block.type === 'section'));
</script>

<style lang="scss" module>
.listUl {
	padding-left: 1rem;
	margin: 0;
}
</style>
