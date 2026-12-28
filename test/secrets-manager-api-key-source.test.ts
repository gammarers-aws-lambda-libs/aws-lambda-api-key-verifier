import * as crypto from 'crypto';
import { secretFetcher } from 'aws-lambda-secret-fetcher';
import { APIKeyVerifierSourceError, SecretsManagerAPIKeySource } from '../src';

const secretName = 'api-keys';
const key = 'secret-key-value-should-stay-out';
const otherKey = 'other-secret-value-should-stay-out';
const entries = [
  { name: 'primary', key },
  { name: 'secondary', key: otherKey },
];
const shapeMessage = `Secret ${secretName} must be a non-empty array of API key entries`;
const entryObjectMessage = `Secret ${secretName} API key entry must be an object with name and key`;
const entryNameMessage = `Secret ${secretName} API key entry name must be a non-empty string`;
const entryKeyMessage = `Secret ${secretName} API key entry key must be a non-empty string`;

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

describe('Secrets Manager API key source', () => {
  let getSecretValue: jest.SpiedFunction<typeof secretFetcher.getSecretValue>;

  beforeEach(() => {
    getSecretValue = jest.spyOn(secretFetcher, 'getSecretValue');
  });

  afterEach(() => {
    getSecretValue.mockRestore();
  });

  // format json is declared as T. A JSON secret can already be an array or object.
  const resolveSecret = (value: unknown): void => {
    getSecretValue.mockResolvedValue(value as string);
  };

  const rejectionOf = async (value: unknown): Promise<{ error: unknown; message: string }> => {
    resolveSecret(value);
    const source = new SecretsManagerAPIKeySource({ secretName });
    try {
      await source.load();
    } catch (error) {
      expect(error).toBeInstanceOf(APIKeyVerifierSourceError);
      if (error instanceof APIKeyVerifierSourceError) {
        return { error, message: error.message };
      }
    }
    throw new Error('expected APIKeyVerifierSourceError');
  };

  test.each([
    { title: 'a JSON string', value: JSON.stringify(entries) },
    { title: 'a parsed array', value: entries },
  ])('loads entries from $title', async ({ value }) => {
    resolveSecret(value);
    const source = new SecretsManagerAPIKeySource({ secretName });

    await expect(source.load()).resolves.toEqual(entries);
    await expect(source.load()).resolves.toEqual(entries);
    expect(getSecretValue).toHaveBeenNthCalledWith(1, secretName, { format: 'json' });
    expect(getSecretValue).toHaveBeenNthCalledWith(2, secretName, { format: 'json' });
  });

  test.each([
    { title: 'invalid JSON', value: key, message: `Secret ${secretName} is not a JSON array of API key entries` },
    { title: 'a JSON object', value: JSON.stringify({ name: 'primary', key }), message: shapeMessage },
    { title: 'an empty JSON array', value: '[]', message: shapeMessage },
    { title: 'JSON text inside a string', value: JSON.stringify(JSON.stringify(entries)), message: shapeMessage },
    { title: 'a parsed object', value: { name: 'primary', key }, message: shapeMessage },
    { title: 'an empty array', value: [], message: shapeMessage },
    { title: 'null', value: null, message: shapeMessage },
    { title: 'a number', value: 1, message: shapeMessage },
    { title: 'a boolean', value: false, message: shapeMessage },
    { title: 'binary', value: new Uint8Array(Buffer.from(key)), message: shapeMessage },
  ])('rejects $title', async ({ value, message }) => {
    const rejected = await rejectionOf(value);

    expect(rejected.message).toBe(message);
    expectNoKeyMaterial(rejected.message, [key, otherKey]);
  });

  test.each([
    { title: 'a string entry', value: ['primary'], message: entryObjectMessage, secrets: [key] },
    { title: 'a null entry', value: [null], message: entryObjectMessage, secrets: [key] },
    { title: 'an array entry', value: [['primary', key]], message: entryObjectMessage, secrets: [key] },
    { title: 'a missing name', value: [{ key }], message: entryNameMessage, secrets: [key] },
    { title: 'an empty name', value: [{ name: '', key }], message: entryNameMessage, secrets: [key] },
    { title: 'a non-string name', value: [{ name: 1, key }], message: entryNameMessage, secrets: [key] },
    { title: 'a missing key', value: [{ name: 'primary' }], message: entryKeyMessage, secrets: [key] },
    { title: 'an empty key', value: [{ name: 'primary', key: '' }], message: entryKeyMessage, secrets: [key] },
    { title: 'a non-string key', value: [{ name: 'primary', key: 1 }], message: entryKeyMessage, secrets: [key] },
    {
      title: 'an empty key after a valid entry',
      value: [{ name: 'primary', key }, { name: 'secondary', key: '' }],
      message: entryKeyMessage,
      secrets: [key],
    },
    {
      title: 'a duplicate name',
      value: [{ name: 'primary', key }, { name: 'primary', key: otherKey }],
      message: `Secret ${secretName} has a duplicate API key entry name primary`,
      secrets: [key, otherKey],
    },
    {
      title: 'a duplicate key',
      value: [{ name: 'primary', key }, { name: 'secondary', key }],
      message: `Secret ${secretName} has a duplicate API key for names primary and secondary`,
      secrets: [key],
    },
  ])('rejects $title', async ({ value, message, secrets }) => {
    const rejected = await rejectionOf(value);

    expect(rejected.message).toBe(message);
    expectNoKeyMaterial(rejected.message, secrets);
  });

  test('propagates a failure from the secret fetcher', async () => {
    getSecretValue.mockRejectedValue(new Error('extension unavailable'));
    const source = new SecretsManagerAPIKeySource({ secretName });
    const error: unknown = await source.load().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(APIKeyVerifierSourceError);
    if (error instanceof Error) {
      expect(error.message).toBe('extension unavailable');
    }
  });
});
