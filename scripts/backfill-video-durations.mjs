#!/usr/bin/env node
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const DEFAULT_LIMIT = 50;
const DEFAULT_CONCURRENCY = 2;
const DEFAULT_DELAY_MS = 500;
const WATCH_URL = 'https://www.youtube.com/watch?v=';
const YOUTUBE_API_URL = 'https://www.googleapis.com/youtube/v3/videos';
const YOUTUBE_BATCH_SIZE = 50;
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const MISSING_DURATION = '(duration_seconds.is.null,duration_seconds.lte.0)';

function integerArgument(value, name, min, max) {
  const number = Number(value);
  if (!value || !/^\d+$/.test(value) || !Number.isSafeInteger(number) || number < min || number > max) {
    throw new Error(`Invalid ${name}: expected an integer from ${min} to ${max}`);
  }
  return number;
}

export function parseArgs(argv) {
  const args = {
    write: false,
    dryRun: false,
    limit: DEFAULT_LIMIT,
    concurrency: DEFAULT_CONCURRENCY,
    delayMs: DEFAULT_DELAY_MS,
    after: null,
    categoryId: null,
    channel: null,
    provider: 'auto',
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = argv[index + 1];

    if (arg === '--write') {
      args.write = true;
      continue;
    }
    if (arg === '--dry-run') {
      args.dryRun = true;
      continue;
    }
    if (arg === '--limit') {
      args.limit = integerArgument(next, arg, 1, 1000);
      index += 1;
      continue;
    }
    if (arg === '--concurrency') {
      args.concurrency = integerArgument(next, arg, 1, 5);
      index += 1;
      continue;
    }
    if (arg === '--delay-ms') {
      args.delayMs = integerArgument(next, arg, 0, 60000);
      index += 1;
      continue;
    }
    if (arg === '--provider') {
      if (!['auto', 'api', 'html'].includes(next)) throw new Error('Invalid --provider: expected auto, api or html');
      args.provider = next;
      index += 1;
      continue;
    }
    if (arg === '--channel') {
      if (!next || next.startsWith('--') || !next.trim() || next.length > 200 || /[\u0000-\u001f\u007f]/.test(next)) {
        throw new Error('Invalid --channel: expected an exact channel name (1–200 characters)');
      }
      args.channel = next.trim();
      index += 1;
      continue;
    }
    if (arg === '--category-id') {
      if (!next || !UUID.test(next)) throw new Error('Invalid --category-id: expected a category UUID');
      args.categoryId = next;
      index += 1;
      continue;
    }
    if (arg === '--after') {
      if (!next || !UUID.test(next)) throw new Error('Invalid --after: expected a video UUID');
      args.after = next;
      index += 1;
      continue;
    }
    throw new Error(`Unknown option: ${arg}`);
  }

  // Explicit dry-run always wins, regardless of argument order.
  if (args.dryRun) args.write = false;
  args.dryRun = !args.write;

  return args;
}

// A single-value IN filter uses PostgREST's documented quoted-literal grammar.
function channelFilter(channel) {
  return 'in.("' + channel.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '")';
}

export function buildCandidateUrl(restUrl, args) {
  const params = new URLSearchParams({
    select: 'id,youtube_id,duration_seconds',
    or: MISSING_DURATION,
    youtube_id: 'not.is.null',
    order: 'id.asc',
    limit: String(args.limit),
  });
  if (args.after) params.set('id', 'gt.' + args.after);
  if (args.categoryId) params.set('category_id', 'eq.' + args.categoryId);
  if (args.channel) params.set('channel_name', channelFilter(args.channel));
  return restUrl + '/videos?' + params;
}

export function buildUpdateUrl(restUrl, video, categoryId = null, channel = null) {
  const params = new URLSearchParams({
    id: 'eq.' + video.id,
    youtube_id: 'eq.' + video.youtube_id,
    or: MISSING_DURATION,
    select: 'id',
  });
  if (categoryId) params.set('category_id', 'eq.' + categoryId);
  if (channel) params.set('channel_name', channelFilter(channel));
  return restUrl + '/videos?' + params;
}

async function loadDotEnv(cwd = process.cwd()) {
  const envPath = path.join(cwd, '.env');
  let contents = '';

  try {
    contents = await readFile(envPath, 'utf8');
  } catch {
    return;
  }

  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) continue;

    const key = trimmed.slice(0, separatorIndex).trim();
    const rawValue = trimmed.slice(separatorIndex + 1).trim();
    if (!key || process.env[key]) continue;

    process.env[key] = rawValue.replace(/^['"]|['"]$/g, '');
  }
}

