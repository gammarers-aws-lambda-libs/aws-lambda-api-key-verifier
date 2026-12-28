# AWS Lambda API Key Verifier

[![npm version](https://img.shields.io/npm/v/aws-lambda-api-key-verifier?style=flat-square)](https://www.npmjs.com/package/aws-lambda-api-key-verifier)
[![license](https://img.shields.io/npm/l/aws-lambda-api-key-verifier?style=flat-square)](https://www.npmjs.com/package/aws-lambda-api-key-verifier)
[![Node.js](https://img.shields.io/node/v/aws-lambda-api-key-verifier?style=flat-square)](https://www.npmjs.com/package/aws-lambda-api-key-verifier)
[![build](https://img.shields.io/github/actions/workflow/status/gammarers-aws-lambda-libs/aws-lambda-api-key-verifier/build.yml?label=build&style=flat-square)](https://github.com/gammarers-aws-lambda-libs/aws-lambda-api-key-verifier/actions/workflows/build.yml)

Compares a presented API key with keys from Secrets Manager and returns the registration name. The comparison runs in AWS Lambda and reads the secret through the [AWS Parameters and Secrets Lambda Extension](https://docs.aws.amazon.com/secretsmanager/latest/userguide/retrieving-secrets_lambda.html).

## Features

- Returns the registration name of the matching key
- Compares SHA-256 digests with `timingSafeEqual`
- Compares every registered key and returns the first matching name
- Reads the key from a request header. The default header is `x-api-key`, and the name match ignores case
- Loads registered keys from Secrets Manager, or from a custom `APIKeySource`
- Loads keys on every verification. This package does not cache them

## How it works

`APIKeyVerifier.verify` reads the configured header and calls `source.load()`. The presented key and each registered key are hashed with SHA-256, then the digests are compared with `timingSafeEqual`. The digests have equal length, so a shorter key does not make `timingSafeEqual` return early. Every registered key is compared, including keys that follow the first match, so the matching position does not change the amount of work. The name returned is the first match in registration order. When the same header name is present more than once, the first value is used. `verify` reads only the string `headers` map. It does not read `multiValueHeaders`, and it does not split a comma-joined header value.

Missing, `null`, or empty headers throw `APIKeyVerifierMissingError`. A missing or empty key also throws `APIKeyVerifierMissingError`. A key that matches nothing throws `APIKeyVerifierInvalidError`. A secret that is not a non-empty array of named keys throws `APIKeyVerifierSourceError`. A duplicate key throws `APIKeyVerifierSourceError` for Secrets Manager and for a custom `APIKeySource`. Check a specific subclass before `APIKeyVerifierError`. Failure messages do not include the key, its digest, or the presented value. A duplicate registration name is included. A duplicate key message includes the two registration names.

`SecretsManagerAPIKeySource` calls the extension on every `load()`. The extension may cache the secret. This source does not. A custom `APIKeySource` may cache.

## Installation

### npm

```bash
npm install aws-lambda-api-key-verifier
```

### yarn

```bash
yarn add aws-lambda-api-key-verifier
```

### pnpm

```bash
pnpm add aws-lambda-api-key-verifier
```

## Usage

Use `APIKeyVerifier` in a Function URL Lambda. `verify` returns the registration name.

```typescript
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { APIKeyVerifier, SecretsManagerAPIKeySource } from 'aws-lambda-api-key-verifier';

const verifier = new APIKeyVerifier({
  source: new SecretsManagerAPIKeySource({ secretName: 'api-keys' }),
});

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const name = await verifier.verify(event.headers);
  return {
    statusCode: 200,
    body: JSON.stringify({ name }),
  };
};
```

Map a missing or unknown key to HTTP 401. This package does not build the HTTP response. A source failure is rethrown.

```typescript
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import {
  APIKeyVerifier,
  APIKeyVerifierInvalidError,
  APIKeyVerifierMissingError,
  SecretsManagerAPIKeySource,
} from 'aws-lambda-api-key-verifier';

const verifier = new APIKeyVerifier({
  source: new SecretsManagerAPIKeySource({ secretName: 'api-keys' }),
});

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  try {
    const name = await verifier.verify(event.headers);
    return {
      statusCode: 200,
      body: JSON.stringify({ name }),
    };
  } catch (error) {
    if (error instanceof APIKeyVerifierMissingError || error instanceof APIKeyVerifierInvalidError) {
      return { statusCode: 401, body: 'Unauthorized' };
    }
    throw error;
  }
};
```

### Secret

Create the Secrets Manager secret before the function runs. Attach the Parameters and Secrets Lambda Extension layer, and allow the function role `secretsmanager:GetSecretValue` on that secret. This package does not attach the layer or add that permission.

The secret is a JSON array. `name` is the registration name returned after a match. `key` is the secret value. Each `name` is unique, each `key` is unique, and neither field is empty. The extension may return the JSON as text or as an array. `SecretsManagerAPIKeySource` accepts both.

To rotate a key, store the new entry beside the old one. Clients can send either key. After clients send only the new key, remove the old entry.

```json
[
  { "name": "billing", "key": "old-key" },
  { "name": "billing-next", "key": "new-key" }
]
```

```json
[
  { "name": "billing-next", "key": "new-key" }
]
```

## Options

### APIKeyVerifierOptions

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `headerName` | `string` | `x-api-key` | Header that carries the presented API key. The name match ignores case. |
| `source` | `APIKeySource` | required | Registered keys. `load` is called on every verification. |

### SecretsManagerAPIKeySourceOptions

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `secretName` | `string` | required | Name or ARN of the secret that stores the API key entries. |

### APIKeyEntry

| Field | Type | Description |
|-------|------|-------------|
| `name` | `string` | Registration name returned after a match. |
| `key` | `string` | Secret value compared with the presented key. |

## Requirements

- Node.js >= 20.0.0
- `aws-lambda-secret-fetcher` (installed with this package)

## Notes

CloudFront origin access control replaces the `Authorization` header with a SigV4 signature. Send the API key in another header. The default is `x-api-key`. Set `headerName` to use a different header.

Pass `event.headers` to `verify`. REST API and ALB can repeat a header in `multiValueHeaders`; `headers` then holds one value. This package does not read `multiValueHeaders`. Send the API key once.

HTTP API payload format 2.0 joins repeated headers with commas. `verify` compares that whole string. A request that sends the API key twice does not match a registered key, unless that registered key is the joined string.

When an ALB target group enables multi-value headers, `event.headers` is absent. `verify` then throws `APIKeyVerifierMissingError`. Pass a single-value header map, or leave multi-value headers disabled.

## License

This project is licensed under the (Apache-2.0) License.
