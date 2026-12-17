import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Animated, FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';
import { InstalledApp, launchApp, openAppInfo, uninstallApp } from './modules/cora-launcher';
import { ControlCenter } from './src/components/ControlCenter';
import { Dock } from './src/components/Dock';
import { PageDots } from './src/components/PageDots';
import { WallpaperView } from './src/components/Wallpaper';
import { SettingsProvider, useSettings } from './src/hooks/useSettings';
import { useApps } from './src/hooks/useApps';
import { HomePage, pageCapacity } from './src/screens/HomePage';
import { LibraryPage } from './src/screens/LibraryPage';

const DOCK_HINTS = ['phone', 'telefone', 'dialer', 'messag', 'mensagen', 'camera', 'câmera', 'chrome', 'browser', 'navegador'];

type Page = { key: string; kind: 'home'; apps: InstalledApp[]; first: boolean } | { key: string; kind: 'library' };

function Launcher() {
  const { settings } = useSettings();
  const { apps } = useApps();
  const { width, height } = useWindowDimensions();
  const [cc, setCc] = useState(false);
  const scrollX = useRef(new Animated.Value(0)).current;

  const dock = useMemo(() => {
    const found = apps.filter((a) => DOCK_HINTS.some((h) => (a.label + a.packageName).toLowerCase().includes(h)));
    return (found.length >= 4 ? found : apps).slice(0, 4);
  }, [apps]);

  const pages = useMemo<Page[]>(() => {
    const rest = apps.filter((a) => !dock.includes(a));
    const out: Page[] = [];
    let i = 0;
    let n = 0;
    do {
      const cap = pageCapacity(height, settings.iconSize, n === 0);
      out.push({ key: `h${n}`, kind: 'home', apps: rest.slice(i, i + cap), first: n === 0 });
      i += cap;
      n++;
    } while (i < rest.length);
    out.push({ key: 'lib', kind: 'library' });
    return out;
  }, [apps, dock, height, settings.iconSize]);

  const open = useCallback((app: InstalledApp) => launchApp(app.packageName), []);
  const options = useCallback((app: InstalledApp) => {
    Alert.alert(app.label, undefined, [
      { text: 'Informações do app', onPress: () => openAppInfo(app.packageName) },
      { text: 'Remover app', style: 'destructive', onPress: () => uninstallApp(app.packageName) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <WallpaperView />
      <Animated.FlatList
        data={pages}
        keyExtractor={(p) => p.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
        renderItem={({ item }) => (
          <View style={{ width }}>
            {item.kind === 'home' ? (
              <HomePage apps={item.apps} first={item.first} onOpen={open} onLongPress={options} />
            ) : (
              <LibraryPage apps={apps} onOpen={open} onLongPress={options} />
            )}
          </View>
        )}
      />
      <PageDots count={pages.length} scrollX={scrollX} width={width} />
      <Dock apps={dock} onOpen={open} onLongPress={options} />
      {/* Toque no topo: Central de controle */}
      <View style={styles.topHandle} onTouchEnd={() => setCc(true)} />
      <ControlCenter visible={cc} onClose={() => setCc(false)} />
    </View>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <Launcher />
    </SettingsProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  topHandle: { position: 'absolute', top: 0, left: 0, right: 0, height: 30 },
});
