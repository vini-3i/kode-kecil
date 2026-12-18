import React, { useEffect, useState } from 'react';
import { StatusBar, View } from 'react-native';
import * as NavigationBar from 'expo-navigation-bar';
import { activateKeepAwakeAsync } from 'expo-keep-awake';
import { GameScreen } from './src/screens/GameScreen';
import { Menu } from './src/screens/Menu';
import { DEFAULT_SAVED, loadSaved, saveSaved, Saved } from './src/storage';

export default function App() {
  const [saved, setSaved] = useState<Saved>(DEFAULT_SAVED);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    loadSaved().then(setSaved);
    NavigationBar.setVisibilityAsync('hidden').catch(() => {});
    activateKeepAwakeAsync().catch(() => {});
  }, []);

  const update = (p: Partial<Saved>) => {
    setSaved((cur) => {
      const n = { ...cur, ...p };
      saveSaved(n);
      return n;
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#0b1220' }}>
      <StatusBar hidden />
      {playing ? (
        <GameScreen
          colorIdx={saved.color}
          onExit={() => setPlaying(false)}
          onFinish={(score, wheelie) =>
            update({ best: Math.max(saved.best, Math.floor(score)), bestWheelie: Math.max(saved.bestWheelie, wheelie) })
          }
        />
      ) : (
        <Menu saved={saved} onPlay={() => setPlaying(true)} onColor={(i) => update({ color: i })} />
      )}
    </View>
  );
}
