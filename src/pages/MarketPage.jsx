import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  FaAndroid,
  FaBoxOpen,
  FaArrowLeft,
  FaArrowRight,
  FaChevronDown,
  FaClock,
  FaCoins,
  FaEdit,
  FaTrashAlt,
  FaExchangeAlt,
  FaHeart,
  FaHistory,
  FaList,
  FaMinus,
  FaPlus,
  FaSearch,
  FaShieldAlt,
  FaStore,
  FaSyncAlt,
  FaTh,
  FaTimes,
  FaWallet,
} from 'react-icons/fa';
import { useTranslation } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import {
  buyMarketListing,
  cancelMarketListing,
  editMarketListingPrice,
  extendMarketListing,
  decideMarketOffer,
  fetchMarketHistory,
  fetchMarketInventory,
  fetchMarketListings,
  fetchMarketOffers,
  fetchMarketStatus,
  transferMarketInventory,
  fetchMarketWallet,
  fetchMyMarket,
  makeMarketOffer,
  publishMarketListing,
  depositMarketBalance,
  withdrawMarketBalance,
} from '../services/api';
import { excellentFilters, excellentOptionKeys } from '../../shared/marketExcellentOptions';
import './MarketPage.scss';

const MARKET_APK_URL = import.meta.env.VITE_MARKET_APK_URL || '/downloads/MarketBreda.apk';

const SAMPLE_LISTINGS = [
  { id: 1, itemType: '0-22', name: 'Bone Blade', category: 'weapon', className: 'Dark Knight', level: '+13', options: 'Excellent · Skill · Luck', price: 85000000, currency: 'Zen', age: 'hace 4 min', mark: '13', tone: 'steel', qualities: ['excellent', 'skill', 'luck'] },
  { id: 2, itemType: '8-21', name: 'Great Dragon Armor', category: 'armor', className: 'Dark Knight', level: '+13', options: 'Excellent · Luck · 4 opciones', price: 320, currency: 'WCoinC', age: 'hace 12 min', mark: 'GD', tone: 'crimson', qualities: ['excellent', 'luck'] },
  { id: 3, itemType: '12-4', name: 'Wings of Soul', category: 'wings', className: 'Dark Wizard', level: '+11', options: 'Luck · Ignore · 7%', price: 14, currency: 'Jewel', jewelCosts: [{ name: 'Bless', amount: 8 }, { name: 'Soul', amount: 6 }], age: 'hace 20 min', mark: 'III', tone: 'azure', qualities: ['socket', 'luck'], offerCurrencies: ['wcoinc', 'jewels'] },
  { id: 4, name: 'Excellent Ring of Earth', category: 'accessory', className: 'Todos', level: '+0', options: 'Vida máxima · Reflejo · Zen', price: 12500000, currency: 'Zen', age: 'hace 31 min', mark: 'R', tone: 'violet', qualities: ['excellent'], baseScore: 25, gearScore: 90, stats: ['Durabilidad: 65/65', 'Resistencia a tierra: 1', 'Nivel mínimo requerido: 0', 'Reducción de habilidad elemental de tierra: +0%', 'Invulnerabilidad a tierra: +0%', 'Recuperación automática de HP: 2%'], itemOptions: ['[Normal] Aumenta la vida máxima 1%', '[Raro] Refleja el daño 3%', '[Raro] Aumenta la caída de Zen 15%'] },
  { id: 5, itemType: '5-10', name: 'Divine Staff of Archangel', category: 'weapon', className: 'Dark Wizard', level: '+13', options: 'Excellent · Skill · Luck', price: 240, currency: 'WCoinC', age: 'hace 48 min', mark: '+13', tone: 'gold', qualities: ['excellent', 'skill', 'luck'] },
  { id: 6, itemType: '10-22', name: 'Dark Soul Gloves', category: 'gloves', className: 'Dark Wizard', level: '+12', options: 'Excellent · Luck · 3 opciones', price: 9500000, currency: 'Zen', age: 'hace 1 h', mark: '+12', tone: 'violet', qualities: ['excellent', 'ancient'] },
  { id: 7, name: 'Dinorant', category: 'pet', className: 'Todos', level: '+0', options: 'Skill · Intercambiable', price: 6, currency: 'Jewel', age: 'hace 2 h', mark: 'D', tone: 'amber' },
  { id: 8, itemType: '13-0', name: 'Guardian Angel', category: 'pet', className: 'Todos', level: '+0', options: 'Pet · 255 de vida', price: 4200000, currency: 'Zen', age: 'hace 2 h', mark: 'GA', tone: 'azure' },
  { id: 9, name: 'Dark Phoenix Shield', category: 'armor', className: 'Dark Knight', level: '+13', options: 'Excellent · Luck · 4 opciones', price: 175, currency: 'WCoinC', age: 'hace 3 h', mark: '+13', tone: 'crimson', qualities: ['excellent'] },
  { id: 10, itemType: '12-15', name: 'Jewel of Chaos', category: 'jewel', className: 'Todos', level: 'x30', options: 'Paquete de joyas', price: 3, currency: 'WCoinC', age: 'hace 3 h', mark: '30', tone: 'azure' },
  { id: 11, name: 'Scale Shield', category: 'armor', className: 'Dark Knight', level: '+ luck', options: 'Excellent · Reflect · 4%', price: 7800000, currency: 'Zen', age: 'hace 4 h', mark: 'S', tone: 'steel', qualities: ['excellent'] },
  { id: 12, itemType: '12-1', name: 'Wings of Heaven', category: 'wings', className: 'Fairy Elf', level: '+13', options: 'Luck · Ignore · 7%', price: 185, currency: 'WCoinC', age: 'hace 5 h', mark: 'III', tone: 'azure', qualities: ['socket'] },
];

// Sample-vault footprints and itemType values are taken from the Season 6 client item tables.
const SAMPLE_VAULT_INVENTORY = [
  { gameItemId: 'preview-market-item-1', itemType: '0-22', name: 'Bone Blade +13', character: 'Dark Knight', source: 'game', slot: 1, width: 1, height: 4, icon: '⚔️' },
  { gameItemId: 'preview-market-item-2', itemType: '7-21', name: 'Great Dragon Helm +9', character: 'Dark Knight', source: 'game', slot: 4, width: 2, height: 2, icon: '🪖' },
  { gameItemId: 'preview-market-item-3', itemType: '12-4', name: 'Wings of Soul +11', character: 'Dark Wizard', source: 'game', slot: 20, width: 5, height: 3, icon: '🪽' },
  { gameItemId: 'preview-market-item-4', itemType: '13-22', name: 'Ring of Earth', character: 'Fairy Elf', source: 'site', slot: 39, width: 1, height: 1, icon: '💍' },
  { gameItemId: 'preview-market-item-5', name: 'Crystal Staff +12', character: 'Dark Wizard', source: 'game', slot: 49, width: 2, height: 4, icon: '🪄' },
];

const CATEGORY_ICONS = {
  all: FaTh,
  bladeSword: '/assets/market-icons/blades-swords.svg',
  bowCrossbow: '/assets/market-icons/bows-crossbows.svg',
  staffStick: '/assets/market-icons/staves-sticks.svg',
  scepter: '/assets/market-icons/scepters.png',
  shieldBook: '/assets/market-icons/shields-books.svg',
  helm: '/assets/market-icons/helms.svg',
  armor: '/assets/market-icons/armor.svg',
  pants: '/assets/market-icons/pants.svg',
  gloves: '/assets/market-icons/gloves.svg',
  boots: '/assets/market-icons/boots.svg',
  wings: '/assets/market-icons/wings.svg',
  jewel: '/assets/market-icons/jewels.svg',
  pet: '/assets/market-icons/pets.png',
  accessory: '/assets/market-icons/accessories.svg',
};
const ITEM_ART = {
  sword: '/assets/market-icons/blades-swords.svg',
  bow: '/assets/market-icons/bows-crossbows.svg',
  staff: '/assets/market-icons/staves-sticks.svg',
  scepter: '/assets/market-icons/scepters.png',
  shield: '/assets/market-icons/shields-books.svg',
  helm: '/assets/market-icons/helms.svg',
  armor: '/assets/market-icons/armor.svg',
  pants: '/assets/market-icons/pants.svg',
  gloves: '/assets/market-icons/gloves.svg',
  boots: '/assets/market-icons/boots.svg',
  wings: '/assets/market-icons/wings.svg',
  jewel: '/assets/market-icons/jewels.svg',
  pet: '/assets/market-icons/pets.png',
  accessory: '/assets/market-icons/accessories.svg',
};
function itemArtFallbackPath(item) {
  const name = `${item.category || ''} ${item.subcategory || ''} ${item.name || ''}`.toLowerCase();
  if (name.includes('wing')) return ITEM_ART.wings;
  if (name.includes('jewel')) return ITEM_ART.jewel;
  if (name.includes('pet') || name.includes('dinorant') || name.includes('angel')) return ITEM_ART.pet;
  if (name.includes('glove')) return ITEM_ART.gloves;
  if (name.includes('boot')) return ITEM_ART.boots;
  if (name.includes('helm')) return ITEM_ART.helm;
  if (name.includes('pant')) return ITEM_ART.pants;
  if (name.includes('shield') || name.includes('book')) return ITEM_ART.shield;
  if (name.includes('bow') || name.includes('crossbow')) return ITEM_ART.bow;
  if (name.includes('staff') || name.includes('stick')) return ITEM_ART.staff;
  if (name.includes('scepter')) return ITEM_ART.scepter;
  if (name.includes('sword') || name.includes('blade')) return ITEM_ART.sword;
  if (name.includes('armor')) return ITEM_ART.armor;
  return ITEM_ART[item.category] || ITEM_ART.accessory;
}
function itemArtPath(item) {
  if (item.icon) return item.icon;
  const group = Number(item.group);
  const number = Number(item.number);
  if (Number.isInteger(group) && group >= 0 && Number.isInteger(number) && number >= 0) {
    return `https://dreamassets.fra1.cdn.digitaloceanspaces.com/items_seasons/6expand/${group}/${number}.webp`;
  }
  return itemArtFallbackPath(item);
}
function ItemArtImage({ item, ...props }) {
  const [failed, setFailed] = useState(false);
  const source = failed ? itemArtFallbackPath(item) : itemArtPath(item);
  const fallback = itemArtFallbackPath(item);
  return <img {...props} src={source} onError={() => { if (source !== fallback) setFailed(true); }} />;
}
function ItemFacts({ item }) {
  const stats = Array.isArray(item.stats) ? item.stats : [];
  const options = Array.isArray(item.itemOptions) ? item.itemOptions : [];
  if (!stats.length && !options.length && item.baseScore == null && item.gearScore == null) return null;
  return <div className="market-item-facts">
    {(item.baseScore != null || item.gearScore != null) && <div className="market-item-facts__scores"><span>Puntaje base <strong>{item.baseScore ?? '—'}</strong></span><span>Puntaje de equipo <strong>{item.gearScore ?? '—'}</strong></span></div>}
    {stats.map((stat) => <p key={stat}>{stat}</p>)}
    {options.map((option) => <p className="market-item-facts__option" key={option}>{option}</p>)}
  </div>;
}
const CATEGORY_GROUPS = [
  { id: 'armor', categories: ['helm', 'armor', 'pants', 'gloves', 'boots'] },
  { id: 'weapons', categories: ['bladeSword', 'bowCrossbow', 'staffStick', 'scepter', 'shieldBook'] },
  { id: 'other', categories: ['accessory', 'wings', 'jewel', 'pet'] },
];
const CLASS_FILTERS = [
  { label: 'Dark Knight', image: '/assets/characters/Dark_Knight.png' },
  { label: 'Dark Wizard', image: '/assets/characters/Dark_Wizard.png' },
  { label: 'Fairy Elf', image: '/assets/characters/Elf.png' },
  { label: 'Magic Gladiator', image: '/assets/characters/Magic_Gladiator.png' },
  { label: 'Dark Lord', image: '/assets/characters/Dark_Lord.png' },
  { label: 'Summoner', image: '/assets/characters/Summoner.png' },
  { label: 'Rage Fighter', image: '/assets/characters/Rage_Fighter.png' },
];
const PRICE_COMPONENTS = [
  { key: 'zen', currency: 'zen', denomination: null, name: 'Zen' },
  { key: 'wcoinc', currency: 'wcoinc', denomination: null, name: 'WC' },
  { key: 'bless', currency: 'jewels', denomination: 'Bless', name: 'Bless' },
  { key: 'soul', currency: 'jewels', denomination: 'Soul', name: 'Soul' },
  { key: 'life', currency: 'jewels', denomination: 'Life', name: 'Life' },
  { key: 'chaos', currency: 'jewels', denomination: 'Chaos', name: 'Chaos' },
  { key: 'creation', currency: 'jewels', denomination: 'Creation', name: 'Creation' },
];
const EMPTY_PRICE_PARTS = Object.freeze({ zen: '', wcoinc: '', bless: '', soul: '', life: '', chaos: '', creation: '' });
const TABS = [
  { id: 'market', icon: FaStore, key: 'market.tabMarket' },
  { id: 'my', icon: FaBoxOpen, key: 'market.tabMine' },
  { id: 'offers', icon: FaExchangeAlt, key: 'market.tabOffers' },
  { id: 'wallet', icon: FaWallet, key: 'market.tabWallet' },
  { id: 'history', icon: FaHistory, key: 'market.tabHistory' },
];

