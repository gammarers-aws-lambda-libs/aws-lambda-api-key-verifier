import * as crypto from 'crypto';
import type { ApiKeyEntry } from './api-key-source';

const digest = (value: string): Buffer => crypto.createHash('sha256').update(value, 'utf8').digest();

// Hash both strings first so different lengths still reach a fixed-size compare.
const sameApiKey = (presented: string, registered: string): boolean =>
  crypto.timingSafeEqual(digest(presented), digest(registered));

/**
 * Returns the first registration name whose key matches `presented`.
 * Every entry is compared, including entries after the first match, so the matching index does not change the amount of work.
 * @param presented API key supplied by the caller.
 * @param entries Registered API keys, in registration order.
 * @returns The first matching registration name, or undefined when none match.
 */
export const findApiKeyName = (presented: string, entries: readonly ApiKeyEntry[]): string | undefined => {
  let matched: string | undefined;
  for (const entry of entries) {
    if (sameApiKey(presented, entry.key) && matched === undefined) {
      matched = entry.name;
    }
  }
  return matched;
};
