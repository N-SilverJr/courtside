import { beforeEach, describe, expect, it } from 'vitest';
import { setFavouritesRemote, useFavourites } from '../src/stores/favouritesStore';

describe('favourites store', () => {
  beforeEach(() => useFavourites.setState({ items: [] }));

  it('toggles follow on and off', () => {
    const item = { kind: 'league' as const, id: 'nba', name: 'NBA', imageUrl: null };
    expect(useFavourites.getState().toggle(item)).toBe(true);
    expect(useFavourites.getState().isFavourite('league', 'nba')).toBe(true);
    expect(useFavourites.getState().toggle(item)).toBe(false);
    expect(useFavourites.getState().items).toHaveLength(0);
  });

  it('keeps kinds separate', () => {
    const s = useFavourites.getState();
    s.toggle({ kind: 'team', id: 'espn:nba:1', name: 'A', imageUrl: null });
    s.toggle({ kind: 'player', id: 'espn:nba:1', name: 'B', imageUrl: null });
    expect(useFavourites.getState().items).toHaveLength(2);
    useFavourites.getState().remove('team', 'espn:nba:1');
    expect(useFavourites.getState().isFavourite('player', 'espn:nba:1')).toBe(true);
  });

  it('signed in: a failed save is rolled back and reported', async () => {
    setFavouritesRemote(async () => {
      throw new Error('Your data could not be saved right now.');
    });
    useFavourites.getState().toggle({ kind: 'team', id: 'espn:nba:26', name: 'Jazz', imageUrl: null });
    expect(useFavourites.getState().items).toHaveLength(1); // optimistic
    await new Promise((r) => setTimeout(r, 0));
    expect(useFavourites.getState().items).toHaveLength(0);
    expect(useFavourites.getState().syncError).toMatch(/could not be saved/);
    setFavouritesRemote(null);
  });

  it('signed in: successful saves keep the change', async () => {
    const calls: unknown[] = [];
    setFavouritesRemote(async (op) => void calls.push(op));
    useFavourites.getState().toggle({ kind: 'league', id: 'nba', name: 'NBA', imageUrl: null });
    await new Promise((r) => setTimeout(r, 0));
    expect(useFavourites.getState().items).toHaveLength(1);
    expect(calls).toEqual([{ type: 'add', item: expect.objectContaining({ kind: 'league', id: 'nba' }) }]);
    setFavouritesRemote(null);
  });
});
