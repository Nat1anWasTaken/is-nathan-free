import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import feedConfigs from '$lib/ical-feeds.json';

type FeedConfig = {
	id: string;
	name: string;
	url: string;
	color?: string;
	enabled?: boolean;
};

const feeds = (feedConfigs as FeedConfig[]).filter((feed) => feed.enabled !== false);

export const GET: RequestHandler = async ({ params, fetch }) => {
	const sourceId = params.sourceId;
	const feed = feeds.find((candidate) => candidate.id === sourceId);

	if (!feed) {
		throw error(404, 'Unknown iCal source');
	}

	let upstream: Response;

	try {
		upstream = await fetch(feed.url, {
			headers: {
				accept: 'text/calendar,text/plain;q=0.9,*/*;q=0.8'
			}
		});
	} catch {
		throw error(502, `Failed to fetch ${feed.name} calendar`);
	}

	if (!upstream.ok) {
		throw error(502, `Upstream calendar returned ${upstream.status}`);
	}

	const body = await upstream.text();
	const contentType = upstream.headers.get('content-type') ?? 'text/calendar; charset=utf-8';

	return new Response(body, {
		headers: {
			'content-type': contentType,
			'cache-control': 'public, max-age=300'
		}
	});
};
