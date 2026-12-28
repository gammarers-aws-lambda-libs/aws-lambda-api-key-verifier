import type { APIKeyEntry } from './api-key-source';
import { APIKeyVerifierSourceError } from './errors';

/**
 * Rejects registered entries that share the same key.
 * The failure message includes the colliding registration names and omits the key.
 * @param entries Registered API keys.
 * @param subject Prefix included in the failure message.
 * @throws {@link APIKeyVerifierSourceError} When two entries share the same key.
 */
export const ensureUniqueAPIKeys = (entries: readonly APIKeyEntry[], subject: string): void => {
  const namesByKey = new Map<string, string>();
  for (const entry of entries) {
    const key = entry.key;
    const previousName = namesByKey.get(key);
    if (previousName !== undefined) {
      throw new APIKeyVerifierSourceError(
        `${subject} has a duplicate API key for names ${previousName} and ${entry.name}`,
      );
    }
    namesByKey.set(key, entry.name);
  }
};
