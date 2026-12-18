import React, { useEffect, useState } from 'react';
import { StatusBar, View } from 'react-native';
import * as NavigationBar from 'expo-navigation-bar';
import { activateKeepAwakeAsync } from 'expo-keep-awake';
import { GameScreen } from './src/screens/GameScreen';
import { Menu } from './src/screens/Menu';
import { ErrorBoundary, ErrorScreen } from './src/screens/ErrorScreen';
import { BIKES } from './src/game/physics';
import { nextMode, readTrace, Trace } from './src/trace';
import { DEFAULT_SAVED, loadSaved, saveSaved, Saved } from './src/storage';

export default function App() {
  const [saved, setSaved] = useState<Saved>(DEFAULT_SAVED);
  const [playing, setPlaying] = useState(false);
  const [fatal, setFatal] = useState('');
  const [mode, setMode] = useState(0);
  const [last, setLast] = useState<Trace | null>(null);

  useEffect(() => {
    loadSaved().then(setSaved);
    readTrace().then(setLast);
    NavigationBar.setVisibilityAsync('hidden').catch(() => {});
    activateKeepAwakeAsync().catch(() => {});
    // erro fatal de JS vira tela de erro (com o texto) em vez de fechar o app
    const EU = (globalThis as any).ErrorUtils;
    const prev = EU?.getGlobalHandler?.();
    EU?.setGlobalHandler?.((e: any, isFatal?: boolean) => {
      setPlaying(false);
      setFatal(String(e?.stack ?? e) + (isFatal ? '\n(fatal)' : ''));
    });
    return () => {
      if (prev) EU?.setGlobalHandler?.(prev);
    };
  }, []);

  const update = (p: Partial<Saved> | ((cur: Saved) => Partial<Saved>)) => {
    setSaved((cur) => {
      const n = { ...cur, ...(typeof p === 'function' ? p(cur) : p) };
      saveSaved(n);
      return n;
    });
  };

  const bike = saved.best >= (BIKES[saved.bike]?.unlock ?? 0) ? saved.bike : 0;

  return (
    <View style={{ flex: 1, backgroundColor: '#0b1220' }}>
      <StatusBar hidden />
      {fatal ? (
        <ErrorScreen message={fatal} onBack={() => setFatal('')} />
      ) : (
        <ErrorBoundary onError={() => setPlaying(false)}>
          {playing ? (
            <GameScreen
              colorIdx={saved.color}
              bikeIdx={bike}
              mode={mode}
              best={saved.best}
              onExit={() => setPlaying(false)}
              onFinish={(score, wheelie) =>
                update((cur) => ({ best: Math.max(cur.best, Math.floor(score)), bestWheelie: Math.max(cur.bestWheelie, wheelie) }))
              }
            />
          ) : (
            <Menu saved={{ ...saved, bike }} onPlay={async () => {
              const t = await readTrace();
              setLast(t);
              setMode(nextMode(t));
              setPlaying(true);
            }}
            last={last} onColor={(i) => update({ color: i })} onBike={(i) => update({ bike: i })} />
          )}
        </ErrorBoundary>
      )}
    </View>
  );
}
