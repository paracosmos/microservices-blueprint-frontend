import {
  type Client,
  type EvaluationContext,
  OpenFeature,
} from '@openfeature/server-sdk';

import bundled from '../flags.json' with { type: 'json' };
import { FlagFileProvider } from './provider';

/** Shows the post search box. The backend gates search with its own flag. */
export const BOARD_SEARCH_BOX = 'board-search-box';

let client: Client | undefined;

/**
 * The OpenFeature client, on first use with the flag file `FLAGS_FILE` when
 * set (read again when it changes), else the flags bundled with the app.
 */
export function flagsClient(): Client {
  if (!client) {
    OpenFeature.setProvider(
      new FlagFileProvider({
        initial: JSON.stringify(bundled),
        path: process.env.FLAGS_FILE || undefined,
      }),
    );
    client = OpenFeature.getClient();
  }
  return client;
}

/** The member a flag is evaluated for: the token's subject and role. */
export function memberContext(
  session: { sub: string; role?: string } | null,
): EvaluationContext {
  if (!session) {
    return {};
  }
  return session.role
    ? { targetingKey: session.sub, role: session.role }
    : { targetingKey: session.sub };
}

/** The boolean flag `key`, or `defaultValue` when the flag file has no such flag. */
export function flagEnabled(
  key: string,
  defaultValue: boolean,
  context: EvaluationContext = {},
): Promise<boolean> {
  return flagsClient().getBooleanValue(key, defaultValue, context);
}
