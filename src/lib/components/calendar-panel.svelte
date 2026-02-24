<script lang="ts">
	import { onMount } from 'svelte';
	import { Calendar } from '@fullcalendar/core';
	import dayGridPlugin from '@fullcalendar/daygrid';
	import timeGridPlugin from '@fullcalendar/timegrid';
	import listPlugin from '@fullcalendar/list';
	import iCalendarPlugin from '@fullcalendar/icalendar';

	import FeedLegend from '$lib/components/feed-legend.svelte';
	import ErrorBanner from '$lib/components/error-banner.svelte';
	import GlassCard from '$lib/components/glass-card.svelte';
	import type { FeedConfig } from '$lib/types';

	interface Props {
		feeds?: FeedConfig[];
	}

	let { feeds = [] }: Props = $props();

	let calendarEl: HTMLDivElement | undefined;
	let isLoading = $state(true);
	let loadErrors = $state<string[]>([]);

	onMount(() => {
		if (!calendarEl) return;

		const calendar = new Calendar(calendarEl, {
			plugins: [dayGridPlugin, timeGridPlugin, listPlugin, iCalendarPlugin],
			initialView: 'dayGridMonth',
			height: '100%',
			expandRows: true,
			nowIndicator: true,
			headerToolbar: {
				left: 'prev,next today',
				center: 'title',
				right: 'dayGridMonth,timeGridWeek,listWeek'
			},
			eventTimeFormat: {
				hour: 'numeric',
				minute: '2-digit',
				meridiem: 'short'
			},
			loading(loading) {
				isLoading = loading;
			},
			eventSources: feeds.map((feed) => ({
				url: `/api/ical/${encodeURIComponent(feed.id)}`,
				format: 'ics',
				color: feed.color,
				failure() {
					loadErrors = Array.from(new Set([...loadErrors, `${feed.name} failed to load`]));
				}
			}))
		});

		calendar.render();

		return () => {
			calendar.destroy();
		};
	});
</script>

<GlassCard className="flex h-full min-h-0 flex-col p-3 sm:p-4">
	<div class="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-3" aria-live="polite">
		<FeedLegend {feeds} />

		<span class="text-sm text-slate-600">
			{#if isLoading}
				Loading events...
			{:else}
				Loaded {feeds.length} feed{feeds.length === 1 ? '' : 's'}
			{/if}
		</span>
	</div>

	<div class="shrink-0">
		<ErrorBanner errors={loadErrors} />
	</div>

	<div class="fc-theme-shell min-h-0 flex-1 overflow-hidden rounded-xl">
		<div bind:this={calendarEl} class="h-full"></div>
	</div>
</GlassCard>
