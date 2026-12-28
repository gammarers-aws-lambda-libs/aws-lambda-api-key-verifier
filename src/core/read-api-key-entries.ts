import type { APIKeyEntry } from './api-key-source';
import { ensureUniqueAPIKeys } from './ensure-unique-api-keys';
import { APIKeyVerifierSourceError } from './errors';

const sourceError = (secretName: string, detail: string): APIKeyVerifierSourceError =>
  new APIKeyVerifierSourceError(`Secret ${secretName} ${detail}`);

const parseJson = (value: string, secretName: string): unknown => {
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed;
  } catch {
    throw sourceError(secretName, 'is not a JSON array of API key entries');
  }
};

const isEntryRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value !== '';

const readEntry = (value: unknown, secretName: string): APIKeyEntry => {
  if (!isEntryRecord(value)) {
    throw sourceError(secretName, 'API key entry must be an object with name and key');
  }
  if (!isNonEmptyString(value.name)) {
    throw sourceError(secretName, 'API key entry name must be a non-empty string');
  }
  if (!isNonEmptyString(value.key)) {
    throw sourceError(secretName, 'API key entry key must be a non-empty string');
  }
  return { name: value.name, key: value.key };
};

/**
 * Accepts a JSON string or an already parsed array of API key entries.
 * @param value Secret value from the Parameters and Secrets Lambda Extension.
 * @param secretName Secret identifier included in failure messages.
 * @returns The name and key of each entry.
 * @throws {@link APIKeyVerifierSourceError} When the value is not a non-empty array of named keys, or a name or key is duplicated.
 */
export const readAPIKeyEntries = (value: unknown, secretName: string): readonly APIKeyEntry[] => {
  // A string is JSON text. An array was already parsed by the extension.
  const parsed = typeof value === 'string' ? parseJson(value, secretName) : value;
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw sourceError(secretName, 'must be a non-empty array of API key entries');
  }

  const seen = new Set<string>();
  const entries: APIKeyEntry[] = [];
  for (const candidate of parsed) {
    const entry = readEntry(candidate, secretName);
    if (seen.has(entry.name)) {
      throw sourceError(secretName, `has a duplicate API key entry name ${entry.name}`);
    }
    seen.add(entry.name);
    entries.push(entry);
  }
  // Names are unique above. A shared key would make the first registration name win.
  ensureUniqueAPIKeys(entries, `Secret ${secretName}`);
  return entries;
};
