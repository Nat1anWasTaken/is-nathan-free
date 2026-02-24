<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		as?: keyof HTMLElementTagNameMap;
		className?: string;
		children?: Snippet;
	}

	let { as = 'section', className = '', children }: Props = $props();
</script>

<svelte:element
	this={as}
	class={`rounded-2xl border border-slate-400/30 bg-white/80 shadow-[0_12px_32px_rgb(15_23_42_/_0.08),0_2px_8px_rgb(15_23_42_/_0.04)] backdrop-blur-md ${className}`.trim()}
>
	{@render children?.()}
</svelte:element>
