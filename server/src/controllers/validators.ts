import { z } from 'zod';
import { isValidDateKey, isValidTimezone } from '../utils/time';

export const DateKey = z.string().refine(isValidDateKey, 'Expected a date as YYYY-MM-DD');
export const Timezone = z.string().max(64).refine(isValidTimezone, 'Unknown IANA timezone');
export const LeagueId = z.string().regex(/^[a-z0-9-]{2,40}$/, 'Invalid competition id');
export const LeagueList = z
  .string()
  .max(400)
  .transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean))
  .pipe(z.array(LeagueId).max(20));
/** Global entity id: provider:scope:externalId */
export const EntityIdParam = z.string().regex(/^[a-z]+:[A-Za-z0-9-]{1,40}:[A-Za-z0-9~._-]{1,120}$/, 'Invalid id');
