import * as crypto from 'crypto';
import {
  type APIKeyEntry,
  type APIKeySource,
  APIKeyVerifier,
  APIKeyVerifierInvalidError,
  APIKeyVerifierMissingError,
  APIKeyVerifierSourceError,
} from '../src';

const registeredKey = 'registered-key-value-abc';
const otherKey = 'other-registered-key-value';
const presentedKey = 'presented-key-value-xyz';
const primary: APIKeyEntry = { name: 'primary', key: registeredKey };

const sourceOf = (entries: readonly APIKeyEntry[]): APIKeySource => ({
  load: async () => entries,
});

const digestsOf = (value: string): readonly string[] => [
  crypto.createHash('sha256').update(value, 'utf8').digest('hex'),
  crypto.createHash('sha256').update(value, 'utf8').digest('base64'),
];

const expectNoKeyMaterial = (message: string, secrets: readonly string[]): void => {
  for (const secret of secrets) {
    expect(message).not.toContain(secret);
    for (const encoded of digestsOf(secret)) {
      expect(message).not.toContain(encoded);
    }
  }
};

const rejectedMessage = async (promise: Promise<string>): Promise<{ error: unknown; message: string }> => {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(Error);
    if (error instanceof Error) {
      return { error, message: error.message };
    }
  }
  throw new Error('expected a rejection');
};

const missingHeaders: ReadonlyArray<{ title: string; headers: Record<string, string | undefined> | null | undefined }> = [
  { title: 'omitted headers', headers: undefined },
  { title: 'null headers', headers: null },
  { title: 'no API key header', headers: { authorization: 'AWS4-HMAC-SHA256' } },
  { title: 'an undefined header value', headers: { 'x-api-key': undefined } },
  { title: 'an empty header value', headers: { 'x-api-key': '' } },
];

