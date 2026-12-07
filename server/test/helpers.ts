import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { SourceMeta } from '@courtside/shared';
import { COMPETITIONS } from '../src/config/competitions';

export const fixture = <T = any>(name: string): T => JSON.parse(readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)), 'utf8'));
export const fixtureText = (name: string) => readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)), 'utf8');
export const comp = (id: string) => COMPETITIONS.find((c) => c.id === id)!;
export const src = (provider: SourceMeta['provider'] = 'espn'): SourceMeta => ({ provider, fetchedAt: '2026-12-07T12:00:00.000Z', stale: false });