function currencyKey(currency) {
  const value = String(currency).toLowerCase();
  if (value === 'zen') return 'zen';
  if (['wcoinc', 'wc', 'dc', 'dreamcoin', 'dreamcoins'].includes(value)) return 'wcoinc';
  return 'jewels';
}

function getListingPriceParts(listing) {
  if (Array.isArray(listing.priceComponents) && listing.priceComponents.length) {
    return listing.priceComponents.map((part) => {
      const denomination = part.denomination || part.type || null;
      const rawKey = String(denomination || part.currency).toLowerCase();
      const key = JEWEL_ICON_NAMES.has(rawKey) ? rawKey : currencyKey(part.currency);
      const component = PRICE_COMPONENTS.find((entry) => entry.key === key);
      return { currency: component?.currency || part.currency, name: component?.name || denomination || (key === 'jewels' ? 'Joyas' : key === 'wcoinc' ? 'WC' : 'Zen'), amount: part.amount };
    });
  }
  if (isJewelCurrency(listing.currency) && Array.isArray(listing.jewelCosts) && listing.jewelCosts.length) {
    return listing.jewelCosts.map((part) => ({ currency: 'jewels', name: part.name, amount: part.amount }));
  }
  const key = currencyKey(listing.currency);
  return [{ currency: key, name: key === 'jewels' ? 'Joyas' : PRICE_COMPONENTS.find((part) => part.key === key)?.name || 'Zen', amount: listing.price }];
}

function buildPriceComponents(amounts, allowedCurrencies = ['zen', 'wcoinc', 'jewels']) {
  return PRICE_COMPONENTS
    .filter(({ key, currency }) => allowedCurrencies.includes(currency) && Number(amounts[key]) > 0)
    .map(({ key, currency, denomination }) => ({ currency, ...(denomination ? { denomination } : {}), amount: Number(amounts[key]) }));
}

function allowedOfferCurrencies(listing) {
  const source = Array.isArray(listing.offerCurrencies) && listing.offerCurrencies.length
    ? listing.offerCurrencies
    : ['zen', 'wcoinc', 'jewels'];
  return [...new Set(source.map(currencyKey))];
}

function displayPrice(listing) {
  return getListingPriceParts(listing)
    .map((part) => `${Number(part.amount).toLocaleString('es-AR')} ${part.name}`)
    .join(' + ');
}

function displayMarketBalance(balance) {
  return PRICE_COMPONENTS.filter(({ key }) => balance?.[key] > 0)
    .map(({ key, name }) => `${Number(balance[key]).toLocaleString('es-AR')} ${name}`).join(' + ');
}

function isJewelCurrency(currency) {
  return ['jewel', 'jewels'].includes(String(currency).toLowerCase());
}

const WEAPON_CATEGORY_KEYS = new Map(CATEGORY_GROUPS.find(({ id }) => id === 'weapons').categories
  .map((key) => [key.toLowerCase(), key]));

function getListingCategory(item) {
  const category = String(item.category || '').toLowerCase();
  const knownWeapon = WEAPON_CATEGORY_KEYS.get(category);
  if (knownWeapon) return knownWeapon;
  const itemName = `${item.name || ''} ${item.type || ''} ${item.subCategory || ''} ${item.weaponType || ''}`.toLowerCase();
  if (/\b(shields?|books?|orbs?)\b/.test(itemName)) return 'shieldBook';
  if (['weapon', 'weapons', 'sword', 'blade', 'axe', 'mace', 'spear', 'bow', 'crossbow', 'staff', 'stick', 'wand', 'scepter', 'sceptre', 'shield', 'book', 'orb'].includes(category)) {
    if (['shield', 'book', 'orb'].includes(category)) return 'shieldBook';
    if (/\b(bow|crossbow)\b/.test(itemName) || ['bow', 'crossbow'].includes(category)) return 'bowCrossbow';
    if (/\b(staff|staves|stick|sticks|wand)\b/.test(itemName) || ['staff', 'stick', 'wand'].includes(category)) return 'staffStick';
    if (/\b(scepter|sceptre)\b/.test(itemName) || ['scepter', 'sceptre'].includes(category)) return 'scepter';
    return 'bladeSword';
  }
  if (['helm', 'helmet', 'helmets', 'head'].includes(category)) return 'helm';
  if (['glove', 'gloves', 'hands'].includes(category)) return 'gloves';
  if (['boot', 'boots', 'shoes'].includes(category)) return 'boots';
  if (['pant', 'pants', 'legs'].includes(category)) return 'pants';
  if (['armor', 'armour', 'body'].includes(category)) {
    if (/\b(helm|helmet)\b/.test(itemName)) return 'helm';
    if (/\b(glove|gloves)\b/.test(itemName)) return 'gloves';
    if (/\b(boot|boots)\b/.test(itemName)) return 'boots';
    if (/\b(pant|pants)\b/.test(itemName)) return 'pants';
    return 'armor';
  }
  return category;
}

function readSavedFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem('mubreda-market-favorites') || '[]');
    return Array.isArray(saved) ? saved.filter((id) => Number.isInteger(id)) : [];
  } catch {
    return [];
  }
}

const JEWEL_ICON_NAMES = new Set(['bless', 'soul', 'chaos', 'life', 'creation']);

function CurrencyIcon({ currency, denomination }) {
  const jewel = String(denomination || currency).toLowerCase();
  if (JEWEL_ICON_NAMES.has(jewel)) {
    return <img className="market-currency__icon market-currency__icon--jewel" src={`/assets/market-icons/${jewel}.png`} alt="" aria-hidden="true" />;
  }
  if (String(currency).toLowerCase() === 'zen') return <FaCoins aria-hidden="true" />;
  if (isJewelCurrency(currency)) return <img className="market-currency__icon" src="/assets/market-icons/jewels.svg" alt="" aria-hidden="true" />;
  return <span className="market-currency__wcoin" aria-hidden="true">WC</span>;
}

function CurrencyBasket({ value, onChange, allowedCurrencies, t }) {
  const components = PRICE_COMPONENTS.filter((part) => allowedCurrencies.includes(part.currency));
  return (
    <div className="market-price-basket">
      {components.map((part) => (
        <label className="market-price-basket__field" key={part.key}>
          <span><CurrencyIcon currency={part.currency} denomination={part.denomination || part.name} />{part.currency === 'wcoinc' ? t('market.credits') : part.name}</span>
          <div className="market-amount-control"><button type="button" aria-label={`Restar ${part.name}`} onClick={() => onChange((current) => ({ ...current, [part.key]: String(Math.max(0, Number(current[part.key] || 0) - 1) || '') }))}><FaMinus /></button><input type="text" inputMode="numeric" pattern="[0-9]*" placeholder="0" value={value[part.key] || ''} onChange={(event) => onChange((current) => ({ ...current, [part.key]: event.target.value.replace(/[^0-9]/g, '') }))} /><button type="button" aria-label={`Sumar ${part.name}`} onClick={() => onChange((current) => ({ ...current, [part.key]: String(Number(current[part.key] || 0) + 1) }))}><FaPlus /></button></div>
        </label>
      ))}
    </div>
  );
}

function MarketTaxPreview({ price, t }) {
  return (
    <section className="market-tax-preview" aria-label={t('market.taxTitle')}>
      <header className="market-tax-preview__intro">
        <strong>{t('market.taxNetTitle')}</strong>
        <p>{t('market.taxRules')}</p>
      </header>
      {!price.length && <p className="market-tax-preview__empty">{t('market.taxEmpty')}</p>}
      {price.length > 0 && <div className="market-tax-preview__row"><strong>{t('market.currency')}</strong><strong>{t('market.gross')}</strong><strong>{t('market.taxTitle')}</strong><strong>{t('market.net')}</strong></div>}
      {price.map(({ currency, denomination, amount }) => {
        const tax = currency === 'wcoinc' && amount > 10 ? Math.floor(amount / 5)
          : currency === 'jewels' && amount > 2 ? Math.max(1, Math.floor(amount / 5)) : 0;
        return <div className="market-tax-preview__row" key={denomination || currency}>
          <span><CurrencyIcon currency={currency} denomination={denomination} />{denomination || (currency === 'wcoinc' ? 'WC' : 'Zen')}</span>
          <span>{amount.toLocaleString()}</span><span>{tax ? `−${tax.toLocaleString()}` : '—'}</span><strong>{(amount - tax).toLocaleString()}</strong>
        </div>;
      })}
    </section>
  );
}

function calculateVaultPlacements(items) {
  const columns = 8;
  const rows = 15;
  const occupied = Array.from({ length: rows }, () => Array(columns).fill(false));
  const starts = [1, 4, 20, 39, 49];
  const placements = [];
  const canPlace = (slot, width, height) => {
    if (!Number.isInteger(slot) || slot < 0) return false;
    const row = Math.floor(slot / columns);
    const column = slot % columns;
    if (column + width > columns || row + height > rows) return false;
    for (let y = row; y < row + height; y += 1) {
      for (let x = column; x < column + width; x += 1) {
        if (occupied[y][x]) return false;
      }
    }
    return true;
  };

  items.forEach((item, index) => {
    const requestedWidth = Number(item.width ?? item.sizeX ?? item.footprint?.width ?? 1);
    const requestedHeight = Number(item.height ?? item.sizeY ?? item.footprint?.height ?? 1);
    const width = Math.max(1, Math.min(columns, Number.isFinite(requestedWidth) ? Math.trunc(requestedWidth) : 1));
    const height = Math.max(1, Math.min(rows, Number.isFinite(requestedHeight) ? Math.trunc(requestedHeight) : 1));
    const requestedSlot = Number(item.slot ?? starts[index] ?? (index * 7) % (columns * rows));
    let slot = canPlace(requestedSlot, width, height) ? requestedSlot : -1;

    if (slot < 0) {
      for (let candidate = 0; candidate < columns * rows; candidate += 1) {
        if (canPlace(candidate, width, height)) {
          slot = candidate;
          break;
        }
      }
    }
    if (slot < 0) return;

    const row = Math.floor(slot / columns);
    const column = slot % columns;
    for (let y = row; y < row + height; y += 1) {
      for (let x = column; x < column + width; x += 1) occupied[y][x] = true;
    }
    placements.push({ item, slot, width, height });
  });
  return placements;
}

