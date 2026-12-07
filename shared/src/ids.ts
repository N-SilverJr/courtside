import { PROVIDER_IDS, type EntityId, type ProviderId } from './models';

export interface ParsedId {
  provider: ProviderId;
  scope: string;
  externalId: string;
}

/** Build a global ID. Scope and external ID must not contain ':'. */
export function encodeId(provider: ProviderId, scope: string, externalId: string | number): EntityId {
  const ext = String(externalId);
  if (scope.includes(':') || ext.includes(':')) {
    throw new Error(`Invalid id segment: ${scope}/${ext}`);
  }
  return `${provider}:${scope}:${ext}`;
}

/** Parse a global ID. Returns null for malformed IDs or unknown providers. */
export function decodeId(id: string): ParsedId | null {
  const parts = id.split(':');
  if (parts.length !== 3) return null;
  const [provider, scope, externalId] = parts;
  if (!scope || !externalId) return null;
  if (!(PROVIDER_IDS as readonly string[]).includes(provider)) return null;
  return { provider: provider as ProviderId, scope, externalId };
}
