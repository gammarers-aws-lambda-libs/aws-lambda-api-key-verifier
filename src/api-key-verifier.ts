import type { APIKeySource } from './core/api-key-source';
import { findAPIKeyName } from './core/compare-api-key';
import { ensureUniqueAPIKeys } from './core/ensure-unique-api-keys';
import { APIKeyVerifierInvalidError, APIKeyVerifierMissingError } from './core/errors';

// Default request header. Matching ignores case.
const DEFAULT_HEADER_NAME = 'x-api-key';

/**
 * Settings for {@link APIKeyVerifier}.
 */
export interface APIKeyVerifierOptions {
  /**
   * Header that carries the presented API key.
   * The name is matched without case sensitivity.
   * @default x-api-key
   */
  readonly headerName?: string;
  /**
   * Source of registered API keys.
   * The verifier calls {@link APIKeySource.load} on every verification and does not cache the result.
   */
  readonly source: APIKeySource;
}

/**
 * Reads the first header whose name matches `headerName` without case sensitivity.
 * @returns The header value, or undefined when the headers are absent or null, or the name is absent.
 */
const headerValue = (
  headers: Record<string, string | undefined> | null | undefined,
  headerName: string,
): string | undefined => {
  // REST API event.headers is null when the request has no headers.
  if (headers === undefined || headers === null) {
    return undefined;
  }
  const expected = headerName.toLowerCase();
  for (const [name, value] of Object.entries(headers)) {
    if (name.toLowerCase() === expected) {
      return value;
    }
  }
  return undefined;
};

/**
 * Compares a presented API key with the keys from {@link APIKeyVerifierOptions.source}.
 */
export class APIKeyVerifier {
  private readonly headerName: string;
  private readonly source: APIKeySource;

  /**
   * @param options Header name and key source.
   */
  public constructor(options: APIKeyVerifierOptions) {
    this.headerName = options.headerName ?? DEFAULT_HEADER_NAME;
    this.source = options.source;
  }

  /**
   * Returns the registration name of the key carried in `headers`.
   * @param headers Request headers. Names are matched without case sensitivity.
   * `null` and `undefined` mean the header is missing.
   * Pass the string `headers` map. This method does not read `multiValueHeaders` and does not split a comma-joined value.
   * @returns Registration name of the matching key.
   * @throws {@link APIKeyVerifierMissingError} When headers are missing or null, or the header is missing or empty.
   * @throws {@link APIKeyVerifierInvalidError} When the header value matches no registered key.
   * @throws {@link ./core/errors.APIKeyVerifierSourceError} When `source.load()` fails, or loaded entries share the same key.
   */
  public async verify(headers: Record<string, string | undefined> | null | undefined): Promise<string> {
    const presented = headerValue(headers, this.headerName);
    if (presented === undefined || presented === '') {
      throw new APIKeyVerifierMissingError(`API key header ${this.headerName} is missing or empty`);
    }
    return this.verifyKey(presented);
  }

  /**
   * Returns the registration name of `presented`.
   * @param presented API key supplied by the caller.
   * @returns Registration name of the matching key.
   * @throws {@link APIKeyVerifierMissingError} When `presented` is empty.
   * @throws {@link APIKeyVerifierInvalidError} When `presented` matches no registered key.
   * @throws {@link ./core/errors.APIKeyVerifierSourceError} When `source.load()` fails, or loaded entries share the same key.
   */
  public async verifyKey(presented: string): Promise<string> {
    if (presented === '') {
      throw new APIKeyVerifierMissingError('API key is missing or empty');
    }
    // Load on every call so a rotated key is visible on the next verification.
    const entries = await this.source.load();
    // A custom source can return the same key under two names. The first name would otherwise win.
    ensureUniqueAPIKeys(entries, 'API key source');
    const name = findAPIKeyName(presented, entries);
    if (name === undefined) {
      throw new APIKeyVerifierInvalidError('API key does not match a registered key');
    }
    return name;
  }
}