const VAULT_REQUIREMENT_LABELS = {
  Level: 'Minimum level required',
  'Total Strength': 'Strength required',
  'Total Agility': 'Agility required',
  'Total Energy': 'Energy required',
  'Total Vitality': 'Vitality required',
  'Total Leadership': 'Command required',
};

const VAULT_OPTION_LABELS = {
  'Excellent Damage Chance': 'Excellent damage rate',
  'Armor Damage Decrease': 'Damage decrease',
  'Damage Reflection': 'Reflect damage',
  'Defense Ignore Chance': 'Ignore opponent defense',
  'Physical Base Damage Increase': 'Increase damage',
  'Wizardry Base Damage Increase': 'Increase wizardry damage',
  'Money Drop Amount Rate': 'Increase Zen drop',
  'Defense Rate (PvM)': 'Increase defense rate (PvM)',
  'Maximum Health': 'Increase maximum life',
  'Maximum Mana': 'Increase maximum mana',
  'Attack Speed Any': 'Increase attack and wizardry speed',
  'Base Defense': 'Additional defense',
  'Physical Base Damage (min and max)': 'Additional damage',
};

const VAULT_FRACTIONAL_OPTIONS = new Set([
  'Excellent Damage Chance', 'Armor Damage Decrease', 'Damage Reflection', 'Defense Ignore Chance',
]);

function vaultOptionRank(type = '') {
  if (/^Luck\b/i.test(type)) return 0;
  if (type === 'Option') return 1;
  if (type === 'Excellent Option') return 2;
  return 3;
}

function displayOptionValue(value) {
  return Number(value.toFixed(2));
}

function formatVaultOption(option) {
  const { type, attribute, value, aggregate, relatedAttribute, relatedOperator, relatedOperand } = option;
  if (/^Luck\b/i.test(type) && attribute === 'Critical Damage Chance' && value != null) {
    return `Luck (critical damage rate +${displayOptionValue(value * 100)}%)`;
  }
  if (!attribute) return type;

  if (attribute === 'Health recover after Monster kill, multiplier of max health' ||
      attribute === 'Mana recover after Monster kill, multiplier of max mana') {
    const resource = attribute.startsWith('Health') ? 'life' : 'mana';
    const amount = value === 0.125 ? `max ${resource}/8` : `${displayOptionValue(value * 100)}% of max ${resource}`;
    return `Recover ${amount} after killing a monster`;
  }

  const label = VAULT_OPTION_LABELS[attribute] || attribute;
  if (relatedAttribute && relatedOperand != null) {
    if (relatedAttribute === 'Total Level' && relatedOperator === 'Multiply' && relatedOperand > 0) {
      const divisor = Math.round(1 / relatedOperand);
      const levelBonus = divisor > 0 && Math.abs(relatedOperand - 1 / divisor) < 0.000001
        ? `level/${divisor}` : `level × ${displayOptionValue(relatedOperand)}`;
      return `${attribute === 'Physical Base Damage (min and max)' ? 'Increase damage' : label} +${levelBonus}`;
    }
    return `${label} · ${relatedAttribute} (${relatedOperator} ${relatedOperand})`;
  }

  if (value == null) return label;
  const isMultiplier = aggregate === 'Multiplicate';
  const isPercentage = isMultiplier || VAULT_FRACTIONAL_OPTIONS.has(attribute);
  const amount = displayOptionValue(isMultiplier ? (value - 1) * 100 : isPercentage ? value * 100 : value);
  return `${label} ${amount >= 0 ? '+' : ''}${amount}${isPercentage ? '%' : ''}`;
}

function vaultOptionLines(item) {
  if (!item.optionDetails?.length) return Array.isArray(item.options) ? item.options : [];

  const lines = [...item.optionDetails]
    .sort((a, b) => {
      const rank = vaultOptionRank(a.type) - vaultOptionRank(b.type);
      return rank || (a.type === 'Excellent Option' && b.type === 'Excellent Option' ? b.number - a.number : 0);
    })
    .map(formatVaultOption)
    .filter(Boolean);
  if (item.soulLuckBonus > 0 && item.optionDetails.some((option) => vaultOptionRank(option.type) === 0)) {
    lines.unshift(`Luck (success rate of Jewel of Soul +${item.soulLuckBonus}%)`);
  }
  return lines;
}

function listingOptionLines(item) {
  if (item.optionDetails?.length) return vaultOptionLines(item);
  const options = Array.isArray(item.options) ? item.options : String(item.options || '').split(' · ').filter(Boolean);

  // Older listings contain display strings rather than structured option data.
  return options.map((option) => {
    const match = /^(.+?) · (.+?) (-?\d+(?:\.\d+)?)(%?)$/.exec(option);
    if (!match) return { type: option, label: option };
    const [, type, attribute, number, suffix] = match;
    const value = Number(number);
    const label = type === 'Excellent Option' && attribute === 'Physical Base Damage (min and max)' && value === 0
      ? 'Increase damage by level'
      : formatVaultOption({ type, attribute, value, aggregate: suffix ? 'Multiplicate' : 'AddRaw' });
    return { type, label };
  }).sort((a, b) => vaultOptionRank(a.type) - vaultOptionRank(b.type)).map(({ label }) => label);
}

const LISTING_OPTION_BADGES = [
  [/^Luck\b.*$/i, 'LUCK', 'luck'],
  [/^Skill\b.*$/i, 'SKILL', 'skill'],
  [/^Increase Zen drop \+(.+)$/i, 'ZEN$1', 'zen'],
  [/^Reflect damage \+(.+)$/i, 'REF$1', 'reflect'],
  [/^Increase defense rate \(PvM\) \+(.+)$/i, 'DSR$1', 'defense-rate'],
  [/^Damage decrease \+(.+)$/i, 'DD$1', 'damage-decrease'],
  [/^Increase maximum mana \+(.+)$/i, 'MMP$1', 'max-mana'],
  [/^Increase maximum life \+(.+)$/i, 'MHP$1', 'max-life'],
  [/^Excellent damage rate \+(.+)$/i, 'EXE$1', 'excellent'],
  [/^Increase attack and wizardry speed \+(.+)$/i, 'ASPD$1', 'speed'],
  [/^Recover max life\/(\d+) after killing a monster$/i, 'RHP/$1', 'recover-life'],
  [/^Recover max mana\/(\d+) after killing a monster$/i, 'RMP/$1', 'recover-mana'],
  [/^Recover (.+%) of max life after killing a monster$/i, 'RHP$1', 'recover-life'],
  [/^Recover (.+%) of max mana after killing a monster$/i, 'RMP$1', 'recover-mana'],
  [/^Increase damage \+level\/(\d+)$/i, 'DMG/$1', 'damage'],
  [/^Increase damage by level$/i, 'DMG/LVL', 'damage'],
  [/^Increase damage \+(.+%)$/i, 'DMG$1', 'damage'],
];

function compactListingOptions(options) {
  const badges = [];
  let hiddenCount = 0;
  for (const label of options) {
    if (/^Additional (defense|damage)\b/i.test(label)) continue;
    const rule = LISTING_OPTION_BADGES.find(([pattern]) => pattern.test(label));
    if (!rule) {
      hiddenCount += 1;
      continue;
    }

    const [pattern, abbreviation, color] = rule;
    const short = label.replace(pattern, abbreviation).toUpperCase();
    const luckBadge = color === 'luck' && badges.find((badge) => badge.color === 'luck');
    if (luckBadge) {
      luckBadge.label += ' · ' + label;
    } else {
      badges.push({ short, label, color });
    }
  }
  const maxSlots = 10;
  const visibleCount = badges.length + (hiddenCount > 0 ? 1 : 0) > maxSlots
    ? maxSlots - 1
    : badges.length;
  return {
    badges: badges.slice(0, visibleCount),
    hiddenCount: hiddenCount + badges.length - visibleCount,
  };
}

function VaultItemTooltip({ item, listing = false }) {
  const options = listing ? listingOptionLines(item) : vaultOptionLines(item);
  const weapon = item.weaponStats;
  const requirementOrder = Object.keys(VAULT_REQUIREMENT_LABELS);
  const rankRequirement = (attribute) => requirementOrder.includes(attribute) ? requirementOrder.indexOf(attribute) : requirementOrder.length;
  const requirements = Object.entries(item.requirements || {}).sort(([a], [b]) =>
    rankRequirement(a) - rankRequirement(b));
  const durability = item.durability == null ? null : Math.ceil(item.durability);
  const level = Number(item.level);
  const itemName = level > 0 && !item.name.endsWith(`+${level}`) ? `${item.name} +${level}` : item.name;

  return <span className={`market-vault-item__tooltip${listing ? ' market-vault-item__tooltip--listing' : ''}`} role="tooltip" id={listing ? 'market-listing-preview' : undefined}>
    <span className="market-vault-item__tooltip-heading">
      <ItemArtImage className="market-vault-item__tooltip-art" item={item} alt="" />
      <span className={`market-vault-item__tooltip-name${item.excellent ? ' is-excellent' : ''}`}>{item.excellent && !/^Excellent\b/i.test(itemName) ? `Excellent ${itemName}` : itemName}</span>
    </span>
    <span className="market-vault-item__tooltip-stats">
      {weapon && <span>{weapon.isTwoHanded ? 'Two-Handed Damage' : 'One-Handed Damage'}: {weapon.minimumDamage} ~ {weapon.maximumDamage}</span>}
      {weapon?.attackSpeed != null && <span>Attack speed: {weapon.attackSpeed}</span>}
      {item.defense != null && <span>Defense: {item.defense}</span>}
      {durability != null && <span>Durability: {item.maximumDurability > 0 ? `[${durability}/${item.maximumDurability}]` : durability}</span>}
      {requirements.map(([attribute, value]) => <span key={attribute}>{VAULT_REQUIREMENT_LABELS[attribute] || attribute}: {value}</span>)}
    </span>
    {(options.length > 0 || item.hasSkill || item.socketCount > 0 || item.ancientSetName) && <span className="market-vault-item__tooltip-options">
      {item.hasSkill && <span>{item.skillName ? `${item.skillName} skill` : 'Skill'}</span>}
      {item.ancientSetName && <span>Ancient set: {item.ancientSetName}</span>}
      {options.map((option, index) => <span key={index}>{option}</span>)}
      {item.socketCount > 0 && <span>Sockets: {item.socketCount}</span>}
    </span>}
  </span>;
}

function ListingPreview({ preview, onDismiss }) {
  const panelRef = useRef(null);
  const [position, setPosition] = useState(null);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel || !preview.anchor.isConnected) return;

    const edge = 12;
    const gap = 10;
    const anchor = preview.anchor.getBoundingClientRect();
    const { width, height } = panel.getBoundingClientRect();
    const right = anchor.right + gap;
    const left = right + width <= window.innerWidth - edge ? right : anchor.left - gap - width;
    setPosition({
      left: Math.max(edge, Math.min(left, window.innerWidth - width - edge)),
      top: Math.max(edge, Math.min(anchor.top, window.innerHeight - height - edge)),
    });
  }, [preview]);

  useEffect(() => {
    window.addEventListener('scroll', onDismiss, true);
    window.addEventListener('resize', onDismiss);
    const onKeyDown = (event) => { if (event.key === 'Escape') onDismiss(); };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', onDismiss, true);
      window.removeEventListener('resize', onDismiss);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onDismiss]);

  return createPortal(
    <div ref={panelRef} className="market-listing-preview" style={position || { visibility: 'hidden' }}>
      <VaultItemTooltip item={preview.item} listing />
    </div>,
    document.body,
  );
}
function VaultGrid({ items, bank, selectedId, onSelect }) {
  const { t } = useTranslation();
  const placements = calculateVaultPlacements(items);
  const placementAt = new Map(placements.map((placement) => [placement.slot, placement]));
  return (
    <div className="market-vault-panel">
      <header><strong>{bank === 'game' ? t('market.gameVault') : t('market.webVault')}</strong><span>{t('market.vaultItemCount', { count: items.length })}</span></header>
      <div className="market-vault-grid" role="listbox" aria-label={bank === 'game' ? t('market.gameVault') : t('market.webVault')}>
        {Array.from({ length: 120 }, (_, slot) => {
          const placement = placementAt.get(slot);
          const row = Math.floor(slot / 8);
          const column = slot % 8;
          return placement ? <button type="button" role="option" aria-selected={selectedId === placement.item.gameItemId} key={placement.item.gameItemId} className={`market-vault-item market-vault-item--${bank}${row >= 7 ? ' market-vault-item--lower' : ''}${selectedId === placement.item.gameItemId ? ' is-selected' : ''}`} style={{ gridColumn: `${column + 1} / span ${placement.width}`, gridRow: `${row + 1} / span ${placement.height}` }} onClick={() => onSelect(placement.item.gameItemId)} aria-label={placement.item.name}><ItemArtImage item={placement.item} alt="" loading="lazy" /><strong>{placement.item.name}</strong><VaultItemTooltip item={placement.item} /></button> : <span key={`slot-${slot}`} className="market-vault-cell" style={{ gridColumn: column + 1, gridRow: row + 1 }} aria-hidden="true" />;
        })}
      </div>
    </div>
  );
}

