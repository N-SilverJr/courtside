import { describe, expect, it } from 'vitest';
import { decodeEntities, parseEspnNews, parseRss, toExcerpt } from '../src/services/newsService';
import { fixtureText } from './helpers';

describe('RSS parsing (recorded feeds)', () => {
  for (const [file, publisher] of [['rss-cbssports.xml', 'CBS Sports'], ['rss-talkbasket.xml', 'TalkBasket'], ['rss-eurohoops.xml', 'Eurohoops']] as const) {
    it(`${publisher}: headlines, https links, short plain-text excerpts`, () => {
      const items = parseRss(fixtureText(file), { publisher, tags: ['nba'] });
      expect(items.length).toBeGreaterThan(0);
      for (const a of items) {
        expect(a.url).toMatch(/^https:\/\//);
        expect(a.headline.length).toBeGreaterThan(5);
        expect(a.headline).not.toMatch(/<|&amp;/);
        if (a.summary) {
          expect(a.summary.length).toBeLessThanOrEqual(241);
          expect(a.summary).not.toMatch(/<[a-z]/i);
        }
        expect(a.publishedAt === null || !Number.isNaN(Date.parse(a.publishedAt))).toBe(true);
        expect(a.publisher).toBe(publisher);
      }
    });
  }

  it('extracts images from enclosure / media:thumbnail', () => {
    const withImages = [...parseRss(fixtureText('rss-cbssports.xml'), { publisher: 'CBS', tags: [] }), ...parseRss(fixtureText('rss-talkbasket.xml'), { publisher: 'TB', tags: [] })];
    expect(withImages.some((a) => a.imageUrl?.startsWith('https://'))).toBe(true);
  });
});

describe('ESPN news JSON', () => {
  it('skips video-only items and keeps links', () => {
    const r = parseEspnNews(
      { articles: [
        { headline: 'Story', description: 'Desc', published: '2026-12-07T10:00:00Z', images: [{ url: 'https://img/x.jpg' }], links: { web: { href: 'https://espn.com/a' } } },
        { headline: 'Clip', type: 'Media', links: { web: { href: 'https://espn.com/v' } } },
      ] },
      { publisher: 'ESPN', tags: ['nba'] },
    );
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ headline: 'Story', imageUrl: 'https://img/x.jpg', url: 'https://espn.com/a' });
  });
});

describe('text helpers', () => {
  it('decodes entities and strips tags', () => {
    expect(decodeEntities('Tom &amp; Jerry &#8217;s &hellip;')).toBe('Tom & Jerry ’s …');
    expect(toExcerpt('<p>Hello <b>world</b></p>')).toBe('Hello world');
  });
  it('truncates on a word boundary with an ellipsis', () => {
    const e = toExcerpt('word '.repeat(100), 50)!;
    expect(e.endsWith('…')).toBe(true);
    expect(e.length).toBeLessThanOrEqual(51);
  });
});
