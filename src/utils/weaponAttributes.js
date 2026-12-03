const WEAPON_ATTRIBUTES = [
  { id: 'FOR', aliases: ['FOR', 'STR'] },
  { id: 'AGI', aliases: ['AGI', 'DES', 'DEX'] },
  { id: 'INT', aliases: ['INT'] },
  { id: 'VIG', aliases: ['VIG', 'CON'] },
  { id: 'PRE', aliases: ['PRE', 'SAB', 'CHA'] },
];

export function getWeaponPrimaryAttribute(weapon) {
  const rawAttribute = String(weapon?.attr || weapon?.atributo || '').toUpperCase();
  const configuredAttribute = WEAPON_ATTRIBUTES.find(({ aliases }) => (
    aliases.some((alias) => rawAttribute.includes(alias))
  ));
  if (configuredAttribute) return configuredAttribute.id;

  const weaponName = String(weapon?.name || '').toLowerCase();
  if (/arco|rapieira|adaga|katana|faca/.test(weaponName)) return 'AGI';
  if (weaponName.includes('cajado')) return 'INT';
  return 'FOR';
}

export function getWeaponAttributeKey(weapon) {
  return getWeaponPrimaryAttribute(weapon).toLowerCase();
}
