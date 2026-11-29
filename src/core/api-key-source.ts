/**
 * One registered API key.
 * Callers can add their own fields with an intersection type.
 */
export interface APIKeyEntry {
  /**
   * Registration name returned after a match.
   */
  readonly name: string;
  /**
   * Secret value compared with the presented key.
   */
  readonly key: string;
}

/**
 * Loads registered API keys.
 */
export interface APIKeySource {
  /**
   * Returns the registered API keys.
   * @returns Registered API keys.
   */
  load(): Promise<readonly APIKeyEntry[]>;
}
