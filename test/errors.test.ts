import {
  type ApiKeyEntry,
  type ApiKeySource,
  ApiKeyVerifierError,
  ApiKeyVerifierInvalidError,
  ApiKeyVerifierMissingError,
  ApiKeyVerifierSourceError,
} from '../src';

const errors = [
  { ctor: ApiKeyVerifierInvalidError, name: 'ApiKeyVerifierInvalidError' },
  { ctor: ApiKeyVerifierMissingError, name: 'ApiKeyVerifierMissingError' },
  { ctor: ApiKeyVerifierSourceError, name: 'ApiKeyVerifierSourceError' },
] as const;

describe('API key verifier errors', () => {
  test.each(errors)('$name keeps its name and prototype', ({ ctor, name }) => {
    const error = new ctor('rejected');

    expect(error.message).toBe('rejected');
    expect(error.name).toBe(name);
    expect(Object.getPrototypeOf(error)).toBe(ctor.prototype);
    expect(Object.getPrototypeOf(ctor.prototype)).toBe(ApiKeyVerifierError.prototype);
    expect(error).toBeInstanceOf(ctor);
    expect(error).toBeInstanceOf(ApiKeyVerifierError);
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
