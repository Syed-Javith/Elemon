// Original elemental type system for Elemon Arena.
export const TYPE_IDS = [
  'normal',
  'fire',
  'water',
  'grass',
  'electric',
  'rock',
  'flying',
  'ghost',
  'poison',
  'dragon',
  'fighting',
  'ice',
  'dark',
  'psychic',
] as const;

export type TypeId = (typeof TYPE_IDS)[number];

/** Attacker -> defender multipliers. Anything not listed is 1x. */
export const CHART: Partial<Record<TypeId, Partial<Record<TypeId, number>>>> = {
  normal: { rock: 0.5, ghost: 0 },
  fire: { grass: 2, ice: 2, fire: 0.5, water: 0.5, rock: 0.5, dragon: 0.5 },
  water: { fire: 2, rock: 2, water: 0.5, grass: 0.5, dragon: 0.5 },
  grass: { water: 2, rock: 2, fire: 0.5, grass: 0.5, flying: 0.5, poison: 0.5, dragon: 0.5 },
  electric: { water: 2, flying: 2, electric: 0.5, grass: 0.5, dragon: 0.5, rock: 0 },
  rock: { fire: 2, flying: 2, ice: 2, fighting: 0.5 },
  flying: { grass: 2, fighting: 2, rock: 0.5, electric: 0.5 },
  ghost: { ghost: 2, psychic: 2, normal: 0, poison: 0.5, dark: 0.5 },
  poison: { grass: 2, poison: 0.5, rock: 0.5, ghost: 0.5 },
  dragon: { dragon: 2 },
  fighting: { normal: 2, rock: 2, ice: 2, dark: 2, flying: 0.5, poison: 0.5, psychic: 0.5, ghost: 0 },
  // Ice: shatters plants, wings and dragons; melts against fire and water, and against itself.
  ice: { grass: 2, flying: 2, dragon: 2, fire: 0.5, water: 0.5, ice: 0.5 },
  // Dark: preys on spirits and minds; disciplined fighters shrug it off.
  dark: { ghost: 2, psychic: 2, fighting: 0.5, dark: 0.5 },
  // Psychic: overpowers fighters and toxins; cannot reach the dark.
  psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0 },
};

export function singleMultiplier(attack: TypeId, defend: TypeId): number {
  return CHART[attack]?.[defend] ?? 1;
}

export function typeMultiplier(attack: TypeId, defenders: readonly TypeId[]): number {
  return defenders.reduce((m, d) => m * singleMultiplier(attack, d), 1);
}

export const TYPE_COLORS: Record<TypeId, string> = {
  normal: '#b8b29a',
  fire: '#ff7a2f',
  water: '#3d8bff',
  grass: '#4cc85a',
  electric: '#ffd23d',
  rock: '#b99a5b',
  flying: '#9db4ff',
  ghost: '#7a5cc9',
  poison: '#b157d6',
  dragon: '#6a4dff',
  fighting: '#d2483d',
  ice: '#7fdcec',
  dark: '#5a4660',
  psychic: '#ff5fa8',
};

export function effectivenessText(mult: number, defenderName: string): string | null {
  if (mult === 0) return `It doesn't affect ${defenderName}...`;
  if (mult >= 2) return "It's super effective!";
  if (mult < 1) return "It's not very effective...";
  return null;
}
