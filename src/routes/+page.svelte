<script lang="ts">
	import feedConfigs from '$lib/ical-feeds.json';
	import CalendarPanel from '$lib/components/calendar-panel.svelte';
	import GlassCard from '$lib/components/glass-card.svelte';
	import type { FeedConfig } from '$lib/types';

	const feeds = (feedConfigs as FeedConfig[]).filter((feed) => feed.enabled !== false);
</script>

<svelte:head>
	<title>Is nathan free?</title>
	<meta name="description" content="Is Nathan Free?" />
</svelte:head>

<div class="min-h-screen bg-[#f5f7fb] text-slate-900">
	<div class="mx-auto max-w-[1100px] px-4 pt-9 pb-8">
		<header class="mb-5 text-center">
			<h1 class="m-0 text-[clamp(1.8rem,3.8vw,2.8rem)] leading-none font-extrabold text-slate-900">
				Is Nathan Free?
			</h1>
		</header>

		{#if feeds.length === 0}
			<GlassCard className="grid gap-1.5 p-5">
				<p class="m-0">No enabled calendar feeds yet.</p>
				<p class="m-0">
					Edit
					<code class="rounded-md bg-slate-900/5 px-1.5 py-0.5 font-mono text-[0.95em]"
						>src/lib/ical-feeds.json</code
					>
					and set one or more feeds to
					<code class="rounded-md bg-slate-900/5 px-1.5 py-0.5 font-mono text-[0.95em]"
						>"enabled": true</code
					>.
				</p>
			</GlassCard>
		{:else}
			<CalendarPanel {feeds} />
		{/if}
	</div>
</div>
