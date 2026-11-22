/**
 * Tap-to-pay behind an interface. Expo Go cannot use NFC, so the app ships a simulated terminal; a dev build
 * can add a real one (react-native-nfc-manager reading the merchant's NFC/RFID tag) with the same contract.
 */
import { type Repositories } from '@/data/repositories/types';
import { type Merchant, type Transaction } from '@/data/schemas';
import { AppError } from '@/lib/errors';
import { recordExpense } from './actions';

export interface Receipt {
  transaction: Transaction;
  merchant: Merchant;
  balanceAfter: number;
}

export interface PaymentTerminal {
  readonly kind: 'simulated' | 'nfc';
  /** False when the phone has no NFC or it is turned off. */
  isAvailable(): Promise<boolean>;
  /**
   * Waits until the phone is held against the merchant's reader and returns a one-time payment token.
   * Rejects with an AbortError when `signal` aborts.
   */
  waitForTap(merchant: Merchant, signal?: AbortSignal): Promise<{ token: string }>;
  /** Charges once per token: retrying with the same token returns the same transaction. */
  charge(input: { studentId: string; merchant: Merchant; amount: number; token: string }): Promise<Receipt>;
}

export interface SimulatedTerminalOptions {
  /** How long the fake "hold your phone near the reader" step lasts. */
  tapDelayMs?: number;
  newToken?: () => string;
  now?: () => Date;
}

/** Simulated reader: the tap is a timer, the charge is a local expense (source "payment", TEST money). */
export function createSimulatedTerminal(
  repos: Repositories,
  opts: SimulatedTerminalOptions = {},
): PaymentTerminal {
  const tapDelayMs = opts.tapDelayMs ?? 1600;
  let counter = 0;
  const newToken = opts.newToken ?? (() => `tap_${Date.now().toString(36)}_${(counter++).toString(36)}`);
  return {
    kind: 'simulated',
    async isAvailable() {
      return true;
    },
    waitForTap(_merchant, signal) {
      return new Promise((resolve, reject) => {
        const abort = () => {
          clearTimeout(timer);
          const err = new Error('Tap cancelled');
          err.name = 'AbortError';
          reject(err);
        };
        const timer = setTimeout(() => {
          signal?.removeEventListener('abort', abort);
          resolve({ token: newToken() });
        }, tapDelayMs);
        if (signal?.aborted) abort();
        else signal?.addEventListener('abort', abort, { once: true });
      });
    },
    async charge({ studentId, merchant, amount, token }) {
      if (!Number.isInteger(amount) || amount <= 0) throw new AppError('VALIDATION', 'invalid_amount');
      const { transaction } = await recordExpense(
        repos,
        studentId,
        {
          amount,
          category: merchant.category,
          merchantId: merchant.id,
          merchantName: merchant.name,
          source: 'payment',
          idempotencyKey: token,
        },
        opts.now?.() ?? new Date(),
      );
      const wallet = await repos.wallet.getForStudent(studentId);
      return { transaction, merchant, balanceAfter: wallet?.balance ?? 0 };
    },
  };
}
