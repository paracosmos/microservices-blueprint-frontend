import { createHmac } from 'node:crypto';
import { type Page } from '@playwright/test';

const secret = process.env.E2E_ADMIN_TOTP_SECRET;
const STEP_MS = 30_000;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
let lastStep = 0;

const decodeBase32 = (text: string) => {
  let bits = '';
  for (const char of text.replaceAll('=', '').toUpperCase()) {
    bits += BASE32.indexOf(char).toString(2).padStart(5, '0');
  }
  const bytes = bits.match(/.{8}/g) ?? [];
  return Buffer.from(bytes.map((byte) => Number.parseInt(byte, 2)));
};

const codeAt = (step: number) => {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', decodeBase32(secret ?? ''))
    .update(counter)
    .digest();
  const offset = mac.readUInt8(mac.length - 1) & 0x0f;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(
    6,
    '0',
  );
};

/** Answers the code step of an admin sign-in when the backend asks admins for TOTP; the backend takes each step once. */
export async function enterAdminCode(page: Page) {
  if (!secret) {
    return;
  }
  let step = Math.floor(Date.now() / STEP_MS);
  if (step <= lastStep) {
    step = lastStep + 1;
    await new Promise((resolve) =>
      setTimeout(resolve, step * STEP_MS - Date.now() + 500),
    );
  }
  lastStep = step;
  await page.getByLabel('인증 코드').fill(codeAt(step));
  await page.getByRole('button', { name: '확인' }).click();
}
