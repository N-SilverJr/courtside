import { describe, expect, it } from 'vitest';
import { decodeId, encodeId } from '@courtside/shared';

describe('global ids', () => {
  it('round-trips', () => {
    const id = encodeId('espn', 'nba', 401810123);
    expect(id).toBe('espn:nba:401810123');
    expect(decodeId(id)).toEqual({ provider: 'espn', scope: 'nba', externalId: '401810123' });
  });
  it('rejects malformed or unknown-provider ids', () => {
    expect(decodeId('espn:nba')).toBeNull();
    expect(decodeId('fake:nba:1')).toBeNull();
    expect(decodeId('espn::1')).toBeNull();
    expect(() => encodeId('espn', 'a:b', 1)).toThrow();
  });
});
