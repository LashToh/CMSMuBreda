import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';

const cms = 'http://127.0.0.1:' + (Number(process.env.MARKET_TEST_PORT) || 3001);
// The test creates and deletes accounts and items directly in PostgreSQL: never against production.
if (process.env.MARKET_VERIFY_LOCAL !== '1' || !['localhost', '127.0.0.1'].includes(new URL(cms).hostname)) {
  console.error('verify-local-market: aborted. Set MARKET_VERIFY_LOCAL=1 and run it only against the local Docker and a CMS on localhost/127.0.0.1.');
  process.exit(1);
}
const suffix = randomBytes(3).toString('hex');
const seller = { id: randomUUID(), name: process.env.MARKET_TEST_ADMIN_NAME || `mks${suffix}`, character: `Mks${suffix}`, inventory: randomUUID(), vault: randomUUID() };
const buyer = { id: randomUUID(), name: `mkb${suffix}`, character: `Mkb${suffix}`, inventory: randomUUID(), vault: randomUUID() };
const swords = Array.from({ length: 6 }, () => randomUUID());
const key = () => randomUUID();
const password = randomBytes(4).toString('hex');
const passwordHash = await bcrypt.hash(password, 10);
const sqlText = (value) => "'" + String(value).replaceAll("'", "''") + "'";
const uuid = (value) => sqlText(value) + '::uuid';
const gameDatabase = (sql) => execFileSync('docker', [
  'exec', '-i', 'database', 'psql', '-X', '-U', 'postgres', '-d', 'openmu', '-q', '-tA', '-v', 'ON_ERROR_STOP=1',
], { input: sql, encoding: 'utf8', timeout: 20000, stdio: ['pipe', 'pipe', 'pipe'] }).trim();
const accountIds = [seller, buyer].map(({ id }) => uuid(id)).join(',');
const storageIds = [seller, buyer].flatMap(({ id, inventory, vault }) => [
  uuid(inventory), uuid(vault), `breda_web.market_vault_id(${uuid(id)})`,
]).join(',');
const swordIds = swords.map(uuid).join(',');
const wc = (amount) => ({ currency: 'wcoinc', amount });
const zen = (amount) => ({ currency: 'zen', amount });
const bless = (amount) => ({ currency: 'jewels', denomination: 'Bless', amount });
const mixed = [wc(15), zen(300), bless(2)];

async function api(path, { token, method = 'GET', body, mutationKey, expectedStatus = 200 } = {}) {
  const response = await fetch(cms + path, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(mutationKey ? { 'Idempotency-Key': mutationKey } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(30000),
  });
  const json = await response.json().catch(() => ({}));
  assert.equal(response.status, expectedStatus, `${method} ${path}: ${json.message ?? json.title ?? response.statusText}`);
  return json.data;
}

const get = (account, path) => api('/api/market/' + path, { token: account.token });
const change = (account, path, body, mutationKey = key(), expectedStatus = 200, method = 'POST') =>
  api('/api/market/' + path, { token: account.token, method, body, mutationKey, expectedStatus });

async function withLiveCharacter(account, use, { vaultNpc, server = process.env.MARKET_LOGIN_SERVER || "0" } = {}) {
  const probe = spawn('dotnet', [
    process.env.MARKET_LOGIN_PROBE, '--account', account.name, '--character', account.character,
    '--server', server, '--hold', '55',
    ...(vaultNpc ? ['--vault-npc', String(vaultNpc)] : []),
  ], { env: { ...process.env, LOGINPROBE_PASSWORD: password }, windowsHide: true });
  const exit = once(probe, 'exit');
  let log = '';
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('The game probe could not select the character: ' + log)), 30000);
      const finish = (error) => { clearTimeout(timer); error ? reject(error) : resolve(); };
      probe.stdout.on('data', (chunk) => {
        log += chunk.toString();
        if (log.includes(vaultNpc ? '"step":"vault_opened"' : '"step":"character_selected"')) finish();
      });
      probe.stderr.on('data', (chunk) => { log += chunk.toString(); });
      probe.once('error', finish);
      probe.once('exit', (status) => finish(new Error('Game probe exited with ' + status + ': ' + log)));
    });
    await new Promise((resolve) => setTimeout(resolve, 800));
    await use();
  } finally {
    probe.kill();
    await exit.catch(() => {});
  }
}

