import { createHash } from 'node:crypto';
import type { NewsArticle, SourceMeta } from '@courtside/shared';
import { XMLParser } from 'fast-xml-parser';
import { env } from '../config/env';
import { DAY, MINUTE } from '../utils/cache';
import { fetchJson, fetchText } from '../utils/http';
import { limiters } from './sports/providers';
import { cachedSource, httpsOrNull } from './sports/shared';

/**
 * Basketball news aggregation. Only headline, short excerpt, image, publisher,
 * date and link are kept: full articles are never republished, and every item
 * links to the original publisher.
 */

export type NewsTag = 'nba' | 'wnba' | 'ncaa' | 'europe' | 'international';

interface FeedConfig {
  id: string;
  publisher: string;
  url: string;
  kind: 'rss' | 'espn';
  tags: NewsTag[];
  enabled: () => boolean;
}

export const FEEDS: FeedConfig[] = [
  { id: 'espn-nba', publisher: 'ESPN', url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/news?limit=25', kind: 'espn', tags: ['nba'], enabled: () => env.ENABLE_ESPN },
  { id: 'espn-wnba', publisher: 'ESPN', url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/wnba/news?limit=15', kind: 'espn', tags: ['wnba'], enabled: () => env.ENABLE_ESPN },
  { id: 'espn-ncaam', publisher: 'ESPN', url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/news?limit=15', kind: 'espn', tags: ['ncaa'], enabled: () => env.ENABLE_ESPN },
  { id: 'cbs-nba', publisher: 'CBS Sports', url: 'https://www.cbssports.com/rss/headlines/nba/', kind: 'rss', tags: ['nba'], enabled: () => true },
  { id: 'yahoo-nba', publisher: 'Yahoo Sports', url: 'https://sports.yahoo.com/nba/rss.xml', kind: 'rss', tags: ['nba'], enabled: () => true },
  { id: 'eurohoops', publisher: 'Eurohoops', url: 'https://www.eurohoops.net/en/feed/', kind: 'rss', tags: ['europe'], enabled: () => true },
  { id: 'talkbasket', publisher: 'TalkBasket', url: 'https://www.talkbasket.net/feed', kind: 'rss', tags: ['international', 'europe'], enabled: () => true },
];

const SUMMARY_MAX = 240;
/** Per-feed cap so one prolific publisher can't crowd out the rest. */
const PER_FEED = 15;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—' };

export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z0-9#]+);/gi, (m, n: string) => ENTITIES[n.toLowerCase()] ?? m);
}

/** Strip HTML, decode entities, collapse whitespace, truncate on a word boundary. */
export function toExcerpt(html: string | undefined | null, max = SUMMARY_MAX): string | null {
  if (!html) return null;
  const text = decodeEntities(String(html).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20)).replace(/[,;:.\s]+$/, '')}…`;
}

const idFor = (url: string) => createHash('sha1').update(url).digest('hex').slice(0, 16);

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', textNodeName: '#text', cdataPropName: false, processEntities: true });

type XmlNode = string | number | { '#text'?: string; '@_url'?: string; '@_type'?: string; '@_href'?: string } | undefined;
const text = (n: XmlNode): string | undefined => (n === undefined ? undefined : typeof n === 'object' ? n['#text'] : String(n));
const asArray = <T,>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);

function imageFromItem(item: Record<string, unknown>): string | null {
  for (const key of ['media:thumbnail', 'media:content', 'enclosure']) {
    for (const n of asArray(item[key] as XmlNode | XmlNode[])) {
      if (n && typeof n === 'object' && n['@_url'] && (key !== 'enclosure' || !n['@_type'] || n['@_type'].startsWith('image'))) {
        const u = httpsOrNull(n['@_url']);
        if (u) return u;
      }
    }
  }
  const html = [text(item['content:encoded'] as XmlNode), text(item.description as XmlNode)].join(' ');
  return httpsOrNull(/<img[^>]+src=["']([^"']+)["']/i.exec(html)?.[1]);
}

export function parseRss(xml: string, feed: Pick<FeedConfig, 'publisher' | 'tags'>): NewsArticle[] {
  const doc = parser.parse(xml) as { rss?: { channel?: { item?: unknown } } };
  return asArray(doc.rss?.channel?.item as Array<Record<string, unknown>> | undefined)
    .map((item): NewsArticle | null => {
      const url = httpsOrNull(text(item.link as XmlNode)?.trim()) ?? httpsOrNull(text(item.guid as XmlNode)?.trim());
      const headline = toExcerpt(text(item.title as XmlNode), 200);
      if (!url || !headline) return null;
      const pub = text(item.pubDate as XmlNode);
      const date = pub ? new Date(pub) : null;
      return {
        id: idFor(url),
        headline,
        summary: toExcerpt(text(item.description as XmlNode)),
        url,
        imageUrl: imageFromItem(item),
        publisher: feed.publisher,
        publishedAt: date && !Number.isNaN(date.getTime()) ? date.toISOString() : null,
        tags: [...feed.tags],
      };
    })
    .filter((a): a is NewsArticle => a !== null);
}

interface EspnNews {
  articles?: Array<{ headline?: string; description?: string; published?: string; images?: Array<{ url?: string }>; links?: { web?: { href?: string } }; type?: string }>;
}

export function parseEspnNews(d: EspnNews, feed: Pick<FeedConfig, 'publisher' | 'tags'>): NewsArticle[] {
  return (d.articles ?? [])
    .filter((a) => a.type !== 'Media') // video-only items
    .map((a): NewsArticle | null => {
      const url = httpsOrNull(a.links?.web?.href);
      const headline = toExcerpt(a.headline, 200);
      if (!url || !headline) return null;
      return {
        id: idFor(url),
        headline,
        summary: toExcerpt(a.description),
        url,
        imageUrl: httpsOrNull(a.images?.[0]?.url),
        publisher: feed.publisher,
        publishedAt: a.published ? new Date(a.published).toISOString() : null,
        tags: [...feed.tags],
      };
    })
    .filter((a): a is NewsArticle => a !== null);
}

async function loadFeed(feed: FeedConfig) {
  return cachedSource(
    feed.kind === 'espn' ? 'espn' : 'rss',
    `news:${feed.id}`,
    async () =>
      feed.kind === 'espn'
        ? parseEspnNews(await fetchJson<EspnNews>(feed.url, { provider: 'espn', limiter: limiters.espn }), feed)
        : parseRss(await fetchText(feed.url, { provider: 'rss', limiter: limiters.rss }), feed),
    { ttlMs: 10 * MINUTE, staleMs: DAY },
  );
}

const normHeadline = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export interface NewsResult {
  articles: NewsArticle[];
  sources: SourceMeta[];
  failedPublishers: string[];
}

export async function getNews(opts: { tag?: NewsTag; limit?: number } = {}): Promise<NewsResult> {
  const feeds = FEEDS.filter((f) => f.enabled() && (!opts.tag || f.tags.includes(opts.tag)));
  const results = await Promise.allSettled(feeds.map(loadFeed));
  const seenUrl = new Set<string>();
  const seenHeadline = new Set<string>();
  const articles: NewsArticle[] = [];
  const sources: SourceMeta[] = [];
  const failed: string[] = [];

  results.forEach((r, i) => {
    if (r.status === 'rejected') {
      failed.push(feeds[i].publisher);
      return;
    }
    sources.push(r.value.source);
    for (const a of r.value.data.slice(0, PER_FEED)) {
      const h = normHeadline(a.headline);
      if (seenUrl.has(a.url) || seenHeadline.has(h)) continue;
      seenUrl.add(a.url);
      seenHeadline.add(h);
      articles.push(a);
    }
  });

  articles.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
  return { articles: articles.slice(0, opts.limit ?? 40), sources, failedPublishers: [...new Set(failed)] };
}
