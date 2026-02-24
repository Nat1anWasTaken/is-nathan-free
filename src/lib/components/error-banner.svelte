<script lang="ts">
	interface Props {
		errors?: string[];
	}

	let { errors = [] }: Props = $props();
</script>

{#if errors.length > 0}
	<div
		class="mb-3 grid gap-1 rounded-xl border border-red-500/25 bg-red-50/90 px-3 py-2.5 text-red-800"
		role="status"
	>
		<p class="m-0">
			One or more feeds failed to load (invalid URL, auth issue, or upstream error):
		</p>
		{#each errors as error, index (`${error}-${index}`)}
			<p class="m-0">{error}</p>
		{/each}
	</div>
{/if}