async function verifyLiveTransfers() {
  await withLiveCharacter(buyer, async () => {
    const gameBalance = (currency) => Number(gameDatabase({
      wcoinc: 'SELECT "WCoinC" FROM data."Account" WHERE "Id"=' + uuid(buyer.id),
      zen: 'SELECT "Money" FROM data."ItemStorage" WHERE "Id"=' + uuid(buyer.inventory),
      bless: 'SELECT sa."Value" FROM data."StatAttribute" sa JOIN data."Character" c ON c."Id"=sa."CharacterId" WHERE c."AccountId"='
        + uuid(buyer.id) + ' AND sa."DefinitionId"=' + uuid('C1A6E0B2-7D44-4A18-9F30-5B8E2D61A001'),
    }[currency]));
    const wallet = (await get(buyer, 'wallet')).balances;
    const onlineCurrencies = (process.env.MARKET_TEST_LIVE_CURRENCIES || 'wcoinc,zen,bless').split(',');
    for (const [currency, amount] of [['wcoinc', 3], ['zen', 42], ['bless', 1]].filter(([currency]) => onlineCurrencies.includes(currency))) {
      const original = gameBalance(currency);
      const input = { currency, amount, character: buyer.character };
      const receiptKey = key();
      const [deposit, replay] = await Promise.all([
        change(buyer, 'wallet/deposit', input, receiptKey),
        change(buyer, 'wallet/deposit', input, receiptKey),
      ]);
      assert.deepEqual(replay, deposit);
      assert.equal((await get(buyer, 'wallet')).balances[currency], (wallet[currency] || 0) + amount);
      assert.equal(gameBalance(currency), original - amount);
      await change(buyer, 'wallet/deposit', { ...input, amount: amount + 1 }, receiptKey, 409);
      const withdrawalKey = key();
      const withdrawn = await change(buyer, 'wallet/withdraw', input, withdrawalKey);
      assert.deepEqual(await change(buyer, 'wallet/withdraw', input, withdrawalKey), withdrawn);
      assert.equal((await get(buyer, 'wallet')).balances[currency], wallet[currency] || 0);
      assert.equal(gameBalance(currency), original);
      await change(buyer, 'wallet/deposit', { ...input, amount: original + 1 }, key(), 409);
      assert.equal(gameBalance(currency), original);
      assert.equal((await get(buyer, 'wallet')).balances[currency], wallet[currency] || 0);
    }

    await withLiveCharacter(seller, async () => {
      const itemId = swords[3];
      const fromWeb = { gameItemId: itemId, destination: 'game' };
      const receiptKey = key();
      const moved = await change(seller, 'inventory/transfer', fromWeb, receiptKey);
      assert.deepEqual(await change(seller, 'inventory/transfer', fromWeb, receiptKey), moved);
      assert.ok((await get(seller, 'inventory')).items.some((item) => item.gameItemId === itemId && item.source === 'game'));
      await change(seller, 'inventory/transfer', { ...fromWeb, destination: 'site' });
      const listing = await change(seller, 'listings', { gameItemId: itemId, priceComponents: [wc(1)] });
      await change(buyer, 'listings/' + listing.id + '/buy', { priceComponents: [wc(1)] });
      assert.ok((await get(buyer, 'inventory?webOnly=true')).items.some((item) => item.gameItemId === itemId));
    }, { server: process.env.MARKET_LOGIN_SELLER_SERVER });
  });
  if (process.env.MARKET_TEST_VAULT_NPC) {
    await withLiveCharacter(buyer, async () => {
      const before = await get(buyer, 'inventory');
      assert.equal(before.gameVaultAvailable, false);
      const moving = { gameItemId: swords[3], destination: 'game' };
      await change(buyer, 'inventory/transfer', moving, key(), 409);
      const current = await get(buyer, 'inventory?webOnly=true');
      assert.ok(current.items.some((item) => item.gameItemId === moving.gameItemId && item.source === 'site'));
      const input = { currency: 'zen', amount: 1, character: buyer.character };
      await change(buyer, 'wallet/deposit', input);
      await change(buyer, 'wallet/withdraw', input);
      console.log('Verified an open game vault blocks items and leaves online wallet transfers available.');
    }, { vaultNpc: Number(process.env.MARKET_TEST_VAULT_NPC) });
  }
  console.log('Verified online wallet round trips, receipt replays, vault movement and a purchase with both players connected.');
}

