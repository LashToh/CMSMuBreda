export const excellentFilters = [
  { key: 'max-life', badge: 'MHP', label: 'optionMaxLife', attributes: ['Maximum Health'] },
  { key: 'max-mana', badge: 'MMP', label: 'optionMaxMana', attributes: ['Maximum Mana'] },
  { key: 'damage-decrease', badge: 'DD', label: 'optionDamageDecrease', attributes: ['Armor Damage Decrease'] },
  { key: 'reflect', badge: 'REF', label: 'optionReflect', attributes: ['Damage Reflection'] },
  { key: 'defense-rate', badge: 'DSR', label: 'optionDefenseRate', attributes: ['Defense Rate (PvM)'] },
  { key: 'zen', badge: 'ZEN', label: 'optionZen', attributes: ['Money Drop Amount Rate'] },
  { key: 'excellent-damage', badge: 'EXE', label: 'optionExcellentDamage', attributes: ['Excellent Damage Chance'] },
  { key: 'damage', badge: 'DMG%', label: 'optionDamage', attributes: ['Physical Base Damage Increase', 'Wizardry Base Damage Increase'] },
  { key: 'damage-level', badge: 'DMG/LVL', label: 'optionDamageLevel', attributes: ['Physical Base Damage (min and max)', 'Wizardry Base Damage (min and max)'] },
  { key: 'speed', badge: 'ASPD', label: 'optionSpeed', attributes: ['Attack Speed Any'] },
  { key: 'recover-life', badge: 'RHP', label: 'optionRecoverLife', attributes: ['Health recover after Monster kill, multiplier of max health'] },
  { key: 'recover-mana', badge: 'RMP', label: 'optionRecoverMana', attributes: ['Mana recover after Monster kill, multiplier of max mana'] },
];

export function excellentOptionKeys(item) {
  const attributes = new Set();
  if (item.optionDetails?.length) {
    for (const option of item.optionDetails) {
      if (option.type === 'Excellent Option') attributes.add(option.attribute);
    }
  } else if (Array.isArray(item.options)) {
    for (const option of item.options) {
      const match = /^Excellent Option · (.+?) -?\d+(?:\.\d+)?%?$/.exec(option);
      if (match) attributes.add(match[1]);
    }
  }
  return excellentFilters.filter(({ attributes: matches }) => matches.some((attribute) => attributes.has(attribute))).map(({ key }) => key);
}
