import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import * as notices from '../services/marketNotifications.js';
import { z } from 'zod';
import { ok } from '../utils/response.js';
import * as controller from '../controllers/marketController.js';
import { fail } from '../utils/response.js';
import {
  listingQuerySchema,
  editPriceSchema,
  buyListingSchema,
  publishListingSchema,
  offerSchema,
  offerDecisionSchema,
  walletTransferSchema,
  vaultTransferSchema,
} from '../validators/market.js';

const router = Router();

function requireIdempotencyKey(req, res, next) {
  const key = req.get('Idempotency-Key');
  if (!key || !/^[A-Za-z0-9._:-]{8,128}$/.test(key)) {
    return fail(res, 400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.');
  }
  return next();
}

router.get('/status', controller.status);
router.get('/listings', validateQuery(listingQuerySchema), controller.listings);

router.use(requireAuth);
router.get('/inventory', controller.inventory);
router.post('/inventory/transfer', requireIdempotencyKey, validateBody(vaultTransferSchema), controller.transferInventory);
router.get('/me', controller.accountMarket);
router.get('/offers', controller.offers);
router.get('/wallet', controller.wallet);
router.get('/history', controller.history);

const eventId = z.string().regex(/^[1-9]\d{0,18}$/).refine((value) => BigInt(value) <= 9223372036854775807n);
const markNotice = z.object({ id: eventId.nullable().default(null) });
const device = z.object({ installation: z.string().uuid(), token: z.string().min(30).max(4096).regex(/^[A-Za-z0-9_:.-]+$/).nullable() });
const auditQuery = z.object({
  account: z.string().trim().min(1).max(32).optional(),
  currency: z.enum(['zen', 'wcoinc', 'bless', 'soul', 'life', 'chaos', 'creation']).optional(),
  minimum: z.coerce.number().int().min(1).max(2_000_000_000).default(1),
  days: z.coerce.number().int().min(1).max(365).default(30),
  limit: z.coerce.number().int().min(1).max(250).default(50),
});

const noticeRoute = (handler) => async (req, res, next) => {
  try {
    res.set('Cache-Control', 'private, no-store');
    return ok(res, await handler(req));
  } catch (error) { return next(error); }
};
router.get('/notifications', noticeRoute((req) => notices.getNotifications(req.user.username)));
router.post('/notifications/read', validateBody(markNotice), noticeRoute((req) => notices.readNotifications(req.user.username, req.validated.id)));
router.put('/notifications/device', validateBody(device), noticeRoute((req) => notices.registerDevice(req.user.username, req.validated)));
router.get('/audit/sales', requireAdmin, validateQuery(auditQuery), noticeRoute((req) => notices.auditSales(req.validatedQuery)));
router.post('/listings', requireIdempotencyKey, validateBody(publishListingSchema), controller.publish);
router.delete('/listings/:listingId', requireIdempotencyKey, controller.cancel);
router.post('/listings/:listingId/price', requireIdempotencyKey, validateBody(editPriceSchema), controller.editPrice);
router.post('/listings/:listingId/extend', requireIdempotencyKey, controller.extend);
router.post('/listings/:listingId/buy', requireIdempotencyKey, validateBody(buyListingSchema), controller.buy);
router.post('/listings/:listingId/offers', requireIdempotencyKey, validateBody(offerSchema), controller.offer);
router.post('/offers/:offerId/decision', requireIdempotencyKey, validateBody(offerDecisionSchema), controller.decideOffer);
router.post('/wallet/deposit', requireIdempotencyKey, validateBody(walletTransferSchema), controller.deposit);
router.post('/wallet/withdraw', requireIdempotencyKey, validateBody(walletTransferSchema), controller.withdraw);

export default router;