describe('API key verifier', () => {
  test.each(missingHeaders)('rejects $title', async ({ headers }) => {
    const verifier = new APIKeyVerifier({ source: sourceOf([primary]) });
    const { error, message } = await rejectedMessage(verifier.verify(headers));

    expect(error).toBeInstanceOf(APIKeyVerifierMissingError);
    expect(message).toBe('API key header x-api-key is missing or empty');
    expectNoKeyMaterial(message, [registeredKey]);
  });

  test('rejects an empty key without a header', async () => {
    const verifier = new APIKeyVerifier({ source: sourceOf([primary]) });
    const { error, message } = await rejectedMessage(verifier.verifyKey(''));

    expect(error).toBeInstanceOf(APIKeyVerifierMissingError);
    expect(message).toBe('API key is missing or empty');
    expectNoKeyMaterial(message, [registeredKey]);
  });

  test.each([
    { title: 'a different length', presented: 'short' },
    { title: 'a different value', presented: presentedKey },
  ])('rejects $title', async ({ presented }) => {
    const verifier = new APIKeyVerifier({
      source: sourceOf([primary, { name: 'secondary', key: otherKey }]),
    });
    const { error, message } = await rejectedMessage(verifier.verify({ 'x-api-key': presented }));

    expect(error).toBeInstanceOf(APIKeyVerifierInvalidError);
    expect(message).toBe('API key does not match a registered key');
    expectNoKeyMaterial(message, [presented, registeredKey, otherKey]);
  });

  test.each(['x-api-key', 'X-API-KEY', 'X-Api-Key'])('accepts header %s', async (header) => {
    const verifier = new APIKeyVerifier({ source: sourceOf([primary]) });

    await expect(verifier.verify({
      authorization: 'AWS4-HMAC-SHA256',
      [header]: registeredKey,
    })).resolves.toBe('primary');
  });

  test('reads the configured header name without case sensitivity', async () => {
    const verifier = new APIKeyVerifier({
      headerName: 'X-Custom-Key',
      source: sourceOf([primary]),
    });
    const { error, message } = await rejectedMessage(verifier.verify({ 'x-api-key': registeredKey }));

    expect(error).toBeInstanceOf(APIKeyVerifierMissingError);
    expect(message).toBe('API key header X-Custom-Key is missing or empty');
    expectNoKeyMaterial(message, [registeredKey]);
    await expect(verifier.verify({ 'x-custom-key': registeredKey })).resolves.toBe('primary');
  });

  test('compares a comma-joined header value as one key', async () => {
    const joined = `${registeredKey},${otherKey}`;
    const verifier = new APIKeyVerifier({
      source: sourceOf([primary, { name: 'secondary', key: otherKey }]),
    });
    const { error, message } = await rejectedMessage(verifier.verify({ 'x-api-key': joined }));

    expect(error).toBeInstanceOf(APIKeyVerifierInvalidError);
    expect(message).toBe('API key does not match a registered key');
    expectNoKeyMaterial(message, [joined, registeredKey, otherKey]);
  });

  test('matches a registered key that equals the comma-joined header value', async () => {
    const joined = `${registeredKey},${otherKey}`;
    const verifier = new APIKeyVerifier({
      source: sourceOf([{ name: 'joined', key: joined }]),
    });

    await expect(verifier.verify({ 'x-api-key': joined })).resolves.toBe('joined');
  });

  test('uses the first header when the name is repeated with different case', async () => {
    const verifier = new APIKeyVerifier({ source: sourceOf([primary]) });
    const { error, message } = await rejectedMessage(verifier.verify({
      'X-API-KEY': presentedKey,
      'x-api-key': registeredKey,
    }));

    expect(error).toBeInstanceOf(APIKeyVerifierInvalidError);
    expectNoKeyMaterial(message, [presentedKey, registeredKey]);
  });

  test('returns a later registration name when an earlier key differs', async () => {
    const verifier = new APIKeyVerifier({
      source: sourceOf([
        { name: 'secondary', key: otherKey },
        primary,
      ]),
    });

    await expect(verifier.verifyKey(registeredKey)).resolves.toBe('primary');
  });

  test('returns the first matching name after comparing every key', async () => {
    let reads = 0;
    const counted = (name: string, key: string): APIKeyEntry => ({
      name,
      get key(): string {
        reads += 1;
        return key;
      },
    });
    const verifier = new APIKeyVerifier({
      source: sourceOf([
        counted('first', registeredKey),
        counted('second', otherKey),
        counted('third', 'another-secret'),
      ]),
    });

    await expect(verifier.verifyKey(registeredKey)).resolves.toBe('first');
    // Unique-key check reads every key, then comparison reads every key again.
    expect(reads).toBe(6);
  });

  test('rejects duplicate keys from a custom source', async () => {
    const verifier = new APIKeyVerifier({
      source: sourceOf([
        { name: 'admin', key: registeredKey },
        { name: 'readonly', key: registeredKey },
      ]),
    });
    const { error, message } = await rejectedMessage(verifier.verifyKey(registeredKey));

    expect(error).toBeInstanceOf(APIKeyVerifierSourceError);
    expect(message).toBe('API key source has a duplicate API key for names admin and readonly');
    expectNoKeyMaterial(message, [registeredKey]);
  });

  test('rejects duplicate keys from a custom source on verify', async () => {
    const verifier = new APIKeyVerifier({
      source: sourceOf([
        { name: 'admin', key: registeredKey },
        { name: 'readonly', key: registeredKey },
      ]),
    });
    const { error, message } = await rejectedMessage(verifier.verify({ 'x-api-key': registeredKey }));

    expect(error).toBeInstanceOf(APIKeyVerifierSourceError);
    expect(message).toBe('API key source has a duplicate API key for names admin and readonly');
    expectNoKeyMaterial(message, [registeredKey]);
  });

  test('rejects when the source returns no keys', async () => {
    const verifier = new APIKeyVerifier({ source: sourceOf([]) });
    const { error, message } = await rejectedMessage(verifier.verifyKey(presentedKey));

    expect(error).toBeInstanceOf(APIKeyVerifierInvalidError);
    expectNoKeyMaterial(message, [presentedKey]);
  });

  test('loads registered keys on every call', async () => {
    let calls = 0;
    const source: APIKeySource = {
      load: async () => {
        calls += 1;
        return [primary];
      },
    };
    const verifier = new APIKeyVerifier({ source });

    await expect(verifier.verifyKey(registeredKey)).resolves.toBe('primary');
    await expect(verifier.verify({ 'x-api-key': registeredKey })).resolves.toBe('primary');
    expect(calls).toBe(2);
  });
});
