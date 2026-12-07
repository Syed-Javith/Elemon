// Biome looks: sky, light, terrain colours, liquid, vegetation palettes and densities, particles, music.
// Each region layout points at one of these; renderers read them instead of hardcoded meadow constants.
import type { BiomeDef } from './types';

export const MEADOW_BIOME: BiomeDef = {
  id: 'meadow',
  sky: { bg: '#a8d0f0', fog: '#cfe2ef', fogNear: 55, fogFar: 175, hemiSky: '#dceeff', hemiGround: '#5a7a3a', hemi: 0.75, turbidity: 4.5, rayleigh: 1 },
  sun: { dir: [0.55, 0.75, 0.35], color: '#fff2dc', intensity: 2.5 },
  ground: {
    base: '#6fb14a', dry: '#a8bf55', dark: '#4e8f3a', forest: '#3f7432', path: '#c9a874', pathEdge: '#a8a060',
    shore: '#d8c890', mud: '#7a6a48', rock: '#8a8a82', peak: '#e8eef0', rockFrom: 6, peakFrom: 21,
  },
  liquid: { kind: 'water', color: '#3f9fd0', level: -0.45, opacity: 0.82 },
  veg: {
    leaf: ['#3f8f3a', '#58a83e', '#76b840', '#4a9a52'],
    pine: ['#2f6a3c', '#3a7a42', '#2a5e44'],
    trunk: ['#6a4a30', '#7a5636'],
    rock: ['#8e8e88', '#a09a90', '#7a7c80', '#9a9488'],
    bush: ['#3e8a36', '#4f9e3a', '#5aa648'],
    flower: ['#ffffff', '#ffd23a', '#ff7aa8', '#b88aff', '#ff6a4a', '#7ac8ff'],
    grass: ['#5fa642', '#74b84a', '#8cc252', '#6aae3e'],
    tall: ['#4f9a3a', '#5ea846', '#79b04a'],
    trees: 1, rocks: 1, bushes: 1, flowers: 1, grassAmount: 1, pineBias: 0.35, wind: 1, lilies: true,
  },
  particles: { kind: 'pollen', color: '#fff6c8', count: 260, size: 0.09 },
  music: 'meadow',
  ambience: { water: true },
  backdrop: 'meadow',
  step: 'grass',
};

export const BIOMES: Record<string, BiomeDef> = { meadow: MEADOW_BIOME };
