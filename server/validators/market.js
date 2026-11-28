import { z } from 'zod';
import { excellentFilters } from '../../shared/marketExcellentOptions.js';

const marketCurrency = z.enum(['zen', 'wcoinc', 'bless', 'soul', 'chaos', 'life', 'creation', 'jewels']);
const positiveAmount = z.number().int().positive().max(2_000_000_000);
const priceComponent = z.union([
  z.object({ currency: z.enum(['zen', 'wcoinc']), amount: positiveAmount }),
  z.object({ currency: z.literal('jewels'), denomination: z.enum(['Bless', 'Soul', 'Chaos', 'Life', 'Creation']), amount: positiveAmount }),
]);
const mixedPrice = z.array(priceComponent).min(1).max(7).refine(
  (parts) => new Set(parts.map((part) => part.denomination ?? part.currency)).size === parts.length,
  'Each currency can occur only once.',
);
export const editPriceSchema = z.object({ priceComponents: mixedPrice });
export const buyListingSchema = z.object({ priceComponents: mixedPrice.optional() }).default({});

export const listingQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.string().trim().max(32).optional(),
  class: z.string().trim().max(32).optional(),
  currency: marketCurrency.optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc']).optional(),
  excellentOptions: z.string().max(200).transform((value) => value.split(',').filter(Boolean))
    .refine((keys) => keys.every((key) => excellentFilters.some((option) => option.key === key))).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});

export const publishListingSchema = z.object({
  gameItemId: z.string().uuid(),
  character: z.string().trim().min(1).max(10).optional(),
  priceComponents: mixedPrice,
  acceptOffers: z.boolean().optional().default(false),
  offerCurrencies: z.array(z.enum(['zen', 'wcoinc', 'jewels'])).max(3).optional().default([]),
});

export const offerSchema = z.object({
  amount: positiveAmount.optional(),
  currency: marketCurrency.optional(),
  priceComponents: mixedPrice.optional(),
  message: z.string().trim().max(240).optional().default(''),
}).refine((value) => value.priceComponents?.length || (value.amount && value.currency), {
  message: 'Provide an amount or at least one offer component.',
});

export const offerDecisionSchema = z.object({ decision: z.enum(['accept', 'decline', 'withdraw']) });

export const vaultTransferSchema = z.object({
  gameItemId: z.string().uuid(),
  destination: z.enum(['site', 'game']),
});

export const walletTransferSchema = z.object({
  amount: positiveAmount,
  currency: z.enum(['zen', 'wcoinc', 'bless', 'soul', 'chaos', 'life', 'creation']),
  character: z.string().trim().min(1).max(10),
});