async function verify() {
  const status = await api('/api/market/status');
  assert.equal(status.connected, true);
  for (const feature of ['inventory', 'transfer', 'publish', 'cancel', 'buy', 'offer', 'wallet', 'deposit', 'withdraw', 'history', 'mixedCurrency', 'listingRules']) {
    assert.equal(status.capabilities[feature], true, `Missing capability: ${feature}`);
  }

  const existing = gameDatabase(`select count(*) from data."Account" where "LoginName" in (${sqlText(seller.name)}, ${sqlText(buyer.name)});`);
  assert.equal(existing, '0');
  gameDatabase(`BEGIN;
    ${[seller, buyer].map((account) => `
      INSERT INTO data."ItemStorage" ("Id","Money") VALUES (${uuid(account.inventory)},3000),(${uuid(account.vault)},0);
      INSERT INTO data."Account" SELECT (jsonb_populate_record(NULL::data."Account",
        to_jsonb(a) || jsonb_build_object('Id',${uuid(account.id)},'VaultId',${uuid(account.vault)},
          'LoginName',${sqlText(account.name)},'PasswordHash',${sqlText(passwordHash)},'SecurityCode','',
          'EMail',${sqlText(account.name + '@example.invalid')},'State',0,'IsTemplate',false,'IsBot',false,'WCoinC',1600)
      )).* FROM data."Account" a WHERE "LoginName"='gonzal0';
      INSERT INTO data."Character" SELECT (jsonb_populate_record(NULL::data."Character",
        to_jsonb(c) || jsonb_build_object('Id',gen_random_uuid(),'AccountId',${uuid(account.id)},'InventoryId',${uuid(account.inventory)},
          'Name',${sqlText(account.character)},'CharacterSlot',0,'IsStoreOpened',false)
      )).* FROM data."Character" c WHERE "Name"='Market';
    `).join('\n')}
    INSERT INTO data."StatAttribute" ("Id","CharacterId","DefinitionId","Value")
    SELECT gen_random_uuid(),"Id",'C1A6E0B2-7D44-4A18-9F30-5B8E2D61A001',30 FROM data."Character" WHERE "AccountId"=${uuid(buyer.id)};
    ${swords.map((id, slot) => `
      INSERT INTO data."Item" SELECT (jsonb_populate_record(NULL::data."Item",
          to_jsonb(i) || jsonb_build_object('Id',${uuid(id)},'ItemStorageId',${uuid(seller.vault)},'ItemSlot',${slot * 8})
        )).* FROM data."Item" i WHERE i."Id"='01a21d67-9177-7bc8-b753-4d61802c9ce5';
    `).join('\n')}
    COMMIT;`);

  try {
    for (const account of [seller, buyer]) {
      const login = await api('/api/auth/login', { method: 'POST', body: { username: account.name, password } });
      assert.ok(login.token, 'Missing authenticated CMS session');
      account.token = login.token;
      assert.deepEqual((await get(account, 'wallet')).characters, [account.character]);
    }
    const depositKey = key();
    const wcDeposit = { currency: 'wcoinc', amount: 60, character: buyer.character };
    const first = await change(buyer, 'wallet/deposit', wcDeposit, depositKey);
    assert.deepEqual(await change(buyer, 'wallet/deposit', wcDeposit, depositKey), first);
    await change(buyer, 'wallet/deposit', { currency: 'zen', amount: 1800, character: buyer.character });
    await change(buyer, 'wallet/deposit', { currency: 'bless', amount: 6, character: buyer.character });
    assert.deepEqual((await get(buyer, 'wallet')).balances, { wcoinc: 60, zen: 1800, bless: 6 });
    await change(buyer, 'wallet/withdraw', { currency: 'wcoinc', amount: 61, character: buyer.character }, key(), 409);
    assert.equal(gameDatabase(`select "WCoinC" from data."Account" where "Id"=${uuid(buyer.id)};`), '1540');

    assert.equal(gameDatabase("SELECT has_table_privilege('breda_web','breda_web.market_listing','UPDATE');"), 'f');
    assert.deepEqual(JSON.parse(gameDatabase(`SELECT jsonb_build_array(breda_web.market_tax('{"wcoinc":10}'),breda_web.market_tax('{"wcoinc":11}'));`)), [{}, { wcoinc: 2 }]);
    const listings = [];
    for (const id of swords.slice(0, 3)) {
      await change(seller, 'inventory/transfer', { gameItemId: id, destination: 'site' });
      await change(seller, 'listings', { gameItemId: id, price: 1, currency: 'jewels' }, key(), 400);
      const listing = await change(seller, 'listings', { gameItemId: id, priceComponents: mixed, acceptOffers: true, offerCurrencies: ['wcoinc','zen','jewels'] });
      listings.push(listing);
    }
    const webOnly = await get(seller, 'inventory?webOnly=true');
    assert.equal(webOnly.gameVaultAvailable, false);
    assert.ok(webOnly.items.every(({ source }) => source === 'site'));
    assert.equal((await get(seller, 'me')).listings.length, 3);
    assert.ok((await get(seller, 'inventory')).items.every(({ gameItemId }) => !swords.slice(0, 3).includes(gameItemId)));
    await change(seller, 'inventory/transfer', { gameItemId: swords[0], destination: 'game' }, key(), 409);
    gameDatabase(`
      UPDATE breda_web.market_listing SET item_json=item_json||'{"optionDetails":[{"type":"Excellent Option","attribute":"Maximum Health","value":1.04}],"qualities":["excellent"]}' WHERE id=${uuid(listings[0].id)};
      UPDATE breda_web.market_listing SET item_json=(item_json-'optionDetails')||'{"options":["Excellent Option · Armor Damage Decrease 0.04"],"qualities":["excellent"]}' WHERE id=${uuid(listings[1].id)};
      UPDATE breda_web.market_listing SET item_json=item_json||'{"optionDetails":[{"type":"Harmony Option","attribute":"Maximum Health","value":1.04}],"qualities":["excellent"]}' WHERE id=${uuid(listings[2].id)};
    `);
    const fixtureMatches = async (filter) => (await api('/api/market/listings?excellentOptions=' + filter)).items
      .filter(({ id }) => listings.some((listing) => listing.id === id)).map(({ id }) => id);
    assert.deepEqual(await fixtureMatches('max-life'), [listings[0].id]);
    assert.deepEqual(await fixtureMatches('damage-decrease'), [listings[1].id]);
    assert.deepEqual(await fixtureMatches('max-life,damage-decrease'), []);
    const capItems = [];
    for (const gameItemId of swords.slice(3)) {
      await change(seller, 'inventory/transfer', { gameItemId, destination: 'site' });
      capItems.push(await change(seller, 'listings', { gameItemId, priceComponents: mixed }, key(), capItems.length < 2 ? 200 : 409));
    }
    assert.equal((await get(seller, 'me')).listings.length, 5);
    const extraVault = (await get(seller, 'inventory')).items.find(({ gameItemId }) => gameItemId === swords[5]);
    assert.ok(extraVault && capItems.slice(0, 2).every(({ slot }) => slot !== extraVault.slot));
    for (const item of capItems.slice(0, 2)) await change(seller, 'listings/' + item.id, undefined, key(), 200, 'DELETE');
    await change(buyer, `listings/${listings[0].id}/offers`, { priceComponents: [wc(61)] }, key(), 409);
    const sendOffer = (listing, priceComponents = mixed) => change(buyer, `listings/${listing.id}/offers`, { priceComponents });
    const decide = (account, id, decision, receipt = key(), expectedStatus) =>
      change(account, `offers/${id}/decision`, { decision }, receipt, expectedStatus);
    const emptyNotices = await get(seller, 'notifications');
    assert.deepEqual(emptyNotices.items, []);
    await api('/api/market/notifications', { expectedStatus: 401 });
    await api('/api/market/audit/sales', { token: buyer.token, expectedStatus: 403 });
    const device = key();
    gameDatabase(`SELECT breda_web.market_register_push(${sqlText(seller.name)},${uuid(device)},'fixture-not-a-real-push-token');`);
    const firstOffer = await sendOffer(listings[0]);
    assert.equal((await get(buyer, 'wallet')).balances.wcoinc, 45);
    assert.equal((await get(seller, 'offers')).items[0].outgoing, false);
    assert.equal((await get(buyer, 'offers')).items[0].outgoing, true);
    const incoming = (await get(seller, 'offers')).items[0];
    assert.ok(!['username', 'seller', 'message', 'buyerId'].some((key) => key in incoming));
    const catalog = (await api('/api/market/listings?pageSize=60')).items.find((item) => item.id === listings[0].id);
    assert.ok(catalog && !['seller','account','gameItemId','slot'].some((key) => key in catalog));
    const byAccount = await api('/api/market/listings?q=' + seller.name);
    assert.equal(byAccount.items.length, 0);
    const notice = (await get(seller, 'notifications')).items[0];
    assert.equal(notice.type, 'offer_received');
    assert.equal(notice.read, false);
    assert.equal((await get(buyer, 'notifications')).unread, 0);
    await change(buyer, 'notifications/read', { id: notice.id });
    assert.equal((await get(seller, 'notifications')).items[0].read, false);
    await change(seller, 'notifications/read', { id: notice.id });
    assert.equal((await get(seller, 'notifications')).items[0].read, true);
    const queued = gameDatabase(`SELECT count(*) FROM breda_web.market_push_job WHERE installation=${uuid(device)} AND event_id=${Number(notice.id)};`);
    assert.equal(queued, '1');
    await decide(buyer, firstOffer.id, 'accept', key(), 409);
    assert.ok((await get(seller, 'offers')).items.some(({ id, status }) => id === firstOffer.id && status === 'pending'));
    await decide(seller, firstOffer.id, 'decline');
    assert.ok(!(await get(seller, 'offers')).items.some(({ id }) => id === firstOffer.id));
    const declinedEntry = (await get(seller, 'history')).items.find(({ offerId }) => offerId === firstOffer.id);
    assert.equal(declinedEntry.action, 'offer_declined');
    assert.deepEqual(declinedEntry.price, { wcoinc: 15, zen: 300, bless: 2 });
    assert.equal((await get(buyer, 'history')).items.find(({ offerId, action }) => offerId === firstOffer.id && action === 'declined').action, 'declined');
    assert.equal((await get(buyer, 'wallet')).balances.wcoinc, 60);
    await decide(buyer, (await sendOffer(listings[0])).id, 'withdraw');
    assert.equal((await get(buyer, 'wallet')).balances.wcoinc, 60);
    const accepted = await sendOffer(listings[0]);
    const acceptKey = key();
    const sold = await decide(seller, accepted.id, 'accept', acceptKey);
    assert.deepEqual(await decide(seller, accepted.id, 'accept', acceptKey), sold);
    assert.equal(sold.gameItemId, swords[0]);
    assert.ok(!(await get(seller, 'offers')).items.some(({ id }) => id === accepted.id));
    const acceptedSales = (await get(seller, 'history')).items.filter(({ listingId, action }) => listingId === listings[0].id && action === 'sold');
    assert.equal(acceptedSales.length, 1);
    assert.equal(acceptedSales[0].viaOffer, true);
    assert.equal((await get(buyer, 'inventory')).items.find(({ gameItemId }) => gameItemId === swords[0]).source, 'site');

    const refund = await sendOffer(listings[1], [wc(5)]);
    await change(seller, `listings/${listings[1].id}`, undefined, key(), 200, 'DELETE');
    assert.equal((await get(buyer, 'offers')).items.find(({ id }) => id === refund.id).status, 'refunded');
    assert.equal((await get(seller, 'inventory')).items.find(({ gameItemId }) => gameItemId === swords[1]).source, 'site');

    const buyKey = key();
    const bought = await change(buyer, `listings/${listings[2].id}/buy`, {}, buyKey);
    assert.deepEqual(await change(buyer, `listings/${listings[2].id}/buy`, {}, buyKey), bought);
    assert.equal(bought.gameItemId, swords[2]);
    assert.deepEqual((await get(seller, 'wallet')).balances, { wcoinc: 24, zen: 600, bless: 4 });
    for (const [currency, amount] of [['wcoinc', 24], ['zen', 600], ['bless', 4]]) {
      await change(seller, 'wallet/withdraw', { currency, amount, character: seller.character });
    }
    assert.equal(gameDatabase(`select "WCoinC" from data."Account" where "Id"=${uuid(seller.id)};`), '1624');
    assert.equal(gameDatabase(`select "Money" from data."ItemStorage" where "Id"=${uuid(seller.inventory)};`), '3600');
    assert.equal(gameDatabase(`select sa."Value" from data."StatAttribute" sa join data."Character" c on c."Id"=sa."CharacterId" where c."AccountId"=${uuid(seller.id)} and sa."DefinitionId"='C1A6E0B2-7D44-4A18-9F30-5B8E2D61A001';`), '4');
    await change(buyer, 'inventory/transfer', { gameItemId: swords[0], destination: 'game' });
    assert.equal((await get(buyer, 'inventory')).items.find(({ gameItemId }) => gameItemId === swords[0]).source, 'game');
    assert.ok((await get(seller, 'history')).items.some(({ action }) => action === 'sold'));
    assert.ok((await get(buyer, 'history')).items.some(({ action }) => action === 'bought'));
    const extra = [];
    for (const gameItemId of swords.slice(3)) {
      extra.push(await change(seller, 'listings', { gameItemId, priceComponents: mixed, acceptOffers: true, offerCurrencies: ['wcoinc','zen','jewels'] }));
    }
    const listingsFor = (id, action) => 'listings/' + id + '/' + action;
    const expired = extra[0];
    const expiringItem = swords[3];
    const earlySlot = expired.slot;
    const offer = await sendOffer(expired, [wc(1)]);
    const extendKey = key();
    await change(buyer, listingsFor(expired.id, 'extend'), {}, key(), 409);
    const extended = await change(seller, listingsFor(expired.id, 'extend'), {}, extendKey);
    assert.ok(Date.parse(extended.expiresAt) > Date.parse(expired.expiresAt));
    assert.ok(Math.abs(Date.parse(extended.expiresAt) - Date.now() - 72 * 3600_000) < 10_000);
    assert.deepEqual(await change(seller, listingsFor(expired.id, 'extend'), {}, extendKey), extended);
    gameDatabase("UPDATE breda_web.market_listing SET expires_at=now()-interval '1 second' WHERE id=" + uuid(expired.id) + ";");
    const [own, publicMarket, buyerOffers] = await Promise.all([get(seller, 'me'), api('/api/market/listings?pageSize=60'), get(buyer, 'offers')]);
    assert.ok(!own.listings.some(({ id }) => id === expired.id));
    assert.ok(own.expiredListings.some(({ id }) => id === expired.id));
    assert.ok(!publicMarket.items.some(({ id }) => id === expired.id));
    assert.equal(buyerOffers.items.find(({ id }) => id === offer.id).status, 'refunded');
    assert.equal((await get(seller, 'inventory')).items.find(({ gameItemId }) => gameItemId === expiringItem).slot, earlySlot);
    await change(seller, listingsFor(expired.id, 'extend'), {}, key(), 409);

    await change(buyer, 'wallet/deposit', { currency: 'wcoinc', amount: 1200, character: buyer.character });
    await change(buyer, 'wallet/deposit', { currency: 'bless', amount: 20, character: buyer.character });
    const taxedPrice = [wc(1000), zen(300), bless(8)];
    const sale = extra[1];
    await change(buyer, listingsFor(sale.id, 'price'), { priceComponents: taxedPrice }, key(), 409);
    const edited = await change(seller, listingsFor(sale.id, 'price'), { priceComponents: taxedPrice });
    assert.deepEqual(edited.priceComponents, taxedPrice);
    assert.equal(edited.expiresAt, sale.expiresAt);
    await change(buyer, listingsFor(sale.id, 'buy'), { priceComponents: mixed }, key(), 409);
    await change(buyer, listingsFor(sale.id, 'buy'), {}, key(), 409);
    await change(buyer, listingsFor(sale.id, 'buy'), { priceComponents: taxedPrice });
    assert.deepEqual((await get(buyer, 'wallet')).balances, { wcoinc: 230, zen: 900, bless: 14 });
    assert.deepEqual((await get(seller, 'wallet')).balances, { wcoinc: 800, zen: 300, bless: 7 });
    const taxedOffer = await sendOffer(extra[2], [wc(100), bless(7)]);
    await decide(seller, taxedOffer.id, 'accept');
    assert.deepEqual((await get(seller, 'wallet')).balances, { wcoinc: 880, zen: 300, bless: 13 });
    const soldEntry = (await get(seller, 'history')).items.find((entry) => entry.listingId === sale.id);
    assert.deepEqual(soldEntry.tax, { wcoinc: 200, bless: 1 });
    assert.deepEqual(soldEntry.net, { wcoinc: 800, bless: 7, zen: 300 });
    const testPrice = sqlText(JSON.stringify({ wcoinc: 101, zen: 200, bless: 2, soul: 3, chaos: 7, life: 8, creation: 10 }));
    assert.deepEqual(JSON.parse(gameDatabase('SELECT breda_web.market_tax(' + testPrice + '::jsonb);')), { wcoinc: 20, soul: 1, chaos: 1, life: 1, creation: 2 });
    const sellerFeed = await get(seller, 'notifications');
    for (const event of ['offer_received','sold','expired']) assert.ok(sellerFeed.items.some(({ type }) => type === event), event);
    assert.ok(!sellerFeed.items.some((notice) => /seller|buyer|username/i.test(Object.keys(notice).join(','))));
    assert.deepEqual((await get(buyer, 'notifications')).items, []);
    await change(seller, 'notifications/read', { id: null });
    assert.equal((await get(seller, 'notifications')).unread, 0);
    if (process.env.MARKET_TEST_ADMIN_NAME) {
      const adminAudit = await api('/api/market/audit/sales?currency=bless&minimum=4', { token: seller.token });
      const audited = adminAudit.items.find((item) => item.listingId === sale.id);
      assert.equal(audited.buyer, buyer.name);
      assert.equal(audited.seller, seller.name);
      assert.equal(audited.gross.bless, 8);
      assert.equal(audited.tax.bless, 1);
      assert.equal(audited.net.bless, 7);
      assert.equal(adminAudit.spending.find((entry) => entry.buyer === buyer.name).amount, '19');
    }
    if (process.env.MARKET_LOGIN_PROBE) await verifyLiveTransfers();
    console.log('Verified private notifications, read state, anonymous catalog/offers, outbox, and protected trade audit.');
    console.log('Verified expiry, refund, reserved vault slots, extension, price edits, quote validation, and tax settlement.');
    console.log('CMS/local game API verified: deposit, mixed escrow, authorize, decline, withdraw offer, accept, retry, cancel and refund, buy, delivery, withdrawal and history.');
  } finally {
    gameDatabase(`BEGIN;
      DELETE FROM breda_web.market_push_device WHERE account_id IN (${accountIds});
      DELETE FROM breda_web.market_trade_audit WHERE item_id IN (${swordIds});
      DELETE FROM breda_web.market_request WHERE account_id IN (${accountIds});
      DELETE FROM breda_web.market_event WHERE account_id IN (${accountIds});
      DELETE FROM breda_web.market_balance WHERE account_id IN (${accountIds});
      DELETE FROM breda_web.market_offer WHERE buyer_id IN (${accountIds});
      DELETE FROM breda_web.market_listing WHERE item_id IN (${swordIds});
      DELETE FROM data."Item" WHERE "Id" IN (${swordIds});
      DELETE FROM data."StatAttribute" WHERE "CharacterId" IN (SELECT "Id" FROM data."Character" WHERE "AccountId" IN (${accountIds}));
      DELETE FROM data."Character" WHERE "AccountId" IN (${accountIds});
      DELETE FROM data."Account" WHERE "Id" IN (${accountIds});
      DELETE FROM data."ItemStorage" WHERE "Id" IN (${storageIds});
      COMMIT;`);
  }
}

verify().catch((error) => {
  console.error(error.message);
  if (error.stderr) console.error(String(error.stderr));
  process.exitCode = 1;
});
