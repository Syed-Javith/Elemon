import { useEffect } from 'react';
import { ArenaScene } from './scene/ArenaScene';
import { BattleHUD } from './hud/BattleHUD';
import { DebugPanel } from './hud/DebugPanel';
import { TitleScreen } from './hud/screens/TitleScreen';
import { IntroScreen } from './hud/screens/IntroScreen';
import { HubScreen } from './hud/screens/HubScreen';
import { ChampionScreen } from './hud/screens/ChampionScreen';
import { TransitionOverlay, WorldHUD } from './hud/world/WorldHUD';
import { useWorld } from './store/worldStore';
import { useExplore } from './store/exploreStore';
import * as worldActions from './world/actions';
import { useGame } from './store/gameStore';
import { unlockAudio } from './audio/soundEngine';
import { useBattle, advanceMessage } from './store/battleStore';
import { useParty } from './store/partyStore';
import { useFx } from './store/fxStore';

if (import.meta.env.DEV) {
  (window as unknown as { __stores: unknown }).__stores = { useGame, useBattle, useParty, advanceMessage, useWorld, useExplore, worldActions, useFx };
}

function MuteButton() {
  const muted = useGame((s) => s.muted);
  const toggle = useGame((s) => s.toggleMute);
  return (
    <button className="mute-btn glass" onClick={toggle} title="Toggle sound (M)">
      {muted ? '🔇' : '🔊'}
    </button>
  );
}

export default function App() {
  const screen = useGame((s) => s.screen);

  useEffect(() => {
    const unlock = () => unlockAudio();
    const onKey = (e: KeyboardEvent) => {
      unlockAudio();
      if (e.key === 'm' || e.key === 'M') useGame.getState().toggleMute();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div className="app">
      <ArenaScene />
      <div className="overlay">
        {screen === 'title' && <TitleScreen />}
        {screen === 'intro' && <IntroScreen />}
        {screen === 'hub' && <HubScreen />}
        {screen === 'battle' && <BattleHUD />}
        {screen === 'champion' && <ChampionScreen />}
        {screen === 'world' && <WorldHUD />}
      </div>
      <TransitionOverlay />
      <DebugPanel />
      <MuteButton />
    </div>
  );
}
