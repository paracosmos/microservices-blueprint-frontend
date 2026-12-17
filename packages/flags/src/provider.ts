import { readFile } from 'node:fs/promises';

import type {
  EvaluationContext,
  JsonValue,
  Logger,
  Provider,
  ResolutionDetails,
} from '@openfeature/server-sdk';
import { FlagdCore } from '@openfeature/flagd-core';

export interface FlagFileOptions {
  /** Flag file content used until `path` is read, or for good without one. */
  initial: string;
  /** A flag file read again when it changes; checked at most once an interval. */
  path?: string;
  intervalMs?: number;
}

/**
 * Evaluates the flags of a flagd flag file (https://flagd.dev/schema/v0/flags.json)
 * with flagd's own engine, in process and without a flagd daemon. An
 * unreadable or invalid file keeps the last good flags.
 */
export class FlagFileProvider implements Provider {
  readonly metadata = { name: 'flag file' } as const;
  readonly runsOn = 'server';
  private readonly core = new FlagdCore();
  private readonly path?: string;
  private readonly intervalMs: number;
  private content: string;
  private checkedAt = Number.NEGATIVE_INFINITY;

  constructor({ initial, path, intervalMs = 5000 }: FlagFileOptions) {
    this.core.setConfigurations(initial);
    this.content = initial;
    this.path = path;
    this.intervalMs = intervalMs;
  }

  /** Reads the flag file again when the interval has passed. */
  async refresh(logger?: Logger): Promise<void> {
    const now = Date.now();
    if (!this.path || now - this.checkedAt < this.intervalMs) {
      return;
    }
    this.checkedAt = now;
    try {
      const content = await readFile(this.path, 'utf8');
      if (content !== this.content) {
        this.core.setConfigurations(content);
        this.content = content;
      }
    } catch (error) {
      logger?.warn(
        `flag file ${this.path} kept the last flags: ${String(error)}`,
      );
    }
  }

  async resolveBooleanEvaluation(
    key: string,
    defaultValue: boolean,
    context: EvaluationContext,
    logger: Logger,
  ): Promise<ResolutionDetails<boolean>> {
    await this.refresh(logger);
    return this.core.resolveBooleanEvaluation(
      key,
      defaultValue,
      context,
      logger,
    );
  }

  async resolveStringEvaluation(
    key: string,
    defaultValue: string,
    context: EvaluationContext,
    logger: Logger,
  ): Promise<ResolutionDetails<string>> {
    await this.refresh(logger);
    return this.core.resolveStringEvaluation(
      key,
      defaultValue,
      context,
      logger,
    );
  }

  async resolveNumberEvaluation(
    key: string,
    defaultValue: number,
    context: EvaluationContext,
    logger: Logger,
  ): Promise<ResolutionDetails<number>> {
    await this.refresh(logger);
    return this.core.resolveNumberEvaluation(
      key,
      defaultValue,
      context,
      logger,
    );
  }

  async resolveObjectEvaluation<T extends JsonValue>(
    key: string,
    defaultValue: T,
    context: EvaluationContext,
    logger: Logger,
  ): Promise<ResolutionDetails<T>> {
    await this.refresh(logger);
    return this.core.resolveObjectEvaluation(
      key,
      defaultValue,
      context,
      logger,
    );
  }
}
