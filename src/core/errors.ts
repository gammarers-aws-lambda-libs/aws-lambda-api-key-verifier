/**
 * Base class for errors thrown by this package.
 */
export abstract class APIKeyVerifierError extends Error {
  override readonly name: string = 'APIKeyVerifierError';

  /**
   * @param message Failure description without a key, its digest, or the presented value.
   */
  protected constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, APIKeyVerifierError.prototype);
  }
}

/**
 * Thrown when the presented API key is missing or empty.
 */
export class APIKeyVerifierMissingError extends APIKeyVerifierError {
  override readonly name: string = 'APIKeyVerifierMissingError';

  /**
   * @param message Failure description without a key, its digest, or the presented value.
   */
  public constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, APIKeyVerifierMissingError.prototype);
  }
}

/**
 * Thrown when the presented API key matches no registered key.
 */
export class APIKeyVerifierInvalidError extends APIKeyVerifierError {
  override readonly name: string = 'APIKeyVerifierInvalidError';

  /**
   * @param message Failure description without a key, its digest, or the presented value.
   */
  public constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, APIKeyVerifierInvalidError.prototype);
  }
}

/**
 * Thrown when registered API keys cannot be loaded.
 */
export class APIKeyVerifierSourceError extends APIKeyVerifierError {
  override readonly name: string = 'APIKeyVerifierSourceError';

  /**
   * @param message Failure description without a key, its digest, or the presented value.
   */
  public constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, APIKeyVerifierSourceError.prototype);
  }
}