export function parseIso8601DurationToSeconds(value) {
  if (typeof value !== 'string') return null;

  const match = value.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!match) return null;

  const days = Number.parseInt(match[1] ?? '0', 10);
  const hours = Number.parseInt(match[2] ?? '0', 10);
  const minutes = Number.parseInt(match[3] ?? '0', 10);
  const seconds = Number.parseInt(match[4] ?? '0', 10);
  const total = days * 86400 + hours * 3600 + minutes * 60 + seconds;

  return Number.isSafeInteger(total) && total > 0 && total <= 2147483647 ? total : null;
}

export function extractDurationSecondsFromYoutubeHtml(html) {
  if (typeof html !== 'string' || html.length === 0) return null;

  const lengthSecondsMatch = html.match(/"lengthSeconds"\s*:\s*"(\d+)"/);
  if (lengthSecondsMatch?.[1]) {
    const seconds = Number.parseInt(lengthSecondsMatch[1], 10);
    if (Number.isSafeInteger(seconds) && seconds > 0 && seconds <= 2147483647) return seconds;
  }

  const isoDurationMatch =
    html.match(/itemprop=["']duration["'][^>]+content=["']([^"']+)["']/i) ??
    html.match(/content=["']([^"']+)["'][^>]+itemprop=["']duration["']/i) ??
    html.match(/"duration"\s*:\s*"([^"]+)"/);

  if (isoDurationMatch?.[1]) {
    return parseIso8601DurationToSeconds(isoDurationMatch[1]);
  }

  return null;
}

export async function fetchApiDurations(youtubeIds, apiKey, fetcher = fetch) {
  if (!apiKey) throw new Error('Missing YOUTUBE_API_KEY for official metadata provider.');
  const ids = [...new Set(youtubeIds.filter(id => typeof id === 'string' && YOUTUBE_ID.test(id)))];
  const durations = new Map();

  for (let offset = 0; offset < ids.length; offset += YOUTUBE_BATCH_SIZE) {
    const batch = ids.slice(offset, offset + YOUTUBE_BATCH_SIZE);
    const requested = new Set(batch);
    const params = new URLSearchParams({
      part: 'contentDetails,snippet',
      id: batch.join(','),
      fields: 'items(id,contentDetails(duration),snippet(liveBroadcastContent))',
      key: apiKey,
    });
    let response;
    try {
      response = await fetcher(YOUTUBE_API_URL + '?' + params, {
        signal: AbortSignal.timeout(20000),
        headers: { accept: 'application/json' },
      });
    } catch {
      // Do not leak credentials from the request URL in a network error.
      throw new Error('YouTube Data API request failed.');
    }
    if (!response.ok) throw new Error(`YouTube Data API responded with HTTP ${response.status}.`);
    const data = await response.json().catch(() => null);
    if (!Array.isArray(data?.items)) throw new Error('Invalid YouTube Data API response.');
    for (const item of data.items) {
      if (!requested.has(item?.id) || item?.snippet?.liveBroadcastContent !== 'none') continue;
      const seconds = parseIso8601DurationToSeconds(item?.contentDetails?.duration);
      if (seconds !== null) durations.set(item.id, seconds);
    }
  }

  return durations;
}

function getSupabaseAdminKey() {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return process.env.SUPABASE_SERVICE_ROLE_KEY;
  }

  if (process.env.SUPABASE_SECRET_KEY) {
    return process.env.SUPABASE_SECRET_KEY;
  }

  if (process.env.SUPABASE_SECRET_KEYS) {
    try {
      const secretKeys = JSON.parse(process.env.SUPABASE_SECRET_KEYS);
      const firstKey = Object.values(secretKeys).find((value) => typeof value === 'string' && value.length > 0);
      if (typeof firstKey === 'string') return firstKey;
    } catch {
      return null;
    }
  }

  return null;
}

async function resolveDurationSeconds(youtubeId) {
  const response = await fetch(`${WATCH_URL}${encodeURIComponent(youtubeId)}`, {
    signal: AbortSignal.timeout(20000),
    headers: {
      accept: 'text/html,application/xhtml+xml',
      'accept-language': 'en-US,en;q=0.9,pt;q=0.8',
      'user-agent': 'TubeO2DurationBackfill/1.0 (+https://open2.tech)',
    },
  });

  if (!response.ok) {
    throw new Error(`YouTube responded with HTTP ${response.status}`);
  }

  return extractDurationSecondsFromYoutubeHtml(await response.text());
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function mapWithConcurrency(items, concurrency, delayMs, mapper) {
  const results = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const current = cursor;
      cursor += 1;

      results[current] = await mapper(items[current], current);
      if (delayMs > 0) {
        await sleep(delayMs);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

async function writeReport(report) {
  const logsDir = path.join(process.cwd(), 'docs', 'logs');
  await mkdir(logsDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const reportPath = path.join(logsDir, `video_durations_backfill_${timestamp}.json`);
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  return reportPath;
}

async function main() {
  const startedAt = new Date().toISOString();
  const args = parseArgs(process.argv.slice(2));
  await loadDotEnv();

  const supabaseUrl = process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const serviceRoleKey = getSupabaseAdminKey();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing VITE_SUPABASE_URL/SUPABASE_URL or Supabase admin key.');
  }

  const restUrl = `${supabaseUrl.replace(/\/$/, '')}/rest/v1`;
  const supabaseHeaders = {
    apikey: serviceRoleKey,
    authorization: `Bearer ${serviceRoleKey}`,
  };

  const videosResponse = await fetch(
    buildCandidateUrl(restUrl, args),
    { headers: supabaseHeaders, signal: AbortSignal.timeout(20000) },
  );

  if (!videosResponse.ok) {
    throw new Error(`Failed fetching videos: HTTP ${videosResponse.status} ${await videosResponse.text()}`);
  }

  const rows = await videosResponse.json();
  const apiKey = process.env.YOUTUBE_API_KEY;
  const provider = args.provider === 'auto' ? (apiKey ? 'api' : 'html') : args.provider;
  // Fetch every official batch before writing any rows. Quota/auth errors abort the sweep.
  const apiDurations = provider === 'api' ? await fetchApiDurations(rows.map(row => row.youtube_id), apiKey) : null;
  const report = {
    provider,
    started_at: startedAt,
    completed_at: null,
    mode: args.write ? 'write' : 'dry-run',
    limit: args.limit,
    concurrency: args.concurrency,
    delay_ms: args.delayMs,
    after: args.after,
    category_id: args.categoryId,
    channel_name: args.channel,
    next_after: rows.length === args.limit ? rows.at(-1).id : null,
    totals: {
      candidates: rows.length,
      resolved: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
    },
    items: [],
  };

  const results = await mapWithConcurrency(rows, args.concurrency, args.delayMs, async (video) => {
    try {
      const durationSeconds = !YOUTUBE_ID.test(video.youtube_id ?? '') ? null : apiDurations ? apiDurations.get(video.youtube_id) ?? null : await resolveDurationSeconds(video.youtube_id);
      if (!durationSeconds) {
        return {
          id: video.id,
          youtube_id: video.youtube_id,
          previous_duration_seconds: video.duration_seconds,
          status: 'skipped',
          reason: !YOUTUBE_ID.test(video.youtube_id ?? '') ? 'invalid_youtube_id' : provider === 'api' ? 'duration_not_available_from_api' : 'duration_not_found_in_public_html',
        };
      }

      const item = {
        id: video.id,
        youtube_id: video.youtube_id,
        previous_duration_seconds: video.duration_seconds,
        duration_seconds: durationSeconds,
        status: args.write ? 'updated' : 'resolved_dry_run',
      };

      if (args.write) {
        const updateResponse = await fetch(buildUpdateUrl(restUrl, video, args.categoryId, args.channel), {
          method: 'PATCH',
          signal: AbortSignal.timeout(20000),
          headers: {
            ...supabaseHeaders,
            'content-type': 'application/json',
            prefer: 'return=representation',
          },
          body: JSON.stringify({
            duration_seconds: durationSeconds,
            updated_at: new Date().toISOString(),
          }),
        });

        if (!updateResponse.ok) {
          throw new Error(`Failed updating video: HTTP ${updateResponse.status} ${await updateResponse.text()}`);
        }
        const changed = await updateResponse.json();
        if (!Array.isArray(changed) || changed.length !== 1) {
          return { ...item, status: 'skipped', reason: 'candidate_changed_concurrently' };
        }
      }

      return item;
    } catch (error) {
      return {
        id: video.id,
        youtube_id: video.youtube_id,
        previous_duration_seconds: video.duration_seconds,
        status: 'failed',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  });

  report.items = results;
  for (const item of results) {
    if (item.status === 'updated') report.totals.updated += 1;
    if (item.status === 'resolved_dry_run') report.totals.resolved += 1;
    if (item.status === 'skipped') report.totals.skipped += 1;
    if (item.status === 'failed') report.totals.failed += 1;
  }
  report.completed_at = new Date().toISOString();

  const reportPath = await writeReport(report);
  console.log(`Mode: ${report.mode}`);
  console.log(`Provider: ${provider}`);
  console.log(`Candidates: ${report.totals.candidates}`);
  console.log(`Resolved: ${report.totals.resolved}`);
  console.log(`Updated: ${report.totals.updated}`);
  console.log(`Skipped: ${report.totals.skipped}`);
  console.log(`Failed: ${report.totals.failed}`);
  console.log(`Report: ${reportPath}`);
  console.log(`Next cursor: ${report.next_after ?? 'end of sweep'}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