export default function MarketPage() {
  const { t, locale } = useTranslation();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [tab, setTab] = useState('market');
  const [category, setCategory] = useState('all');
  const catalogueCategory = WEAPON_CATEGORY_KEYS.get(category.toLowerCase());
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [currencyFilter, setCurrencyFilter] = useState('all');
  const [qualityFilters, setQualityFilters] = useState([]);
  const [selectedExcellent, setSelectedExcellent] = useState([]);
  const [levelFilter, setLevelFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [view, setView] = useState('list');
  const [filterPopup, setFilterPopup] = useState('');
  const [favorites, setFavorites] = useState(readSavedFavorites);
  const [selected, setSelected] = useState(null);
  const [listingPreview, setListingPreview] = useState(null);
  const [purchaseListing, setPurchaseListing] = useState(null);
  const [notice, setNotice] = useState('');
  const [marketStatus, setMarketStatus] = useState(null);
  const isPreview = marketStatus?.previewOnly ?? import.meta.env.DEV;
  const [serverListings, setServerListings] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [gameVaultAvailable, setGameVaultAvailable] = useState(true);
  const [publishOpen, setPublishOpen] = useState(false);
  const [editingListing, setEditingListing] = useState(null);
  const [editedPrice, setEditedPrice] = useState(EMPTY_PRICE_PARTS);
  const [listingAction, setListingAction] = useState(null);
  const [catalogRevision, setCatalogRevision] = useState(0);
  const [editError, setEditError] = useState('');
  const [vaultOpen, setVaultOpen] = useState(false);
  const [vaultTransferBusy, setVaultTransferBusy] = useState(false);
  const vaultTransferKeys = useRef(new Map());
  const [vaultTransferMessage, setVaultTransferMessage] = useState('');
  const [selectedInventoryItem, setSelectedInventoryItem] = useState('');
  const [publishPriceParts, setPublishPriceParts] = useState({ ...EMPTY_PRICE_PARTS });
  const [marketCurrency, setMarketCurrency] = useState('zen');
  const [offerListing, setOfferListing] = useState(null);
  const [offerPriceParts, setOfferPriceParts] = useState({ ...EMPTY_PRICE_PARTS });
  const [offerPriceCurrencies, setOfferPriceCurrencies] = useState(['zen', 'wcoinc', 'jewels']);
  const [acceptOffers, setAcceptOffers] = useState(false);
  const [publishOfferCurrencies, setPublishOfferCurrencies] = useState(['zen', 'wcoinc', 'jewels']);
  const [tabData, setTabData] = useState({});
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [walletRequest, setWalletRequest] = useState(null);
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletError, setWalletError] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawCharacter, setWithdrawCharacter] = useState('');
  const gameVaultItems = inventory.filter((item) => item.source !== 'site');
  const siteVaultItems = inventory.filter((item) => item.source === 'site');
  const selectedVaultItem = inventory.find((item) => item.gameItemId === selectedInventoryItem);

  const transferSelectedItem = async (target) => {
    if (!selectedVaultItem || vaultTransferBusy || (marketStatus?.connected && !gameVaultAvailable)) return;
    setVaultTransferMessage('');
    if (marketStatus?.connected) {
      if (!marketStatus.capabilities?.transfer) {
        const message = 'El servidor todavía no habilitó transferencias entre baúles.';
        setVaultTransferMessage(message);
        setNotice(message);
        return;
      }
      if (!requireMarketAccount()) return;
      setVaultTransferBusy(true);
      try {
        const signature = JSON.stringify([selectedVaultItem.gameItemId, target]);
        const requestKey = vaultTransferKeys.current.get(signature)
          || globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);
        vaultTransferKeys.current.set(signature, requestKey);
        await transferMarketInventory({ gameItemId: selectedVaultItem.gameItemId, destination: target }, requestKey);
        vaultTransferKeys.current.delete(signature);
        const response = await fetchMarketInventory();
        setGameVaultAvailable(response.data?.gameVaultAvailable !== false);
        const refreshedItems = response.data?.items || [];
        if (!refreshedItems.some((item) => item.gameItemId === selectedVaultItem.gameItemId && item.source === target)) {
          throw new Error('MU Breda recibió el movimiento, pero el baúl de destino todavía no muestra el objeto. Volvé a abrir Baúles para comprobarlo.');
        }
        setInventory(refreshedItems);
        setSelectedInventoryItem('');
        setNotice(target === 'site' ? 'Objeto transferido al baúl web.' : 'Objeto devuelto al baúl del juego.');
      } catch (error) {
        const message = error.message || t('market.connectionError');
        setVaultTransferMessage(message);
        setNotice(message);
      } finally {
        setVaultTransferBusy(false);
      }
      return;
    }
    setInventory((current) => current.map((item) => item.gameItemId === selectedInventoryItem ? { ...item, source: target } : item));
    setSelectedInventoryItem('');
    setNotice(target === 'site' ? 'Objeto trasladado al baúl web de demostración.' : 'Objeto devuelto al baúl del juego de demostración.');
  };

  useEffect(() => {
    if (!selected && !purchaseListing && !publishOpen && !vaultOpen && !offerListing && !withdrawOpen && !editingListing) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setSelected(null);
        setPurchaseListing(null);
        setPublishOpen(false);
        setVaultOpen(false);
        setOfferListing(null);
        setWithdrawOpen(false);
        if (!listingAction) setEditingListing(null);
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [editingListing, listingAction, offerListing, publishOpen, purchaseListing, selected, vaultOpen, withdrawOpen]);

  useEffect(() => {
    try {
      localStorage.setItem('mubreda-market-favorites', JSON.stringify(favorites));
    } catch {
      /* Ignore browser storage restrictions. */
    }
  }, [favorites]);

  useEffect(() => {
    let active = true;
    fetchMarketStatus()
      .then((response) => {
        if (active) setMarketStatus(response.data || { connected: false, previewOnly: true });
      })
      .catch(() => {
        if (active) setMarketStatus({ connected: false, previewOnly: Boolean(import.meta.env.DEV) });
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!marketStatus?.connected) return undefined;
    let active = true;
    fetchMarketListings({ page: 1, pageSize: 60, category: catalogueCategory, excellentOptions: selectedExcellent.join(',') })
      .then((response) => {
        if (active) setServerListings(response.data?.items || []);
      })
      .catch((error) => {
        if (active) {
          setMarketStatus((current) => ({ ...current, connected: false, previewOnly: Boolean(current?.previewOnly) }));
          setNotice(error.message || t('market.connectionError'));
        }
      });
    return () => { active = false; };
  }, [catalogRevision, marketStatus?.connected, catalogueCategory, selectedExcellent, t]);

  const sourceListings = isPreview ? SAMPLE_LISTINGS.map((item) => ({ ...item, preview: true })) : serverListings;

  const listings = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return sourceListings
      .filter((item) => category === 'all' || getListingCategory(item) === category)
      .filter((item) => currencyFilter === 'all' || String(item.currency).toLowerCase() === String(currencyFilter).toLowerCase() || (currencyFilter === 'Jewel' && isJewelCurrency(item.currency)))
      .filter((item) => {
        if (classFilter === 'all') return true;
        const classes = item.qualifiedCharacters?.length ? item.qualifiedCharacters : String(item.className || '').split(',');
        return classes.some((name) => ['todos', 'all', classFilter.toLowerCase()].includes(name.trim().toLowerCase()));
      })
      .filter((item) => qualityFilters.every((quality) =>
        item.qualities?.includes(quality) || (quality === 'luck' && listingOptionLines(item).some((line) => /^Luck\b/i.test(line)))))
      .filter((item) => {
        if (!selectedExcellent.length) return true;
        const options = item.excellentOptionKeys || excellentOptionKeys(item);
        return selectedExcellent.every((key) => options.includes(key));
      })
      .filter((item) => levelFilter === 'all' || (String(item.level).startsWith('+') && Number(String(item.level).replace(/[^0-9]/g, '')) >= Number(levelFilter)))
      .filter((item) => !query || `${item.name} ${item.className} ${item.options}`.toLocaleLowerCase().includes(query))
      .sort((a, b) => {
        if (sort === 'newest' || sort === 'oldest') {
          if (a.createdAt && b.createdAt) return sort === 'newest' ? Date.parse(b.createdAt) - Date.parse(a.createdAt) : Date.parse(a.createdAt) - Date.parse(b.createdAt);
          return sort === 'newest' ? Number(a.id) - Number(b.id) : Number(b.id) - Number(a.id);
        }
        if (sort === 'name') return a.name.localeCompare(b.name);
        if (sort === 'level') return Number(String(b.level).replace(/[^0-9]/g, '')) - Number(String(a.level).replace(/[^0-9]/g, ''));
        if (sort === 'gear') return Number(b.gearScore || 0) - Number(a.gearScore || 0);
        if (a.currency !== b.currency) return a.currency.localeCompare(b.currency);
        return sort === 'low' ? a.price - b.price : b.price - a.price;
      });
  }, [category, classFilter, currencyFilter, levelFilter, qualityFilters, search, selectedExcellent, sort, sourceListings]);

  const showIntegrationNotice = (action) => {
    setNotice(t('market.actionUnavailable', { action }));
    window.setTimeout(() => setNotice(''), 5500);
  };

  const clearFilters = () => {
    setCategory('all');
    setSearch('');
    setClassFilter('all');
    setCurrencyFilter('all');
    setQualityFilters([]);
    setSelectedExcellent([]);
    setLevelFilter('all');
    setSort('newest');
    setFilterPopup('');
  };

  const toggleQuality = (quality) => {
    setQualityFilters((current) => current.includes(quality)
      ? current.filter((value) => value !== quality)
      : [...current, quality]);
  };

  const requireMarketAccount = () => {
    if (!isAuthenticated) {
      navigate(`/login?redirect=${encodeURIComponent('/market')}`);
      return false;
    }
    return true;
  };

  const selectTab = async (nextTab) => {
    setTab(nextTab);
    const loaders = {
      my: fetchMyMarket,
      offers: fetchMarketOffers,
      wallet: fetchMarketWallet,
      history: fetchMarketHistory,
    };
    if (!loaders[nextTab] || !marketStatus?.connected || !requireMarketAccount()) return;
    try {
      const response = await loaders[nextTab]();
      setTabData((current) => ({ ...current, [nextTab]: response.data || {} }));
    } catch (error) {
      setNotice(error.message || t('market.connectionError'));
    }
  };

  useEffect(() => {
    if (!marketStatus?.connected || !isAuthenticated) return;
    const destination = new URLSearchParams(location.search).get('tab');
    if (['my', 'offers', 'history'].includes(destination)) void selectTab(destination);
  }, [location.key, marketStatus?.connected, isAuthenticated]);

  const openPriceEditor = (item) => {
    const parts = getListingPriceParts(item);
    setEditedPrice({
      ...EMPTY_PRICE_PARTS,
      ...Object.fromEntries(parts.map((part) => [
        part.currency === 'jewels' ? part.name.toLowerCase() : part.currency, String(part.amount),
      ])),
    });
    setEditError('');
    setEditingListing(item);
  };

  const maintainListing = async (item, price) => {
    setListingAction(item.id);
    setNotice('');
    setEditError('');
    try {
      const { data: updated } = price ? await editMarketListingPrice(item.id, price) : await extendMarketListing(item.id);
      setTabData((data) => ({ ...data, my: { ...data.my, listings: data.my?.listings?.map((row) => row.id === item.id ? updated : row) } }));
      setServerListings((rows) => rows.map((row) => row.id === updated.id ? updated : row));
      setCatalogRevision((revision) => revision + 1);
      if (price) setEditingListing(null);
    } catch (error) {
      (price ? setEditError : setNotice)(error.message || t('market.connectionError'));
    } finally {
      setListingAction(null);
    }
  };

  const cancelListing = async (listingId) => {
    if (!marketStatus?.capabilities?.cancel) {
      showIntegrationNotice(t('market.actionPublish'));
      return;
    }
    try {
      await cancelMarketListing(listingId);
      setServerListings((rows) => rows.filter((row) => row.id !== listingId));
      setCatalogRevision((revision) => revision + 1);
      await selectTab('my');
    } catch (error) {
      setNotice(error.message || t('market.connectionError'));
    }
  };

  const resolveOffer = async (offerId, decision) => {
    if (!marketStatus?.capabilities?.offer) {
      showIntegrationNotice(t('market.actionOffer'));
      return;
    }
    try {
      await decideMarketOffer(offerId, decision);
      if (decision === 'accept') await refreshListings();
      await selectTab('offers');
    } catch (error) {
      setNotice(error.message || t('market.connectionError'));
    }
  };

  const openWalletTransfer = (direction) => {
    if (!requireMarketAccount()) return;
    setWalletError('');
    setWalletRequest(null);
    setWithdrawAmount('');
    setWithdrawCharacter(tabData.wallet?.characters?.[0] || '');
    setWithdrawOpen(direction);
  };

  const submitWithdrawal = async (event) => {
    event.preventDefault();
    const amount = Number(withdrawAmount);
    if (!withdrawCharacter || !Number.isSafeInteger(amount) || amount <= 0 || walletBusy) return;
    if (!marketStatus?.capabilities?.[withdrawOpen]) {
      setWalletError(t('market.connectionError'));
      return;
    }
    const input = { amount, currency: marketCurrency, character: withdrawCharacter };
    const signature = JSON.stringify([withdrawOpen, input]);
    const key = walletRequest?.signature === signature
      ? walletRequest.key
      : globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setWalletRequest({ signature, key });
    setWalletError('');
    setWalletBusy(true);
    try {
      const transfer = withdrawOpen === 'deposit' ? depositMarketBalance : withdrawMarketBalance;
      await transfer(input, key);
      setWithdrawOpen(false);
      setNotice(withdrawOpen === 'deposit' ? t('market.depositSubmitted') : t('market.withdrawSubmitted'));
      await selectTab('wallet');
    } catch (error) {
      setWalletError(error.message || t('market.connectionError'));
    } finally {
      setWalletBusy(false);
    }
  };

  const openPublish = async () => {
    setNotice('');
    setVaultTransferMessage('');
    if (isPreview) {
      const previewInventory = inventory.length ? inventory : SAMPLE_VAULT_INVENTORY.map((item) => ({ ...item }));
      setInventory(previewInventory);
      setSelectedInventoryItem('');
      setPublishPriceParts({ ...EMPTY_PRICE_PARTS });
      setAcceptOffers(true);
      setPublishOfferCurrencies(['zen', 'wcoinc', 'jewels']);
      setPublishOpen(false);
      setVaultOpen(true);
      return;
    }
    if (!marketStatus?.connected) {
      setNotice(t('market.connectionError'));
      return;
    }
    if (!requireMarketAccount()) return;
    try {
      const response = await fetchMarketInventory();
      setGameVaultAvailable(response.data?.gameVaultAvailable !== false);
      const items = response.data?.items || [];
      setInventory(items);
      setSelectedInventoryItem(items[0]?.gameItemId || '');
      setPublishPriceParts({ ...EMPTY_PRICE_PARTS });
      setAcceptOffers(true);
      setPublishOfferCurrencies(['zen', 'wcoinc', 'jewels']);
      setPublishOpen(false);
      setVaultOpen(true);
    } catch (error) {
      setNotice(error.message || t('market.connectionError'));
    }
  };

  const openVault = async () => {
    if (isPreview) {
      setInventory((current) => current.length ? current : SAMPLE_VAULT_INVENTORY.map((item) => ({ ...item })));
      setSelectedInventoryItem('');
      setVaultOpen(true);
      return;
    }
    if (!marketStatus?.connected) {
      setNotice(t('market.connectionError'));
      return;
    }
    if (!requireMarketAccount()) return;
    try {
      const response = await fetchMarketInventory();
      setGameVaultAvailable(response.data?.gameVaultAvailable !== false);
      setInventory(response.data?.items || []);
      setSelectedInventoryItem('');
      setVaultOpen(true);
    } catch (error) {
      setNotice(error.message || t('market.connectionError'));
    }
  };

  const submitPublish = async (event) => {
    event.preventDefault();
    const item = inventory.find((entry) => entry.gameItemId === selectedInventoryItem);
    const priceComponents = buildPriceComponents(publishPriceParts);
    if (!item || !priceComponents.length || (acceptOffers && !publishOfferCurrencies.length)) return;
    if (item.source !== 'site') {
      setNotice('Primero trasladá el objeto al baúl web para publicarlo.');
      return;
    }
    if (!marketStatus?.connected) {
      setPublishOpen(false);
      showIntegrationNotice(t('market.actionPublish'));
      return;
    }
    if (!marketStatus.capabilities?.publish) {
      showIntegrationNotice(t('market.actionPublish'));
      return;
    }
    if (priceComponents.length > 1 && !marketStatus.capabilities?.mixedCurrency) {
      setNotice(t('market.mixedPaymentPending'));
      return;
    }
    try {
      const primaryPrice = priceComponents[0];
      const { data: published } = await publishMarketListing({ gameItemId: item.gameItemId, price: primaryPrice.amount, currency: primaryPrice.currency, priceComponents, acceptOffers: acceptOffers && Boolean(marketStatus.capabilities.offer), offerCurrencies: acceptOffers && marketStatus.capabilities.offer ? publishOfferCurrencies : [] });
      setInventory((current) => current.filter(({ gameItemId }) => gameItemId !== item.gameItemId));
      setSelectedInventoryItem('');
      if (published?.id) {
        setTabData((current) => ({
          ...current,
          my: {
            ...current.my,
            listings: [published, ...(current.my?.listings || []).filter(({ id }) => id !== published.id)],
          },
        }));
      }
      setPublishOpen(false);
      setNotice(t('market.publishSubmitted'));

      const [mine, catalog] = await Promise.allSettled([
        fetchMyMarket(),
        fetchMarketListings({ page: 1, pageSize: 60, category: catalogueCategory, excellentOptions: selectedExcellent.join(',') }),
      ]);
      if (mine.status === 'fulfilled') {
        setTabData((current) => ({ ...current, my: mine.value.data || {} }));
      }
      if (catalog.status === 'fulfilled') {
        setServerListings(catalog.value.data?.items || []);
      }
    } catch (error) {
      setNotice(error.message || t('market.connectionError'));
    }
  };

  const submitOffer = async (event) => {
    event.preventDefault();
    const priceComponents = buildPriceComponents(offerPriceParts, offerPriceCurrencies);
    if (!offerListing || !priceComponents.length) return;
    if (!marketStatus?.connected || offerListing.preview) {
      setOfferListing(null);
      showIntegrationNotice(t('market.actionOffer'));
      return;
    }
    if (!marketStatus.capabilities?.offer) {
      showIntegrationNotice(t('market.actionOffer'));
      return;
    }
    if (!requireMarketAccount()) return;
    if (priceComponents.length > 1 && !marketStatus.capabilities?.mixedCurrency) {
      setNotice(t('market.mixedPaymentPending'));
      return;
    }
    try {
      const primaryPrice = priceComponents[0];
      await makeMarketOffer(offerListing.id, { amount: primaryPrice.amount, currency: primaryPrice.currency, priceComponents, message: '' });
      setOfferListing(null);
      setNotice(t('market.offerSubmitted'));
    } catch (error) {
      setNotice(error.message || t('market.connectionError'));
    }
  };

  const onBuy = async (item) => {
    if (isPreview && item.preview) {
      const boughtItem = {
        gameItemId: `preview-purchase-${item.id}-${Date.now()}`,
        name: `${item.name}${item.level ? ` ${item.level}` : ''}`,
        character: item.className || 'Todos',
        source: 'site',
        width: 1,
        height: 1,
        icon: item.category === 'weapon' ? '⚔️' : item.category === 'wings' ? '🪽' : item.category === 'jewel' ? '💎' : '✦',
      };
      setInventory((current) => [...(current.length ? current : SAMPLE_VAULT_INVENTORY.map((entry) => ({ ...entry }))), { ...boughtItem, slot: 60 + current.length }]);
      setNotice('Compra de muestra: el objeto quedó en el baúl web. No se debitó ningún saldo real.');
      return;
    }
    if (!marketStatus?.connected) {
      setNotice(t('market.connectionError'));
      return;
    }
    if (!marketStatus.capabilities?.buy) {
      showIntegrationNotice(t('market.actionBuy'));
      return;
    }
    if (!requireMarketAccount()) return;
    try {
      await buyMarketListing(item.id, item.priceComponents);
      setNotice(t('market.purchaseSubmitted'));
      await refreshListings();
    } catch (error) {
      setNotice(error.message || t('market.connectionError'));
    }
  };

  const openOffer = (item) => {
    if (marketStatus?.connected && !item.preview) {
      if (!requireMarketAccount()) return;
      if (!marketStatus.capabilities?.offer || !item.acceptOffers) {
        setNotice(t('market.offersUnavailable'));
        return;
      }
    }
    setSelected(null);
    setPurchaseListing(null);
    setOfferPriceParts({ ...EMPTY_PRICE_PARTS });
    setOfferPriceCurrencies(allowedOfferCurrencies(item));
    setOfferListing(item);
  };

  const toggleOfferPriceCurrency = (currency) => {
    setOfferPriceCurrencies((current) => current.includes(currency)
      ? current.filter((value) => value !== currency)
      : [...current, currency]);
  };

  const togglePublishOfferCurrency = (currency) => {
    setPublishOfferCurrencies((current) => current.includes(currency)
      ? current.filter((value) => value !== currency)
      : [...current, currency]);
  };

  const renderListing = (item) => {
    const options = listingOptionLines(item);
    if (item.hasSkill && !options.some((label) => /^Skill\b/i.test(label))) {
      options.unshift(item.skillName ? `Skill: ${item.skillName}` : 'Skill');
    }
    const { badges, hiddenCount } = compactListingOptions(options);
    const favorite = favorites.includes(item.id);
    const itemInfo = (
      <button
        type="button"
        className="market-listing__identity"
        aria-describedby={listingPreview?.item.id === item.id ? 'market-listing-preview' : undefined}
        onPointerEnter={(event) => { if (event.pointerType === 'mouse') setListingPreview({ item, anchor: event.currentTarget }); }}
        onPointerLeave={() => setListingPreview(null)}
        onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) setListingPreview({ item, anchor: event.currentTarget }); }}
        onBlur={() => setListingPreview(null)}
        onClick={() => { setListingPreview(null); setSelected(item); }}
      >
        <span className={`market-listing__art market-card__art--${item.tone || 'steel'}`}><ItemArtImage item={item} alt="" loading="lazy" /><small>{item.level}</small></span>
        <span className="market-listing__name-wrap"><strong>{item.name}</strong></span>
      </button>
    );
    const optionBadges = (
      <div className="market-listing__options">
        {badges.map(({ short, label, color }, index) => (
          <span className={`market-option market-option--${color}`} title={label} key={index}>{short}</span>
        ))}
        {hiddenCount > 0 && (
          <button type="button" className="market-option market-option--details" onClick={() => setSelected(item)} aria-label={t('market.details')}>
            {`+${hiddenCount}`}
          </button>
        )}
      </div>
    );
    const priceParts = getListingPriceParts(item);
    const standardPrice = priceParts.filter((part) => !isJewelCurrency(part.currency));
    const jewelPrice = priceParts.filter((part) => isJewelCurrency(part.currency));
    const renderCurrency = (part, index) => {
      const isWcoin = currencyKey(part.currency) === 'wcoinc';
      const isJewel = isJewelCurrency(part.currency);
      const usesIcon = isWcoin || (isJewel && JEWEL_ICON_NAMES.has(part.name.toLowerCase()));
      return (
        <span className="market-listing__price-part" key={part.name} title={usesIcon ? part.name : undefined}>
          {index > 0 && <span aria-hidden="true">+</span>}
          {(isWcoin || isJewel) && <CurrencyIcon currency={part.currency} denomination={part.name} />}
          <span>
            {Number(part.amount).toLocaleString(locale)}
            {usesIcon ? <span className="sr-only"> {part.name}</span> : ` ${part.name}`}
          </span>
        </span>
      );
    };
    const price = (
      <span className="market-listing__price">
        {standardPrice.map(renderCurrency)}
        {jewelPrice.length > 0 && (
          <span className="market-listing__jewel-price">
            {jewelPrice.map((part, index) => renderCurrency(part, index + standardPrice.length))}
          </span>
        )}
      </span>
    );
    const favoriteButton = <button type="button" className={`market-listing__favorite${favorite ? ' is-saved' : ''}`} aria-label={favorite ? t('market.removeFavorite') : t('market.addFavorite')} aria-pressed={favorite} onClick={() => setFavorites((saved) => saved.includes(item.id) ? saved.filter((id) => id !== item.id) : [...saved, item.id])}><FaHeart /></button>;
    const buyButton = <button type="button" className="market-listing__buy" onClick={() => setPurchaseListing(item)}>{t('market.buy')}</button>;

    if (view === 'grid') {
      return <article className="market-grid-card" key={item.id}>{favoriteButton}{itemInfo}{optionBadges}<div className="market-grid-card__footer">{price}{buyButton}</div><small className="market-grid-card__seller"><FaClock /> {item.age}</small></article>;
    }

    return <article className="market-listing" key={item.id}>{itemInfo}{optionBadges}{price}<span className="market-listing__seller"><FaClock /> {item.age}</span><div className="market-listing__actions">{favoriteButton}{buyButton}</div></article>;
  };

  const refreshListings = async () => {
    if (!marketStatus?.connected) return;
    try {
      const response = await fetchMarketListings({ page: 1, pageSize: 60, category: catalogueCategory, excellentOptions: selectedExcellent.join(',') });
      setServerListings(response.data?.items || []);
    } catch (error) {
      setNotice(error.message || t('market.connectionError'));
    }
  };

  return (
    <section className="market-page">
      <div className="market-heading">
        <h1>{t('market.titleShort')}</h1>
        <p>{t('market.subtitle')}</p>
        <span className={`market-status${marketStatus?.connected ? ' is-live' : ''}`}><FaShieldAlt /> {marketStatus?.connected ? t('market.liveBadge') : isPreview ? t('market.sampleBadge') : t('market.connectionError')}</span>
        <div className="market-app-download">
          <a className="market-app-download__button" href={MARKET_APK_URL} download><FaAndroid aria-hidden="true" /> {t('market.downloadAndroid')}</a>
          <small>{t('market.downloadAndroidHint')}</small>
        </div>
      </div>

      <div className="market-mainbar">
        <div className="market-tabs" role="tablist" aria-label={t('market.tabsLabel')}>
          {TABS.map(({ id, icon: Icon, key }) => (
            <button type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'is-active' : ''} key={id} onClick={() => selectTab(id)}>
              <Icon aria-hidden="true" /> <span>{t(key)}</span>
              {id === 'my' && <span className="market-tabs__count">{tabData.my?.listings?.length ?? 0}</span>}
            </button>
          ))}
        </div>
        <div className="market-mainbar__actions"><button type="button" className="market-vault-shortcut" onClick={openVault}><img src="/assets/market-icons/open-chest.svg" alt="" aria-hidden="true" />{t('market.vaultShortcut')}</button><button type="button" className="market-primary" onClick={openPublish}><FaBoxOpen /> {t('market.publish')}</button></div>
      </div>

      {isPreview && <div className="market-preview-note" role="status"><FaShieldAlt /><span><strong>{t('market.previewTitle')}</strong> {t('market.previewText')}</span></div>}
      {!isPreview && !marketStatus?.connected && <div className="market-preview-note" role="alert"><FaShieldAlt /><span><strong>{t('market.connectionError')}</strong></span></div>}
      {marketStatus?.connected && marketStatus.capabilities?.inventory && <div className="market-preview-note" role="status"><FaShieldAlt /><span><strong>{t('market.readOnlyTitle')}</strong> {marketStatus.capabilities?.buy ? t('market.settlementHint') : marketStatus.capabilities?.publish ? 'Podés transferir objetos y publicar los que estén en el baúl web. Comprar y ofertar esperan la liquidación segura de monedas.' : 'Podés consultar y transferir objetos. La publicación requiere preparar la tabla del mercado; comprar y ofertar esperan la liquidación segura de monedas.'}</span></div>}

      {notice && <div className="market-notice" role="status">{notice}</div>}

      {vaultOpen && <div className="market-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setVaultOpen(false)}><section className="market-vault-dialog" role="dialog" aria-modal="true" aria-labelledby="market-vault-title"><button type="button" className="market-modal__close" onClick={() => setVaultOpen(false)} aria-label={t('market.close')}><FaTimes /></button><p className="market-kicker">{t('market.vaultKicker')}</p><h2 id="market-vault-title">{t('market.vaultTitle')}</h2><p className="market-vault-dialog__intro">{t(gameVaultAvailable ? 'market.vaultIntro' : 'market.webVaultOnly')}</p><div className="market-vault-dual"><VaultGrid items={gameVaultItems} bank="game" selectedId={selectedInventoryItem} onSelect={setSelectedInventoryItem} /><div className="market-vault-transfer"><button type="button" aria-label={t('market.vaultMoveToWeb')} title={t('market.vaultMoveToWeb')} disabled={!selectedVaultItem || selectedVaultItem.source === 'site' || vaultTransferBusy || (marketStatus?.connected && (!gameVaultAvailable || !marketStatus.capabilities?.transfer))} onClick={() => transferSelectedItem('site')}><FaArrowRight /></button><button type="button" aria-label={t('market.vaultMoveToGame')} title={t('market.vaultMoveToGame')} disabled={!selectedVaultItem || selectedVaultItem.source !== 'site' || vaultTransferBusy || (marketStatus?.connected && (!gameVaultAvailable || !marketStatus.capabilities?.transfer))} onClick={() => transferSelectedItem('game')}><FaArrowLeft /></button></div><VaultGrid items={siteVaultItems} bank="site" selectedId={selectedInventoryItem} onSelect={setSelectedInventoryItem} /></div>{vaultTransferBusy && <div className="market-vault-transfer-message" role="status">{t('market.vaultTransferring')}</div>}{vaultTransferMessage && <div className="market-vault-transfer-message" role="alert">{vaultTransferMessage}</div>}<div className="market-vault-dialog__footer"><span>{selectedVaultItem ? `${selectedVaultItem.name} · ${selectedVaultItem.source === 'site' ? t('market.webVault') : t('market.gameVault')}` : t('market.vaultPickItem')}</span><button type="button" className="market-primary" disabled={selectedVaultItem?.source !== 'site'} onClick={() => { setVaultOpen(false); setPublishOpen(true); }}><FaBoxOpen />{t('market.publish')}</button></div><small className="market-vault-dialog__note">{isPreview ? t('market.vaultPreview') : marketStatus?.capabilities?.transfer ? t('market.vaultTransferRule') : t('market.vaultTransferDisabled')}</small></section></div>}

      {tab === 'market' ? (
        <>
          <div className="market-filterbar">
            <div className="market-filterbar__top">
              <div className="market-search"><FaSearch /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('market.search')} aria-label={t('market.search')} />{search && <button type="button" onClick={() => setSearch('')} aria-label={t('market.clearSearch')}><FaTimes /></button>}</div>
              <div className="market-categories" role="group" aria-label={t('market.categoriesLabel')}>
                <button type="button" className={`market-category-all${category === 'all' ? ' is-active' : ''}`} title={t('market.category.all')} aria-label={t('market.category.all')} aria-pressed={category === 'all'} onClick={() => setCategory('all')}><FaTh aria-hidden="true" /></button>
                {CATEGORY_GROUPS.map(({ id: groupId, categories }) => (
                  <div className={`market-category-group market-category-group--${groupId}`} role="group" aria-label={t(`market.categoryGroup.${groupId}`)} key={groupId}>
                    <span>{t(`market.categoryGroup.${groupId}`)}</span>
                    <div className="market-category-icons">
                      {categories.map((id) => { const Icon = CATEGORY_ICONS[id]; return <button type="button" key={id} title={t(`market.category.${id}`)} aria-label={t(`market.category.${id}`)} aria-pressed={category === id} className={category === id ? 'is-active' : ''} onClick={() => setCategory(id)}>{typeof Icon === 'string' ? <img src={Icon} alt="" aria-hidden="true" loading="lazy" /> : <Icon aria-hidden="true" />}</button>; })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="market-filterbar__bottom">
              <div className="market-currency-icons" role="group" aria-label={t('market.currency')}>
                {[['all', 'ALL'], ['Zen', 'ZEN'], ['WCoinC', 'WC'], ['Jewel', '✦']].map(([value, label]) => <button type="button" key={value} title={value === 'all' ? t('market.allCurrencies') : value === 'WCoinC' ? 'WC' : value} aria-label={value === 'all' ? t('market.allCurrencies') : value === 'WCoinC' ? 'WC' : value} aria-pressed={currencyFilter === value} className={currencyFilter === value ? 'is-active' : ''} onClick={() => setCurrencyFilter(value)}>{value === 'all' ? label : <CurrencyIcon currency={value} />}</button>)}
              </div>
              <span className="market-filterbar__divider" />
              <div className="market-class-icons" role="group" aria-label={t('market.class')}>
                {CLASS_FILTERS.map(({ label, image }) => <button type="button" key={label} title={label} aria-label={label} aria-pressed={classFilter === label} className={classFilter === label ? 'is-active' : ''} onClick={() => setClassFilter(classFilter === label ? 'all' : label)}><img src={image} alt="" aria-hidden="true" loading="lazy" /></button>)}
              </div>
              <span className="market-filterbar__divider" />
              <div className="market-option-shortcuts">
                {['excellent', 'ancient', 'luck', 'skill', 'socket'].map((quality) => <button type="button" key={quality} aria-pressed={qualityFilters.includes(quality)} className={qualityFilters.includes(quality) ? 'is-active' : ''} onClick={() => toggleQuality(quality)}>{t(`market.${quality}`)}</button>)}
              </div>
              <div className="market-filter-popover-wrap">
                <button type="button" className={`market-filter-select market-filter-select--green${filterPopup === 'excellent' ? ' is-open' : ''}`} onClick={() => setFilterPopup(filterPopup === 'excellent' ? '' : 'excellent')}>{t('market.excellent')} {selectedExcellent.length > 0 && <small>({selectedExcellent.length})</small>} <FaChevronDown /></button>
                {filterPopup === 'excellent' && <div className="market-popover market-popover--options"><div className="market-popover__heading"><strong>{t('market.advancedOptions')}</strong><button type="button" onClick={() => setSelectedExcellent([])}>{t('market.reset')}</button></div><div className="market-popover__groups">{excellentFilters.map(({ key, badge, label }) => <label key={key}><input type="checkbox" checked={selectedExcellent.includes(key)} onChange={() => setSelectedExcellent((current) => current.includes(key) ? current.filter((value) => value !== key) : [...current, key])} /><span>{t(`market.${label}`)}</span><small>{badge}</small></label>)}</div><div className="market-popover__footer"><span>{t('market.resultsCount', { count: listings.length })}</span><button type="button" onClick={() => setFilterPopup('')}>{t('market.apply')}</button></div></div>}
              </div>
              <div className="market-filter-popover-wrap">
                <button type="button" className={`market-filter-select${filterPopup === 'level' ? ' is-open' : ''}`} onClick={() => setFilterPopup(filterPopup === 'level' ? '' : 'level')}>{t('market.level')} <FaChevronDown /></button>
                {filterPopup === 'level' && <div className="market-popover market-popover--level"><div className="market-popover__heading"><strong>{t('market.level')}</strong><button type="button" onClick={() => setLevelFilter('all')}>{t('market.reset')}</button></div><div className="market-level-current">{levelFilter === 'all' ? '+0 – +15' : `+${levelFilter} – +15`}</div><input type="range" min="0" max="15" step="1" value={levelFilter === 'all' ? 0 : levelFilter} onChange={(event) => setLevelFilter(event.target.value === '0' ? 'all' : event.target.value)} /><div className="market-level-presets">{['0', '7', '9', '11', '13', '15'].map((level) => <button type="button" key={level} aria-pressed={levelFilter === level} onClick={() => setLevelFilter(level)}>{`+${level}`}</button>)}</div><div className="market-popover__footer"><span>{t('market.resultsCount', { count: listings.length })}</span><button type="button" onClick={() => setFilterPopup('')}>{t('market.apply')}</button></div></div>}
              </div>
            </div>
          </div>

          <div className="market-resultbar">
            <strong>{t('market.found', { count: listings.length })}</strong>
            <div className="market-resultbar__actions">
              <label className="market-sort"><span>{t('market.sort')}</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">{t('market.sortNewest')}</option><option value="oldest">{t('market.sortOldest')}</option><option value="low">{t('market.sortLow')}</option><option value="high">{t('market.sortHigh')}</option><option value="level">{t('market.sortLevel')}</option><option value="gear">{t('market.sortGear')}</option><option value="name">{t('market.sortName')}</option></select><FaChevronDown /></label>
              <div className="market-view-switch" role="group" aria-label={t('market.view')}><button type="button" aria-label={t('market.gridView')} aria-pressed={view === 'grid'} className={view === 'grid' ? 'is-active' : ''} onClick={() => setView('grid')}><FaTh /></button><button type="button" aria-label={t('market.listView')} aria-pressed={view === 'list'} className={view === 'list' ? 'is-active' : ''} onClick={() => setView('list')}><FaList /></button></div>
              <button type="button" className="market-refresh" onClick={refreshListings} aria-label={t('market.refresh')}><FaSyncAlt /></button>
            </div>
          </div>

          {listings.length ? <div className={view === 'list' ? 'market-list' : 'market-grid'}>{view === 'list' && <div className="market-list__header"><span>{t('market.itemColumn')}</span><span>{t('market.optionsColumn')}</span><span>{t('market.priceColumn')}</span><span /></div>}{listings.map(renderListing)}</div> : <div className="market-empty"><FaSearch /><h3>{t('market.noResults')}</h3><p>{t('market.noResultsHint')}</p><button type="button" className="market-secondary" onClick={clearFilters}>{t('market.reset')}</button></div>}
        </>
      ) : (
        <div className="market-tab-panel">
          {tab === 'my' && <>
            <span className="market-tab-panel__icon"><FaBoxOpen /></span>
            <h2>{t('market.mineTitle')}</h2>
            <p>{marketStatus?.capabilities?.listingRules ? t('market.listingRule') : t('market.mineText')}</p>
            {tabData.my?.listings?.length ? (
              <div className="market-account-list market-own-list">
                {tabData.my.listings.map((item) => (
                  <div className="market-account-list__row market-own-list__row" key={item.id}>
                    <div className="market-own-list__item"><ItemArtImage item={item} alt="" /><span><strong>{item.name}</strong><small>{displayPrice(item)}</small></span></div>
                    <div className="market-own-list__controls">
                      {item.expiresAt && <time className="market-own-list__expiry" dateTime={item.expiresAt}>{t('market.listedUntil')} {new Date(item.expiresAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })}</time>}
                      <div className="market-own-list__actions">
                        {marketStatus?.capabilities?.listingRules && <>
                          <button type="button" className="market-own-list__button market-own-list__button--price" disabled={Boolean(listingAction)} onClick={() => openPriceEditor(item)}><FaEdit aria-hidden="true" />{t('market.editPrice')}</button>
                          <button type="button" className="market-own-list__button market-own-list__button--extend" disabled={Boolean(listingAction)} onClick={() => maintainListing(item)}><FaSyncAlt aria-hidden="true" />{t('market.extend')}</button>
                        </>}
                        <button type="button" className="market-own-list__button market-own-list__button--cancel" disabled={Boolean(listingAction)} onClick={() => cancelListing(item.id)}><FaTrashAlt aria-hidden="true" />{t('market.cancelListing')}</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : <small className="market-tab-panel__empty">{marketStatus?.connected ? t('market.emptyMine') : t('market.bridgePending')}</small>}
            {tabData.my?.expiredListings?.length > 0 && <div className="market-account-list market-own-list">
              {tabData.my.expiredListings.map((item) => <div className="market-account-list__row" key={item.id}>
                <strong>{item.name}</strong><span className="market-own-list__expiry market-own-list__expiry--past">{t('market.listingExpired')}</span>
              </div>)}
            </div>}
            <button type="button" className="market-primary" onClick={openPublish}>{t('market.publish')}</button>
          </>}
          {tab === 'offers' && <>
            <span className="market-tab-panel__icon"><FaExchangeAlt /></span><h2>{t('market.offersTitle')}</h2><p>{t('market.offersText')}</p>
            {tabData.offers?.items?.length ? <div className="market-account-list">
              {tabData.offers.items.map((offer) => <div className="market-account-list__row" key={offer.id}>
                <span><strong>{offer.itemName}</strong><small>{displayMarketBalance(offer.price)} · {offer.outgoing ? t('market.outgoingOffer') : t('market.incomingOffer')} · {t(`market.settlementStatus.${offer.status}`)}</small></span>
                {offer.status === 'pending' && <span className="market-account-list__actions">
                  {offer.outgoing ? <button type="button" className="market-secondary" onClick={() => resolveOffer(offer.id, 'withdraw')}>{t('market.withdrawOffer')}</button> : <>
                    <button type="button" className="market-secondary" onClick={() => resolveOffer(offer.id, 'accept')}>{t('market.accept')}</button>
                    <button type="button" className="market-secondary" onClick={() => resolveOffer(offer.id, 'decline')}>{t('market.decline')}</button>
                  </>}
                </span>}
              </div>)}
            </div> : <small className="market-tab-panel__empty">{marketStatus?.connected ? t('market.emptyOffers') : t('market.bridgePending')}</small>}
          </>}
          {tab === 'wallet' && <>
            <span className="market-tab-panel__icon"><FaWallet /></span><h2>{t('market.walletTitle')}</h2><p>{t('market.walletText')}</p>
            <div className="market-wallet-preview">{PRICE_COMPONENTS.map(({ key, name }) => (
              <span key={key}>{name} <strong>{tabData.wallet ? Number(tabData.wallet.balances?.[key] || 0).toLocaleString() : '—'}</strong></span>
            ))}</div>
            {marketStatus?.capabilities?.wallet && <div className="market-account-list__actions">
              <button type="button" className="market-primary" onClick={() => openWalletTransfer('deposit')}>{t('market.deposit')}</button>
              <button type="button" className="market-secondary" onClick={() => openWalletTransfer('withdraw')}>{t('market.withdraw')}</button>
            </div>}
          </>}
          {tab === 'history' && <><span className="market-tab-panel__icon"><FaHistory /></span><h2>{t('market.historyTitle')}</h2><p>{t('market.historyText')}</p>{tabData.history?.items?.length ? <div className="market-account-list">{tabData.history.items.map((entry) => <div className="market-account-list__row" key={entry.id}><span><strong>{t(`market.settlementStatus.${entry.action === 'sold' && entry.viaOffer ? 'soldViaOffer' : entry.action}`)}</strong><small>{[entry.itemName || entry.character, displayMarketBalance(entry.net || entry.price)].filter(Boolean).join(' · ')}</small></span><time>{entry.at}</time></div>)}</div> : <small className="market-tab-panel__empty">{marketStatus?.connected ? t('market.emptyHistory') : t('market.bridgePending')}</small>}</>}
        </div>
      )}

      {tab !== 'market' && <div className="market-how"><div className="market-how__icon"><FaShieldAlt /></div><div><h2>{t('market.howTitle')}</h2><p>{t('market.howText')}</p></div><Link to="/guides">{t('market.readGuide')} <span aria-hidden="true">→</span></Link></div>}

      {listingPreview && tab === 'market' && !selected && <ListingPreview key={listingPreview.item.id} preview={listingPreview} onDismiss={() => setListingPreview(null)} />}
      {selected && (
        <div className="market-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setSelected(null)}>
          <section className="market-modal" role="dialog" aria-modal="true" aria-labelledby="market-modal-title">
            <button type="button" className="market-modal__close" onClick={() => setSelected(null)} aria-label={t('market.close')}><FaTimes /></button>
            <span className={`market-card__art market-card__art--${selected.tone}`}><span className="market-card__art-ring" /><ItemArtImage className="market-card__art-image" item={selected} alt="" /><span className="market-card__art-caption">{t(`market.category.${selected.category}`)}</span></span>
            <p className="market-kicker">{selected.className} · {selected.level}</p>
            <h2 id="market-modal-title">{selected.name}</h2>
            <ul className="market-modal__option-list">{listingOptionLines(selected).map((line, index) => <li key={index}>{line}</li>)}</ul>
            <ItemFacts item={selected} />
            <div className="market-modal__meta"><span>{t('market.published')}: <strong>{selected.age}</strong></span></div>
            <div className="market-modal__price"><CurrencyIcon currency={selected.currency} />{displayPrice(selected)}</div>
            <div className="market-modal__actions"><button type="button" className="market-primary" onClick={() => { setPurchaseListing(selected); setSelected(null); }}>{t('market.buy')}</button><button type="button" className="market-secondary" onClick={() => openOffer(selected)}>{t('market.makeOffer')}</button></div>
            <small className="market-modal__preview">{marketStatus?.connected ? t('market.liveText') : t('market.previewText')}</small>
          </section>
        </div>
      )}

      {purchaseListing && (
        <div className="market-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setPurchaseListing(null)}>
          <section className="market-trade-dialog" role="dialog" aria-modal="true" aria-labelledby="market-buy-title">
            <button type="button" className="market-modal__close" onClick={() => setPurchaseListing(null)} aria-label={t('market.close')}><FaTimes /></button>
            <aside className="market-trade-dialog__item">
              <span className={`market-card__art market-card__art--${purchaseListing.tone || 'steel'}`}><span className="market-card__art-ring" /><ItemArtImage className="market-card__art-image" item={purchaseListing} alt="" /><span className="market-card__art-caption">{t(`market.category.${purchaseListing.category}`)}</span></span>
              <h3>{purchaseListing.name}</h3>
              <strong>{purchaseListing.className} · {purchaseListing.level}</strong>
              <p>{purchaseListing.options}</p>
              <ItemFacts item={purchaseListing} />
            </aside>
            <div className="market-trade-dialog__body">
              <header className="market-trade-dialog__heading"><span className="market-trade-dialog__icon"><CurrencyIcon currency={purchaseListing.currency} /></span><div><h2 id="market-buy-title">{t('market.buyDialogTitle')}</h2><strong>{purchaseListing.name}</strong><p>{t('market.buyDialogSubtitle')}</p></div></header>
              <h3 className="market-trade-dialog__section-title">{isJewelCurrency(purchaseListing.currency) ? t('market.payAllTogether') : t('market.sellerPrice')}</h3>
              <div className="market-trade-dialog__breakdown">
                {getListingPriceParts(purchaseListing).map((part) => (
                  <div className="market-trade-dialog__breakdown-row" key={`${part.name}-${part.amount}`}><span><CurrencyIcon currency={part.currency} denomination={part.denomination || part.name} />{part.name}</span><strong>{Number(part.amount).toLocaleString('es-AR')}</strong><small>{isJewelCurrency(part.currency) ? t('market.bankBalanceUnknown') : ''}</small></div>
                ))}
              </div>
              {!marketStatus?.connected && <div className="market-trade-dialog__notice"><FaShieldAlt />{t('market.previewText')}</div>}
              <footer className="market-trade-dialog__actions">{(purchaseListing.preview || (marketStatus?.capabilities?.offer && purchaseListing.acceptOffers)) && <button type="button" className="market-secondary" onClick={() => openOffer(purchaseListing)}>{t('market.offerYourPrice')}</button>}<button type="button" className="market-primary" onClick={() => { setPurchaseListing(null); onBuy(purchaseListing); }}><FaStore />{t('market.buyAtPrice', { price: displayPrice(purchaseListing) })}</button></footer>
            </div>
          </section>
        </div>
      )}

      {editingListing && (
        <div className="market-modal-backdrop">
          <section className="market-modal market-modal--edit-price" role="dialog" aria-modal="true" aria-labelledby="market-edit-price">
            <button type="button" className="market-modal__close" disabled={Boolean(listingAction)} onClick={() => setEditingListing(null)} aria-label={t('market.close')}><FaTimes /></button>
            <div className="market-edit-price__item"><ItemArtImage item={editingListing} alt="" /><div><h2 id="market-edit-price">{t('market.editPrice')}</h2><strong>{editingListing.name}</strong></div></div>
            <p>{t('market.currentPrice')} <strong>{displayPrice(editingListing)}</strong></p>
            <form className="market-action-form" onSubmit={(event) => { event.preventDefault(); const price = buildPriceComponents(editedPrice); if (price.length && !listingAction) void maintainListing(editingListing, price); }}>
              <strong>{t('market.newPrice')}</strong>
              <CurrencyBasket value={editedPrice} onChange={setEditedPrice} allowedCurrencies={['zen', 'wcoinc', 'jewels']} t={t} />
              <MarketTaxPreview price={buildPriceComponents(editedPrice)} t={t} />
              {editError && <p role="alert" className="market-vault-warning">{editError}</p>}
              <button type="submit" className="market-primary" disabled={Boolean(listingAction) || !buildPriceComponents(editedPrice).length}>{t('market.savePrice')}</button>
            </form>
          </section>
        </div>
      )}

      {(publishOpen || offerListing) && (
        <div className="market-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && (setPublishOpen(false), setOfferListing(null))}>
          <section className={`market-modal${offerListing ? ' market-modal--offer' : ''}${publishOpen ? ' market-modal--publish' : ''}`} role="dialog" aria-modal="true" aria-labelledby="market-action-title">
            <button type="button" className="market-modal__close" onClick={() => { setPublishOpen(false); setOfferListing(null); }} aria-label={t('market.close')}><FaTimes /></button>
            {offerListing && <aside className="market-modal__offer-item"><span className={`market-card__art market-card__art--${offerListing.tone || 'steel'}`}><span className="market-card__art-ring" /><ItemArtImage className="market-card__art-image" item={offerListing} alt="" /><span className="market-card__art-caption">{t(`market.category.${offerListing.category}`)}</span></span><h3>{offerListing.name}</h3><strong>{offerListing.className} · {offerListing.level}</strong><p>{offerListing.options}</p><ItemFacts item={offerListing} /></aside>}
            <div className={offerListing ? 'market-modal__offer-content' : ''}>
              <p className="market-kicker">{publishOpen ? t('market.kicker') : t('market.makeOffer')}</p>
              <h2 id="market-action-title">{publishOpen ? t('market.publish') : t('market.makeOffer')}</h2>
            <form className="market-action-form" onSubmit={publishOpen ? submitPublish : submitOffer}>
              {publishOpen ? inventory.length ? <section className="market-vault-picker" aria-label={t('market.vaultTitle')}>
                <header className="market-vault-picker__heading"><div><strong>{t('market.vaultTitle')}</strong><small>{t('market.vaultPickerHint')}</small></div></header>
                <div className="market-vault-dual">
                  <VaultGrid items={gameVaultItems} bank="game" selectedId={selectedInventoryItem} onSelect={setSelectedInventoryItem} />
                  <div className="market-vault-transfer"><button type="button" aria-label={t('market.vaultMoveToWeb')} title={t('market.vaultMoveToWeb')} disabled={!selectedVaultItem || selectedVaultItem.source === 'site'} onClick={() => transferSelectedItem('site')}><FaArrowRight /></button><button type="button" aria-label={t('market.vaultMoveToGame')} title={t('market.vaultMoveToGame')} disabled={!selectedVaultItem || selectedVaultItem.source !== 'site'} onClick={() => transferSelectedItem('game')}><FaArrowLeft /></button></div>
                  <VaultGrid items={siteVaultItems} bank="site" selectedId={selectedInventoryItem} onSelect={setSelectedInventoryItem} />
                </div>
                <p className="market-vault-flow">{t(gameVaultAvailable ? 'market.vaultSaleHint' : 'market.webVaultOnly')}</p>{vaultTransferBusy && <div className="market-vault-transfer-message" role="status">{t('market.vaultTransferring')}</div>}{vaultTransferMessage && <div className="market-vault-transfer-message" role="alert">{vaultTransferMessage}</div>}
                {selectedVaultItem && <p className="market-vault-picker__selection">Seleccionado: <strong>{selectedVaultItem.name}</strong> · {selectedVaultItem.source === 'site' ? t('market.vaultReadyToSell') : t('market.vaultMoveBeforeSale')}</p>}
              </section> : <p className="market-action-form__item">{t('market.emptyInventory')}</p> : <p className="market-action-form__item">{offerListing?.name}<small>{t('market.askingPrice')}: {offerListing ? displayPrice(offerListing) : ''}</small></p>}
              {offerListing && <div className="market-offer-price"><span>{t('market.sellerPrice')}</span><strong>{displayPrice(offerListing)}</strong></div>}
              {publishOpen ? <>
                <h3 className="market-price-basket__title">{t('market.askingPrice')}</h3>
                <CurrencyBasket value={publishPriceParts} onChange={setPublishPriceParts} allowedCurrencies={['zen', 'wcoinc', 'jewels']} t={t} />
                {marketStatus?.capabilities?.listingRules && <MarketTaxPreview price={buildPriceComponents(publishPriceParts)} t={t} />}
                <div className="market-counteroffer-settings">{marketStatus.capabilities.offer ? <><button type="button" role="switch" aria-checked={acceptOffers}
                  className="market-counteroffer-settings__toggle" onClick={() => setAcceptOffers((current) => !current)}>
                  <span>{t('market.acceptOffers')}</span>
                  <span className="market-counteroffer-settings__track" aria-hidden="true" />
                </button>{acceptOffers && <><p>{t('market.offerCurrenciesHint')}</p><div className="market-price-currency-buttons">{['zen', 'wcoinc', 'jewels'].map((currency) => <button type="button" key={currency} aria-pressed={publishOfferCurrencies.includes(currency)} className={publishOfferCurrencies.includes(currency) ? 'is-selected' : ''} onClick={() => togglePublishOfferCurrency(currency)}>{currency === 'zen' ? 'Zen' : currency === 'wcoinc' ? t('market.credits') : t('market.jewels')}</button>)}</div></>}</> : <p>Las ofertas se habilitarán cuando el servidor pueda reservar y liquidar monedas con seguridad.</p>}</div>
              </> : <>
                <h3 className="market-price-basket__title">{t('market.yourOffer')}</h3>
                <div className="market-price-currency-buttons">{allowedOfferCurrencies(offerListing).map((currency) => <button type="button" key={currency} aria-pressed={offerPriceCurrencies.includes(currency)} className={offerPriceCurrencies.includes(currency) ? 'is-selected' : ''} onClick={() => toggleOfferPriceCurrency(currency)}>{currency === 'zen' ? 'Zen' : currency === 'wcoinc' ? t('market.credits') : t('market.jewels')}</button>)}</div>
                <CurrencyBasket value={offerPriceParts} onChange={setOfferPriceParts} allowedCurrencies={offerPriceCurrencies} t={t} />
                <div className="market-offer-reserve"><strong>{t('market.yourOffer')}</strong><span>{buildPriceComponents(offerPriceParts, offerPriceCurrencies).length ? displayPrice({ priceComponents: buildPriceComponents(offerPriceParts, offerPriceCurrencies) }) : '—'}</span></div>
                <div className="market-offer-info"><FaShieldAlt />{t('market.offerReserveHelp')}</div>
              </>}
              <button type="submit" className="market-primary" disabled={(publishOpen && (!inventory.length || !selectedInventoryItem || selectedVaultItem?.source !== 'site' || !buildPriceComponents(publishPriceParts).length || (acceptOffers && !publishOfferCurrencies.length))) || (offerListing && !buildPriceComponents(offerPriceParts, offerPriceCurrencies).length)}>{publishOpen ? t('market.confirmPublish') : t('market.sendOffer')}</button>
            </form>
            </div>
          </section>
        </div>
      )}

      {withdrawOpen && (
        <div className="market-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setWithdrawOpen(false)}>
          <section className="market-modal" role="dialog" aria-modal="true" aria-labelledby="market-withdraw-title">
            <button type="button" className="market-modal__close" onClick={() => setWithdrawOpen(false)} aria-label={t('market.close')}><FaTimes /></button>
            <p className="market-kicker">{t('market.tabWallet')}</p>
            <h2 id="market-withdraw-title">{t(withdrawOpen === 'deposit' ? 'market.deposit' : 'market.withdraw')}</h2>
            <form className="market-action-form" onSubmit={submitWithdrawal}>
              <label>{t('market.transferAmount')}<input type="number" min="1" step="1" required value={withdrawAmount} onChange={(event) => setWithdrawAmount(event.target.value)} /></label>
              <label>{t('market.currency')}<select value={marketCurrency} onChange={(event) => setMarketCurrency(event.target.value)}>
                {PRICE_COMPONENTS.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
              </select></label>
              <label>{t('market.character')}<select value={withdrawCharacter} onChange={(event) => setWithdrawCharacter(event.target.value)} required>
                <option value="">{t('market.character')}</option>
                {(tabData.wallet?.characters || []).map((name) => <option key={name}>{name}</option>)}
              </select></label>
              {walletError && <div role="alert" className="market-vault-transfer-message">{walletError}</div>}
              <button type="submit" className="market-primary" disabled={walletBusy || !withdrawCharacter}>{t(withdrawOpen === 'deposit' ? 'market.deposit' : 'market.confirmWithdraw')}</button>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
