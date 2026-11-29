/**
 * Base class for errors thrown by this package.
 */
export abstract class ApiKeyVerifierError extends Error {
  override readonly name: string = 'ApiKeyVerifierError';

  /**
   * @param message Failure description without a key, its digest, or the presented value.
   */
  protected constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, ApiKeyVerifierError.prototype);
  }
}

/**
 * Thrown when the presented API key is missing or empty.
 */
export class ApiKeyVerifierMissingError extends ApiKeyVerifierError {
  override readonly name: string = 'ApiKeyVerifierMissingError';

  /**
   * @param message Failure description without a key, its digest, or the presented value.
   */
  public constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, ApiKeyVerifierMissingError.prototype);
  }
}

/**
 * Thrown when the presented API key matches no registered key.
 */
export class ApiKeyVerifierInvalidError extends ApiKeyVerifierError {
  override readonly name: string = 'ApiKeyVerifierInvalidError';

  /**
   * @param message Failure description without a key, its digest, or the presented value.
   */
  public constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, ApiKeyVerifierInvalidError.prototype);
  }
}

/**
 * Thrown when registered API keys cannot be loaded.
 */
export class ApiKeyVerifierSourceError extends ApiKeyVerifierError {
  override readonly name: string = 'ApiKeyVerifierSourceError';

  /**
   * @param message Failure description without a key, its digest, or the presented value.
   */
  public constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, ApiKeyVerifierSourceError.prototype);
  }
}
