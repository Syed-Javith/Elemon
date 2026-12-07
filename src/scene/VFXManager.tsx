import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { speciesHeight } from '../data/species';
import type { Side } from '../engine/turn';
import { useBattle } from '../store/battleStore';
import { gameClock } from '../store/cameraStore';
import { useFx, type VfxRequest } from '../store/fxStore';
import { useGame } from '../store/gameStore';
import { useParty } from '../store/partyStore';
import { planFor } from './vfx/vfxMap';
import { BATTLE_DIR, ENEMY_POS, PLAYER_POS } from './positions';
import {
  Aura,
  DragonSwirl,
  EnergyBall,
  Fireball,
  IceShards,
  Impact,
  LeafStorm,
  PsyRings,
  Lightning,
  RockFall,
  ShadowClaw,
  ShadowOrb,
  Sludge,
  VoidOrb,
  WaterBeam,
  WindRings,
  type EffectProps,
} from './vfx/effects';

function chest(side: Side): THREE.Vector3 {
  const b = useBattle.getState();
  const inBattle = useGame.getState().screen === 'battle';
  if (!inBattle) {
    const mon = useParty.getState().mon;
    const h = mon ? speciesHeight(mon.speciesId) : 1;
    return new THREE.Vector3(0, h * 0.5, 0);
  }
  const mon = side === 'player' ? b.player : b.enemy;
  const h = mon ? speciesHeight(mon.speciesId) : 1;
  const base = side === 'player' ? PLAYER_POS : ENEMY_POS;
  // Nudge toward the opponent so effects start in front of the creature.
  const dir = side === 'player' ? BATTLE_DIR : BATTLE_DIR.clone().multiplyScalar(-1);
  return base.clone().addScaledVector(dir, 0.35).add(new THREE.Vector3(0, h * 0.55, 0));
}

function Effect({ req }: { req: VfxRequest }) {
  const from = useMemo(() => chest(req.from), [req]);
  const to = useMemo(() => chest(req.to), [req]);
  const impactAt = planFor(req.kind, req.color).impactAt;
  const props: EffectProps = { req, from, to, impactAt };
  switch (req.kind) {
    case 'fireball':
      return <Fireball {...props} />;
    case 'energyBall':
      return <EnergyBall {...props} />;
    case 'shadowOrb':
      return <ShadowOrb {...props} />;
    case 'waterBeam':
      return <WaterBeam {...props} />;
    case 'leafStorm':
      return <LeafStorm {...props} />;
    case 'lightning':
      return <Lightning {...props} />;
    case 'sludge':
      return <Sludge {...props} />;
    case 'dragonSwirl':
      return <DragonSwirl {...props} />;
    case 'windRings':
      return <WindRings {...props} />;
    case 'rockFall':
      return <RockFall {...props} />;
    case 'impact':
      return <Impact {...props} />;
    case 'buff':
      return <Aura {...props} mode="up" />;
    case 'debuff':
      return <Aura {...props} mode="down" />;
    case 'statusCloud':
      return <Aura {...props} mode="cloud" />;
    case 'heal':
      return <Aura {...props} mode="heal" />;
    case 'iceShards':
      return <IceShards {...props} />;
    case 'voidOrb':
      return <VoidOrb {...props} />;
    case 'shadowClaw':
      return <ShadowClaw {...props} />;
    case 'psyRings':
      return <PsyRings {...props} />;
  }
}

export function VFXManager() {
  const vfx = useFx((s) => s.vfx);
  useFrame(() => {
    const now = gameClock.t;
    for (const v of useFx.getState().vfx) if (now - v.start > v.duration + 0.05) useFx.getState().remove(v.id);
  });
  return (
    <group>
      {vfx.map((v) => (
        <Effect key={v.id} req={v} />
      ))}
    </group>
  );
}
