import type { ApiSuccess, Attribution, SourceMeta } from '@courtside/shared';
import { ATTRIBUTIONS } from '../services/sports/providers';

/** Build the standard success envelope, attaching required attributions. */
export function ok<T>(data: T, sources: SourceMeta[] = [], partial = false, warnings: string[] = []): ApiSuccess<T> {
  const seen = new Set<string>();
  const attributions: Attribution[] = [];
  for (const s of sources) {
    const a = ATTRIBUTIONS[s.provider];
    if (a && !seen.has(a.provider)) {
      seen.add(a.provider);
      attributions.push(a);
    }
  }
  return {
    data,
    meta: { generatedAt: new Date().toISOString(), sources, partial, attributions, ...(warnings.length ? { warnings } : {}) },
  };
}
