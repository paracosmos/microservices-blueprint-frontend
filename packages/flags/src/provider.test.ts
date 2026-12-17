import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { OpenFeature } from '@openfeature/server-sdk';
import { afterEach, describe, expect, it } from 'vitest';

import { FlagFileProvider } from './provider';

const flags = (defaultVariant: string) =>
  JSON.stringify({
    flags: {
      search: {
        state: 'ENABLED',
        variants: { on: true, off: false },
        defaultVariant,
        targeting: { if: [{ '==': [{ var: 'role' }, 'admin'] }, 'on', null] },
      },
      retired: {
        state: 'DISABLED',
        variants: { on: true, off: false },
        defaultVariant: 'on',
      },
    },
  });

async function clientWith(provider: FlagFileProvider) {
  await OpenFeature.setProviderAndWait(provider);
  return OpenFeature.getClient();
}

describe('FlagFileProvider', () => {
  let dir: string | undefined;

  afterEach(async () => {
    await OpenFeature.clearProviders();
    if (dir) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('targets admins and falls back to the default for unknown or disabled flags', async () => {
    const client = await clientWith(
      new FlagFileProvider({ initial: flags('off') }),
    );
    const admin = { targetingKey: 'u1', role: 'admin' };
    expect(await client.getBooleanValue('search', false, admin)).toBe(true);
    expect(await client.getBooleanValue('search', true, {})).toBe(false);
    expect(await client.getBooleanValue('missing', true, {})).toBe(true);
    expect(await client.getBooleanValue('retired', false, {})).toBe(false);
  });

  it('reads the flag file again and keeps the last flags when it breaks', async () => {
    dir = await mkdtemp(join(tmpdir(), 'flags-'));
    const path = join(dir, 'flags.json');
    await writeFile(path, flags('on'));
    const client = await clientWith(
      new FlagFileProvider({ initial: flags('off'), path, intervalMs: 0 }),
    );
    expect(await client.getBooleanValue('search', false, {})).toBe(true);

    await writeFile(path, flags('off'));
    expect(await client.getBooleanValue('search', true, {})).toBe(false);

    await writeFile(path, '{ not json');
    expect(await client.getBooleanValue('search', true, {})).toBe(false);
    await rm(path);
    expect(await client.getBooleanValue('search', true, {})).toBe(false);
  });

  it('waits for the interval before reading the file again', async () => {
    dir = await mkdtemp(join(tmpdir(), 'flags-'));
    const path = join(dir, 'flags.json');
    await writeFile(path, flags('on'));
    const client = await clientWith(
      new FlagFileProvider({ initial: flags('off'), path, intervalMs: 60_000 }),
    );
    expect(await client.getBooleanValue('search', false, {})).toBe(true);
    await writeFile(path, flags('off'));
    expect(await client.getBooleanValue('search', false, {})).toBe(true);
  });
});

describe('FlagFileProvider value types', () => {
  it('resolves string, number and object flags', async () => {
    const provider = new FlagFileProvider({
      initial: JSON.stringify({
        flags: {
          banner: {
            state: 'ENABLED',
            variants: { a: 'hi' },
            defaultVariant: 'a',
          },
          size: { state: 'ENABLED', variants: { a: 20 }, defaultVariant: 'a' },
          theme: {
            state: 'ENABLED',
            variants: { a: { dark: true } },
            defaultVariant: 'a',
          },
        },
      }),
    });
    await OpenFeature.setProviderAndWait(provider);
    const client = OpenFeature.getClient();
    expect(await client.getStringValue('banner', '', {})).toBe('hi');
    expect(await client.getNumberValue('size', 0, {})).toBe(20);
    expect(await client.getObjectValue('theme', {}, {})).toEqual({
      dark: true,
    });
    await OpenFeature.clearProviders();
  });
});
