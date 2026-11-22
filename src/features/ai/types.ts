/**
 * AI assistant contract, shared by the mock provider, the HTTP provider and docs/AI_CONTRACT.md.
 * Mode 1 ("context"): the app sends the message plus a compact context it prepared; the service streams
 * text and action cards back. No tool loop.
 */
import { z } from 'zod';

export const AI_SCREENS = [
  'home',
  'rides',
  'food',
  'housing',
  'pfe',
  'study',
  'wallet',
  'assistant',
] as const;
export const zAIScreen = z.enum(AI_SCREENS);
export type AIScreen = z.infer<typeof zAIScreen>;

export const RESULT_KINDS = ['ride', 'food', 'housing', 'pfe_offer', 'study_group', 'budget'] as const;
export const zResultKind = z.enum(RESULT_KINDS);

/** A local search result the app attaches to the request. The service may turn it into a card. */
export const zContextResult = z.object({
  kind: zResultKind,
  id: z.string(),
  title: z.string(),
  subtitle: z.string(),
  /** Small, kind-specific facts (price, date, seats...). Never personal data of other students. */
  facts: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
});
export type ContextResult = z.infer<typeof zContextResult>;

export const zAIProfile = z.object({
  firstName: z.string(),
  university: z.string(),
  faculty: z.string(),
  level: z.string(),
  year: z.number(),
  isFinalYear: z.boolean(),
  city: z.string(),
  homeCity: z.string().optional(),
  hasCar: z.boolean(),
  needs: z.array(z.string()),
  dietary: z.array(z.string()),
  skills: z.array(z.string()),
  monthlyBudget: z.number().optional(),
});
export type AIProfile = z.infer<typeof zAIProfile>;

export const zAIContext = z.object({
  screen: zAIScreen,
  profile: zAIProfile,
  results: z.array(zContextResult).max(8),
});
export type AIContext = z.infer<typeof zAIContext>;

export const zChatRequest = z.object({
  mode: z.literal('context'),
  message: z.string().min(1).max(2000),
  locale: z.enum(['ar', 'en', 'fr']),
  history: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(2000) }))
    .max(10)
    .default([]),
  context: zAIContext,
});
export type ChatRequest = z.infer<typeof zChatRequest>;

/** Where an action card takes the user when tapped. */
export const zCardAction = z.object({
  type: z.literal('open'),
  target: zResultKind,
  id: z.string(),
});

export const zAICard = z.object({
  title: z.string(),
  subtitle: z.string().optional(),
  action: zCardAction,
});
export type AICard = z.infer<typeof zAICard>;

/** Server-sent events, one JSON object per `data:` line, `event:` = the `type` field. */
export const zAIEvent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), delta: z.string() }),
  z.object({ type: z.literal('card'), card: zAICard }),
  z.object({ type: z.literal('error'), code: z.string(), message: z.string() }),
  z.object({ type: z.literal('done') }),
]);
export type AIEvent = z.infer<typeof zAIEvent>;

export interface AIProvider {
  readonly name: 'mock' | 'http';
  chat(request: ChatRequest, signal?: AbortSignal): AsyncIterable<AIEvent>;
}
