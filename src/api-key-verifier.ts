import type { ApiKeySource } from './core/api-key-source';
import { findApiKeyName } from './core/compare-api-key';
import { ApiKeyVerifierInvalidError, ApiKeyVerifierMissingError } from './core/errors';

// Default request header. Matching ignores case.
const DEFAULT_HEADER_NAME = 'x-api-key';

/**
 * Settings for {@link ApiKeyVerifier}.
 */
export interface ApiKeyVerifierOptions {
  /**
   * Header that carries the presented API key.
   * The name is matched without case sensitivity.
   * @default x-api-key
   */
  readonly headerName?: string;
  /**
   * Source of registered API keys.
   * The verifier calls {@link ApiKeySource.load} on every verification and does not cache the result.
   */
  readonly source: ApiKeySource;
}

/**
 * Reads the first header whose name matches `headerName` without case sensitivity.
 * @returns The header value, or undefined when the headers or the name are absent.
 */
const headerValue = (headers: Record<string, string | undefined> | undefined, headerName: string): string | undefined => {
  if (headers === undefined) {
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
 * Compares a presented API key with the keys from {@link ApiKeyVerifierOptions.source}.
 */
export class ApiKeyVerifier {
  private readonly headerName: string;
  private readonly source: ApiKeySource;

  /**
   * @param options Header name and key source.
   */
  public constructor(options: ApiKeyVerifierOptions) {
    this.headerName = options.headerName ?? DEFAULT_HEADER_NAME;
    this.source = options.source;
  }

  /**
   * Returns the registration name of the key carried in `headers`.
   * @param headers Request headers. Names are matched without case sensitivity.
   * @returns Registration name of the matching key.
   * @throws {@link ApiKeyVerifierMissingError} When the header is missing or empty.
   * @throws {@link ApiKeyVerifierInvalidError} When the header value matches no registered key.
   */
  public async verify(headers: Record<string, string | undefined> | undefined): Promise<string> {
    const presented = headerValue(headers, this.headerName);
    if (presented === undefined || presented === '') {
      throw new ApiKeyVerifierMissingError(`API key header ${this.headerName} is missing or empty`);
    }
    return this.verifyKey(presented);
  }

  /**
   * Returns the registration name of `presented`.
   * @param presented API key supplied by the caller.
   * @returns Registration name of the matching key.
   * @throws {@link ApiKeyVerifierMissingError} When `presented` is empty.
   * @throws {@link ApiKeyVerifierInvalidError} When `presented` matches no registered key.
   */
  public async verifyKey(presented: string): Promise<string> {
    if (presented === '') {
      throw new ApiKeyVerifierMissingError('API key is missing or empty');
    }
    // Load on every call so a rotated key is visible on the next verification.
    const entries = await this.source.load();
    const name = findApiKeyName(presented, entries);
    if (name === undefined) {
      throw new ApiKeyVerifierInvalidError('API key does not match a registered key');
    }
    return name;
  }
}
