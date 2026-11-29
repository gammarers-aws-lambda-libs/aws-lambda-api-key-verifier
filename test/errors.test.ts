import {
  type ApiKeyEntry,
  type ApiKeySource,
  APIKeyVerifierError,
  APIKeyVerifierInvalidError,
  APIKeyVerifierMissingError,
  APIKeyVerifierSourceError,
} from '../src';

const errors = [
  { ctor: APIKeyVerifierInvalidError, name: 'APIKeyVerifierInvalidError' },
  { ctor: APIKeyVerifierMissingError, name: 'APIKeyVerifierMissingError' },
  { ctor: APIKeyVerifierSourceError, name: 'APIKeyVerifierSourceError' },
] as const;

describe('API key verifier errors', () => {
  test.each(errors)('$name keeps its name and prototype', ({ ctor, name }) => {
    const error = new ctor('rejected');

    expect(error.message).toBe('rejected');
    expect(error.name).toBe(name);
    expect(Object.getPrototypeOf(error)).toBe(ctor.prototype);
    expect(Object.getPrototypeOf(ctor.prototype)).toBe(APIKeyVerifierError.prototype);
    expect(error).toBeInstanceOf(ctor);
    expect(error).toBeInstanceOf(APIKeyVerifierError);
    expect(error).toBeInstanceOf(Error);
  });
});

describe('API key source', () => {
  test('returns the registered name and key', async () => {
    const entry: ApiKeyEntry = { name: 'primary', key: 'secret-value' };
    const source: ApiKeySource = {
      load: async () => [entry],
    };

    await expect(source.load()).resolves.toEqual([entry]);
  });
});
