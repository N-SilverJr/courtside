import AxeBuilder from '@axe-core/playwright';
import { expect, GAME_ID, PLAYER_ID, TEAM_ID, test } from './mock';

const PAGES = ['/', '/scores', '/leagues', '/leagues/nba', `/games/${encodeURIComponent(GAME_ID)}`, `/teams/${encodeURIComponent(TEAM_ID)}`, `/players/${encodeURIComponent(PLAYER_ID)}`, '/news', '/search?q=knicks', '/settings', '/login'];

for (const path of PAGES) {
  test(`a11y: ${path} has no serious or critical WCAG 2.1 AA violations`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
  });
}
