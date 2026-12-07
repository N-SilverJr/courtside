import type { Game, GameStatus, NotificationPreferences, NotificationType } from '@courtside/shared';
import { displayState } from './gameStatus';
import { formatTime } from './format';

export interface AlertCandidate {
  key: string;
  type: NotificationType;
  title: string;
  body: string;
  gameId: string;
}

type Phase = 'scheduled' | 'live' | 'halftime' | 'final' | 'other';

function phaseOf(status: GameStatus): Phase {
  if (status === 'scheduled') return 'scheduled';
  if (status === 'halftime') return 'halftime';
  if (status === 'live' || status === 'overtime' || status === 'quarter_break') return 'live';
  if (status === 'finished') return 'final';
  return 'other';
}

const SOON_MS = 15 * 60_000;

/**
 * Decide which alerts to raise for games involving followed teams.
 * Transitions (started / halftime / final) are only reported when the
 * previous phase was actually observed, and never from stale data.
 */
export function detectAlerts(
  games: Game[],
  previous: Map<string, Phase>,
  ctx: { followedTeamIds: Set<string>; prefs: NotificationPreferences; tz: string; now: number },
): { alerts: AlertCandidate[]; next: Map<string, Phase> } {
  const next = new Map(previous);
  const alerts: AlertCandidate[] = [];
  for (const g of games) {
    const followed = [g.home, g.away].filter((t) => ctx.followedTeamIds.has(t.id));
    if (followed.length === 0) continue;
    const state = displayState(g, ctx.now);
    if (state === 'live-stale') continue; // never alert from stale data
    const phase = phaseOf(g.status);
    const before = previous.get(g.id);
    next.set(g.id, phase);
    const matchup = `${g.away.shortName ?? g.away.name} at ${g.home.shortName ?? g.home.name}`;
    const score = g.home.score !== null && g.away.score !== null ? `${g.home.shortName ?? g.home.name} ${g.home.score}–${g.away.score} ${g.away.shortName ?? g.away.name}` : null;

    if (phase === 'scheduled' && ctx.prefs.game_starting_soon) {
      const until = Date.parse(g.startTime) - ctx.now;
      if (g.startTimeConfirmed && until > 0 && until <= SOON_MS) {
        alerts.push({ key: `${g.id}:soon`, type: 'game_starting_soon', title: 'Starting soon', body: `${matchup} tips off at ${formatTime(g.startTime, ctx.tz)}`, gameId: g.id });
      }
    }
    if (before === undefined) continue; // first sighting: no transition known

    if (before === 'scheduled' && (phase === 'live' || phase === 'halftime') && ctx.prefs.game_started) {
      alerts.push({ key: `${g.id}:started`, type: 'game_started', title: 'Tip-off', body: `${matchup} has started`, gameId: g.id });
    }
    if (before !== 'halftime' && phase === 'halftime' && ctx.prefs.halftime && score) {
      alerts.push({ key: `${g.id}:half`, type: 'halftime', title: 'Halftime', body: score, gameId: g.id });
    }
    if (before !== 'final' && before !== 'other' && phase === 'final' && score) {
      if (ctx.prefs.favorite_team_result) {
        const t = followed[0];
        const won = t.winner === true;
        const own = t.id === g.home.id ? g.home.score : g.away.score;
        const opp = t.id === g.home.id ? g.away : g.home;
        alerts.push({
          key: `${g.id}:final`,
          type: 'favorite_team_result',
          title: `${t.shortName ?? t.name} ${t.winner === null ? 'final' : won ? 'win' : 'lose'}`,
          body: `${t.shortName ?? t.name} ${own}–${opp.score} ${opp.shortName ?? opp.name}`,
          gameId: g.id,
        });
      } else if (ctx.prefs.final_score) {
        alerts.push({ key: `${g.id}:final`, type: 'final_score', title: 'Final', body: score, gameId: g.id });
      }
    }
  }
  return { alerts, next };
}

export type { Phase };
