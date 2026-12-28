import { secretFetcher } from 'aws-lambda-secret-fetcher';
import type { APIKeyEntry, APIKeySource } from './core/api-key-source';
import { readAPIKeyEntries } from './core/read-api-key-entries';

/**
 * Settings for {@link SecretsManagerAPIKeySource}.
 */
export interface SecretsManagerAPIKeySourceOptions {
  /**
   * Name or ARN of the secret that stores the API key entries.
   */
  readonly secretName: string;
}

/**
 * Loads API key entries from Secrets Manager through the Parameters and Secrets Lambda Extension.
 * The extension may return the secret as a JSON string or as an already parsed array.
 * This source does not cache the result.
 */
export class SecretsManagerAPIKeySource implements APIKeySource {
  private readonly secretName: string;

  /**
   * @param options Secret that stores the API key entries.
   */
  public constructor(options: SecretsManagerAPIKeySourceOptions) {
    this.secretName = options.secretName;
  }

  /**
   * Fetches and validates the registered API keys.
   * @returns Registered API keys.
   * @throws {@link ./core/errors.APIKeyVerifierSourceError} When the secret is not a non-empty array of named keys, or a name or key is duplicated.
   */
  public async load(): Promise<readonly APIKeyEntry[]> {
    // Fetch on every load. The extension caches; this source must not hide a rotated key.
    // format json keeps a JSON secret as text or as an already parsed array.
    const value: unknown = await secretFetcher.getSecretValue<unknown>(this.secretName, { format: 'json' });
    return readAPIKeyEntries(value, this.secretName);
  }
}
