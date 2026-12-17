import './global.css';
import { FontAwesome6 } from '@expo/vector-icons';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { ReduceMotion, ReducedMotionConfig } from 'react-native-reanimated';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, AppState, PanResponder, StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  InstalledApp, downloadAndInstall, launchApp, openAppInfo, setImmersive, uninstallApp,
} from './modules/cora-launcher';
import { Dock } from './src/components/Dock';
import { NotificationShade } from './src/components/NotificationShade';
import { PageDots } from './src/components/PageDots';
import { CoraStatusBar } from './src/components/StatusBar';
import { WallpaperView } from './src/components/Wallpaper';
import { SettingsProvider, useSettings } from './src/hooks/useSettings';
import { useApps } from './src/hooks/useApps';
import { HomePage, pageCapacity } from './src/screens/HomePage';
import { LibraryPage } from './src/screens/LibraryPage';
import { SettingsApp } from './src/screens/SettingsApp';
import { checkForUpdate } from './src/updater';

const DOCK_HINTS = ['phone', 'telefone', 'dialer', 'messag', 'mensagen', 'camera', 'câmera', 'chrome', 'browser', 'navegador'];
const SETTINGS_APP: InstalledApp = { packageName: 'cora.settings', label: 'Ajustes', icon: '', glyph: 'gear' };
const PULL_ZONE = 140; // altura (px) do topo de onde o gesto de puxar começa

type Page = { key: string; kind: 'home'; apps: InstalledApp[]; first: boolean } | { key: string; kind: 'library' };

function Launcher() {
  const { settings } = useSettings();
  const { apps } = useApps();
  const { width, height } = useWindowDimensions();
  const [showSettings, setShowSettings] = useState(false);
  const [shadeOpen, setShadeOpen] = useState(false);
  const scrollX = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current; // 0 fechado .. 1 aberto
  const shadeH = height * 0.82;

  // ---- Tela cheia ----
  useEffect(() => {
    setImmersive(settings.fullscreen);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setImmersive(settings.fullscreen));
    return () => sub.remove();
  }, [settings.fullscreen]);

  // ---- Atualização automática ----
  useEffect(() => {
    if (!settings.autoUpdate) return;
    checkForUpdate()
      .then((info) => {
        if (!info) return;
        Alert.alert('Atualização disponível', `${info.name}${info.notes ? `\n\n${info.notes}` : ''}`, [
          { text: 'Depois', style: 'cancel' },
          { text: 'Atualizar', onPress: () => downloadAndInstall(info.url).catch(() => {}) },
        ]);
      })
      .catch(() => {}); // sem internet ou limite do GitHub: ignora
    // verifica só uma vez por abertura
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Central de notificações (puxar do topo) ----
  const openShade = useCallback(() => {
    setShadeOpen(true);
    Animated.spring(progress, { toValue: 1, useNativeDriver: true, bounciness: 0, speed: 16 }).start();
  }, [progress]);
  const closeShade = useCallback(() => {
    Animated.timing(progress, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setShadeOpen(false));
  }, [progress]);

  const pull = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) =>
          g.y0 < PULL_ZONE && g.dy > 10 && Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
        onPanResponderGrant: () => setShadeOpen(true),
        onPanResponderMove: (_, g) => progress.setValue(Math.max(0, Math.min(1, g.dy / shadeH))),
        onPanResponderRelease: (_, g) => (g.dy > shadeH * 0.2 || g.vy > 0.6 ? openShade() : closeShade()),
        onPanResponderTerminate: closeShade,
      }),
    [progress, shadeH, openShade, closeShade]
  );

  // ---- Apps e páginas ----
  const dock = useMemo(() => {
    const found = apps.filter((a) => DOCK_HINTS.some((h) => (a.label + a.packageName).toLowerCase().includes(h)));
    return (found.length >= 4 ? found : apps).slice(0, 4);
  }, [apps]);

  const pages = useMemo<Page[]>(() => {
    const rest = [SETTINGS_APP, ...apps.filter((a) => !dock.includes(a))];
    const out: Page[] = [];
    let i = 0;
    let n = 0;
    do {
      const cap = pageCapacity(height, width, settings, n === 0);
      out.push({ key: `h${n}`, kind: 'home', apps: rest.slice(i, i + cap), first: n === 0 });
      i += cap;
      n++;
    } while (i < rest.length);
    out.push({ key: 'lib', kind: 'library' });
    return out;
  }, [apps, dock, height, width, settings]);

  const open = useCallback((app: InstalledApp) => {
    if (app.packageName === SETTINGS_APP.packageName) setShowSettings(true);
    else launchApp(app.packageName);
  }, []);

  const options = useCallback((app: InstalledApp) => {
    if (app.packageName === SETTINGS_APP.packageName) return;
    Alert.alert(app.label, undefined, [
      { text: 'Informações do app', onPress: () => openAppInfo(app.packageName) },
      { text: 'Remover app', style: 'destructive', onPress: () => uninstallApp(app.packageName) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }, []);

  return (
    <View style={styles.root} {...pull.panHandlers}>
      <StatusBar hidden={settings.fullscreen} style="light" />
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
      {settings.showDock && <Dock apps={dock} onOpen={open} onLongPress={options} />}
      <CoraStatusBar />
      <NotificationShade
        progress={progress}
        height={shadeH}
        open={shadeOpen}
        apps={apps}
        onClose={closeShade}
        onOpenSettings={() => {
          closeShade();
          setShowSettings(true);
        }}
      />
      <SettingsApp visible={showSettings} onClose={() => setShowSettings(false)} />
    </View>
  );
}

export default function App() {
  // Carrega Inter e os ícones Font Awesome antes de mostrar a interface (evita troca de fonte/ícone vazio).
  const [ready] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, ...FontAwesome6.font });
  if (!ready) return <View style={styles.root} />;
  return (
    <SettingsProvider>
      {/* Respeita "Remover animações" do Android (acessibilidade) */}
      <ReducedMotionConfig mode={ReduceMotion.System} />
      <Launcher />
    </SettingsProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
});
