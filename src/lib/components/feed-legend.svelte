<script lang="ts">
	import type { FeedConfig } from '$lib/types';

	interface Props {
		feeds?: FeedConfig[];
	}

	let { feeds = [] }: Props = $props();
</script>

<div class="flex flex-wrap gap-x-3 gap-y-2">
	{#each feeds as feed (feed.id)}
		<span class="inline-flex items-center gap-1.5 text-sm text-slate-700">
			<span
				class="inline-block h-2.5 w-2.5 rounded-full shadow-[0_0_0_2px_rgb(255_255_255_/_0.85)]"
				style={`background-color: ${feed.color ?? '#2563eb'}`}
				aria-hidden="true"
			></span>
			{feed.name}
		</span>
	{/each}
</div>
