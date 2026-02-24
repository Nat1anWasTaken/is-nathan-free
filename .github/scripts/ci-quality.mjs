import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import path from 'node:path';

const MAX_BUFFER = 20 * 1024 * 1024;
let failed = false;
const summary = [];

function escapeData(value) {
	return String(value).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

function escapeProp(value) {
	return escapeData(value).replace(/:/g, '%3A').replace(/,/g, '%2C');
}

function annotate(level, props, message) {
	const propString = Object.entries(props)
		.filter(([, value]) => value !== undefined && value !== null && value !== '')
		.map(([key, value]) => `${key}=${escapeProp(value)}`)
		.join(',');
	const prefix = propString ? `::${level} ${propString}::` : `::${level}::`;
	console.log(`${prefix}${escapeData(message)}`);
}

function rel(filePath) {
	return path.relative(process.cwd(), filePath).split(path.sep).join('/');
}

function logGroupStart(label) {
	console.log(`::group::${label}`);
}

function logGroupEnd() {
	console.log('::endgroup::');
}

function runCommand(label, cmd, args, options = {}) {
	const { showStdout = true, showStderr = true } = options;
	logGroupStart(label);
	console.log(`$ ${[cmd, ...args].join(' ')}`);

	const result = spawnSync(cmd, args, {
		encoding: 'utf8',
		maxBuffer: MAX_BUFFER,
		env: process.env
	});

	if (showStdout && result.stdout) process.stdout.write(result.stdout);
	if (showStderr && result.stderr) process.stderr.write(result.stderr);

	const status = result.status ?? 1;
	if (result.error) {
		annotate('error', { title: label }, `${label} failed to start: ${result.error.message}`);
	}

	logGroupEnd();
	return { status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

function parsePrettier(output) {
	const lines = output.split(/\r?\n/);
	const files = [];
	for (const line of lines) {
		const match = line.match(/^\[warn\]\s+(.+)$/);
		if (!match) continue;
		const file = match[1].trim();
		if (file.startsWith('Code style issues found')) continue;
		files.push(file);
	}
	for (const file of files) {
		annotate(
			'error',
			{ title: 'Prettier', file },
			'Formatting check failed. Run `pnpm format` to fix this file.'
		);
	}
	return files.length;
}

function parseEslintJson(output) {
	let parsed;
	try {
		parsed = JSON.parse(output || '[]');
	} catch (error) {
		annotate('error', { title: 'ESLint' }, `Could not parse ESLint JSON output: ${error.message}`);
		return { errors: 1, warnings: 0 };
	}

	let errors = 0;
	let warnings = 0;
	for (const fileResult of parsed) {
		const file = fileResult.filePath ? rel(fileResult.filePath) : undefined;
		for (const msg of fileResult.messages ?? []) {
			const level = msg.severity === 2 ? 'error' : 'warning';
			if (level === 'error') errors += 1;
			else warnings += 1;

			const text = msg.ruleId ? `${msg.message} (${msg.ruleId})` : msg.message;
			annotate(
				level,
				{
					title: 'ESLint',
					file,
					line: msg.line || 1,
					col: msg.column || 1,
					endLine: msg.endLine,
					endColumn: msg.endColumn
				},
				text
			);
		}
	}
	return { errors, warnings };
}

function parseSvelteCheckMachine(output) {
	const lines = output.split(/\r?\n/);
	const machineLine =
		/^\d+\s+(ERROR|WARNING)\s+("(?:\\.|[^"\\])*")\s+(\d+):(\d+)\s+("(?:\\.|[^"\\])*")$/;
	let errors = 0;
	let warnings = 0;

	for (const line of lines) {
		const match = line.match(machineLine);
		if (!match) continue;
		const [, severity, fileJson, lineNo, colNo, msgJson] = match;
		const file = JSON.parse(fileJson);
		const message = JSON.parse(msgJson);
		const level = severity === 'ERROR' ? 'error' : 'warning';
		if (level === 'error') errors += 1;
		else warnings += 1;
		annotate(
			level,
			{
				title: 'svelte-check',
				file,
				line: Number(lineNo),
				col: Number(colNo)
			},
			message
		);
	}

	return { errors, warnings };
}

function pushSummaryRow(name, status, details = '') {
	summary.push(`| ${name} | ${status} | ${details} |`);
}

function runPrettier() {
	const result = runCommand('Prettier (check)', 'pnpm', ['exec', 'prettier', '--check', '.']);
	const issueCount = parsePrettier(`${result.stdout}\n${result.stderr}`);
	pushSummaryRow(
		'Prettier',
		result.status === 0 ? 'pass' : 'fail',
		issueCount ? `${issueCount} files` : ''
	);
	if (result.status !== 0) failed = true;
}

function runEslint() {
	const result = runCommand('ESLint', 'pnpm', ['exec', 'eslint', '.', '--format', 'json'], {
		showStdout: false
	});
	const counts = parseEslintJson(result.stdout);
	console.log(`ESLint summary: ${counts.errors} errors, ${counts.warnings} warnings`);
	pushSummaryRow(
		'ESLint',
		result.status === 0 ? 'pass' : 'fail',
		`${counts.errors} errors, ${counts.warnings} warnings`
	);
	if (result.status !== 0) failed = true;
}

function runSvelteCheck() {
	const sync = runCommand('SvelteKit Sync', 'pnpm', ['exec', 'svelte-kit', 'sync']);
	if (sync.status !== 0) {
		annotate('error', { title: 'svelte-kit sync' }, 'SvelteKit sync failed.');
		pushSummaryRow('svelte-kit sync', 'fail');
		failed = true;
		return;
	}
	pushSummaryRow('svelte-kit sync', 'pass');

	const check = runCommand('svelte-check', 'pnpm', [
		'exec',
		'svelte-check',
		'--tsconfig',
		'./tsconfig.json',
		'--output',
		'machine'
	]);
	const counts = parseSvelteCheckMachine(`${check.stdout}\n${check.stderr}`);
	pushSummaryRow(
		'svelte-check',
		check.status === 0 ? 'pass' : 'fail',
		`${counts.errors} errors, ${counts.warnings} warnings`
	);
	if (check.status !== 0) failed = true;
}

function writeStepSummary() {
	const file = process.env.GITHUB_STEP_SUMMARY;
	if (!file) return;
	const content = [
		'## Quality Checks',
		'',
		'| Check | Result | Details |',
		'| --- | --- | --- |',
		...summary
	].join('\n');
	try {
		appendFileSync(file, `${content}\n`);
	} catch {
		// Ignore summary write failures in CI helper.
	}
}

runPrettier();
runEslint();
runSvelteCheck();
writeStepSummary();

if (failed) {
	process.exit(1);
}
