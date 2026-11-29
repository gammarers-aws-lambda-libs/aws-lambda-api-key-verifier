import { secretFetcher } from 'aws-lambda-secret-fetcher';
import type { ApiKeyEntry, ApiKeySource } from './core/api-key-source';
import { readApiKeyEntries } from './core/read-api-key-entries';

/**
 * Settings for {@link SecretsManagerApiKeySource}.
 */
export interface SecretsManagerApiKeySourceOptions {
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
export class SecretsManagerApiKeySource implements ApiKeySource {
  private readonly secretName: string;

  /**
   * @param options Secret that stores the API key entries.
   */
  public constructor(options: SecretsManagerApiKeySourceOptions) {
    this.secretName = options.secretName;
  }

  /**
   * Fetches and validates the registered API keys.
   * @returns Registered API keys.
   * @throws {@link APIKeyVerifierSourceError} When the secret is not a non-empty array of named keys.
   */
  public async load(): Promise<readonly ApiKeyEntry[]> {
    // Fetch on every load. The extension caches; this source must not hide a rotated key.
    const value: unknown = await secretFetcher.getSecretValue<unknown>(this.secretName);
    return readApiKeyEntries(value, this.secretName);
  }
}
