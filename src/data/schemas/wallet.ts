import { z } from 'zod';
import { zCity, zDateTime, zId, zMillimes, zPositiveMillimes } from './common';

/** Spending categories of "My Money". Money is always integer millimes (1 DT = 1000 millimes). */
export const MONEY_CATEGORIES = [
  'food',
  'transport',
  'rent_bills',
  'study',
  'phone_internet',
  'leisure',
  'health',
  'other',
] as const;
export const zMoneyCategory = z.enum(MONEY_CATEGORIES);
export type MoneyCategory = z.infer<typeof zMoneyCategory>;

export const TRANSACTION_SOURCES = ['manual', 'parent', 'allowance', 'payment'] as const;
export const zTransactionSource = z.enum(TRANSACTION_SOURCES);
export type TransactionSource = z.infer<typeof zTransactionSource>;

export const zMerchant = z.object({
  id: zId,
  name: z.string(),
  category: zMoneyCategory,
  city: zCity,
  university: z.string().nullable(),
  /** Terminal code shown on the simulated NFC reader. */
  terminalCode: z.string(),
});
export type Merchant = z.infer<typeof zMerchant>;

export const zCategoryLimit = z.object({
  category: zMoneyCategory,
  limit: zPositiveMillimes,
});
export type CategoryLimit = z.infer<typeof zCategoryLimit>;

/** Monthly budget: a total (0 = not set) and optional per-category limits. */
export const zBudget = z.object({
  monthlyTotal: zMillimes.min(0),
  limits: z.array(zCategoryLimit),
});
export type Budget = z.infer<typeof zBudget>;

/** Day of the month, 1-28 (so it exists in every month). */
const zMonthDay = z.number().int().min(1).max(28);

export const zWalletSettings = z.object({
  budget: zBudget,
  /** The budget month starts on this day. */
  resetDay: zMonthDay,
  /** When the student's money usually arrives (allowance, scholarship). */
  incomeDay: zMonthDay.nullable(),
  /** Below this balance the header pill turns coral and a notification is sent. */
  lowBalanceThreshold: zMillimes.min(0),
  /** False until the new-student setup (budget, income day, first goal) is done or skipped. */
  setupDone: z.boolean(),
});
export type WalletSettings = z.infer<typeof zWalletSettings>;

export const zWallet = zWalletSettings.extend({
  id: zId,
  studentId: zId,
  /** Always the sum of the transactions (computed, never stored). */
  balance: zMillimes.min(0),
  currency: z.literal('TND'),
  frozen: z.boolean(),
  updatedAt: zDateTime,
});
export type Wallet = z.infer<typeof zWallet>;

export const zTransaction = z.object({
  id: zId,
  walletId: zId,
  type: z.enum(['income', 'expense']),
  /** Always positive; `type` gives the direction. */
  amount: zPositiveMillimes,
  category: zMoneyCategory,
  merchantId: zId.nullable(),
  merchantName: z.string().nullable(),
  note: z.string().max(200).nullable(),
  /** When the money moved (the student can back-date an expense). */
  date: zDateTime,
  source: zTransactionSource,
  parentId: zId.nullable(),
  /** The same payment token can never be charged twice. */
  idempotencyKey: z.string(),
  /** Every money movement in the prototype is fake and labelled as such. */
  test: z.literal(true),
  createdAt: zDateTime,
});
export type Transaction = z.infer<typeof zTransaction>;

export const zSavingsGoal = z.object({
  id: zId,
  studentId: zId,
  name: z.string().trim().min(1).max(40),
  target: zPositiveMillimes,
  saved: zMillimes.min(0),
  deadline: zDateTime.nullable(),
  createdAt: zDateTime,
});
export type SavingsGoal = z.infer<typeof zSavingsGoal>;

export const RECURRING_KINDS = ['rent', 'allowance', 'subscription'] as const;

export const zRecurringItem = z.object({
  id: zId,
  studentId: zId,
  kind: z.enum(RECURRING_KINDS),
  label: z.string().trim().min(1).max(40),
  amount: zPositiveMillimes,
  category: zMoneyCategory,
  cadence: z.enum(['weekly', 'monthly']),
  /** Next due date. Allowances are added automatically when due; bills are shown as upcoming. */
  nextDate: zDateTime,
  /** A parent paying an allowance (shows as a parent top-up). */
  parentId: zId.nullable(),
  active: z.boolean(),
});
export type RecurringItem = z.infer<typeof zRecurringItem>;

/** Allowances bring money in; rent and subscriptions are bills. */
export const isIncomeItem = (item: Pick<RecurringItem, 'kind'>) => item.kind === 'allowance';
