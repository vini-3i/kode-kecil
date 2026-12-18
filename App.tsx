import './global.css';
import { FontAwesome6 } from '@expo/vector-icons';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { MotiView } from 'moti';
import { ReduceMotion, ReducedMotionConfig } from 'react-native-reanimated';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Animated, AppState, BackHandler, FlatList, PanResponder, Pressable, StyleSheet, View, useWindowDimensions,
} from 'react-native';
import {
  InstalledApp, downloadAndInstall, launchApp, openAppInfo, setImmersive, uninstallApp,
} from './modules/cora-launcher';
import { AppMenu, DOCK_MAX } from './src/components/AppMenu';
import { PagerLock } from './src/components/Controls';
import { BadgeContext, useBadgeCounts } from './src/hooks/useBadges';
import { useNotifications } from './src/hooks/useNotifications';
import { AppInfoSheet } from './src/components/AppInfoSheet';
import { Rect } from './src/components/AppIcon';
import { useLaunchOverlay } from './src/components/LaunchOverlay';
import { Dock } from './src/components/Dock';
import { NotificationShade } from './src/components/NotificationShade';
import { PageDots } from './src/components/PageDots';
import { SearchOverlay } from './src/components/SearchOverlay';
import { SearchPill } from './src/components/SearchPill';
import { CoraStatusBar } from './src/components/StatusBar';
import { Text } from './src/components/Text';
import { WallpaperView } from './src/components/Wallpaper';
import { select, thud } from './src/haptics';
import { SettingsProvider, useSettings } from './src/hooks/useSettings';
import { useApps } from './src/hooks/useApps';
import { TOP_INSET } from './src/layout';
import { HomePage, pageCapacity } from './src/screens/HomePage';
import { LibraryPage } from './src/screens/LibraryPage';
import { Onboarding } from './src/screens/Onboarding';
import { SettingsApp } from './src/screens/SettingsApp';
import { TodayPage } from './src/screens/TodayPage';
import { spring } from './src/theme/tokens';
import { checkForUpdate } from './src/updater';

const DOCK_HINTS = ['phone', 'telefone', 'dialer', 'messag', 'mensagen', 'camera', 'câmera', 'chrome', 'browser', 'navegador'];
const SETTINGS_APP: InstalledApp = { packageName: 'cora.settings', label: 'Ajustes', icon: '', glyph: 'gear' };
const SHADE_ZONE = 90; // faixa do topo (px) que abre a central de notificações
const SEARCH_PULL = 90; // quanto puxar para baixo no meio da tela para abrir a busca

type Page =
  | { key: string; kind: 'today' }
  | { key: string; kind: 'home'; apps: InstalledApp[]; first: boolean }
  | { key: string; kind: 'library' };

function Launcher() {
  const { settings, update, trackLaunch } = useSettings();
  const { apps: allApps } = useApps();
  const { width, height } = useWindowDimensions();
  const [showSettings, setShowSettings] = useState(false);
  const [settingsPage, setSettingsPage] = useState<string | undefined>();
  const { items: notifItems } = useNotifications();
  const badges = useBadgeCounts(notifItems);
  const [shadeOpen, setShadeOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuApp, setMenuApp] = useState<InstalledApp | null>(null);
  const [infoApp, setInfoApp] = useState<InstalledApp | null>(null);
  const launch = useLaunchOverlay();
  const [editing, setEditing] = useState(false);
  const [pageIndex, setPageIndex] = useState(1);
  const [pagerLocked, setPagerLocked] = useState(false);
  const listRef = useRef<FlatList<Page>>(null);
  const scrollX = useRef(new Animated.Value(width)).current;
  const progress = useRef(new Animated.Value(0)).current; // 0 fechado .. 1 aberto
  const shadeH = height * 0.82;

  // ---- Tela cheia ----
  useEffect(() => {
    setImmersive(settings.fullscreen);
    // a Activity pode ainda não existir na primeira chamada: tenta de novo logo depois
    const t1 = setTimeout(() => setImmersive(settings.fullscreen), 400);
    const t2 = setTimeout(() => setImmersive(settings.fullscreen), 1500);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setImmersive(settings.fullscreen));
    return () => {
      sub.remove();
      clearTimeout(t1);
      clearTimeout(t2);
    };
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

  // ---- Apps, dock e páginas ----
  const apps = useMemo(() => allApps.filter((a) => !settings.hiddenPackages.includes(a.packageName)), [allApps, settings.hiddenPackages]);

  const autoDock = useMemo(() => {
    const found = apps.filter((a) => DOCK_HINTS.some((h) => (a.label + a.packageName).toLowerCase().includes(h)));
    return (found.length >= 4 ? found : apps).slice(0, 4);
  }, [apps]);

  const dock = useMemo(() => {
    if (!settings.dockPackages.length) return autoDock;
    const chosen = settings.dockPackages.map((p) => apps.find((a) => a.packageName === p)).filter(Boolean) as InstalledApp[];
    return chosen.length ? chosen : autoDock;
  }, [apps, autoDock, settings.dockPackages]);

  /** Apps da tela inicial: a escolha do usuário (em ordem) ou todos que não estão no dock. */
  const homeApps = useMemo(() => {
    const pool = [SETTINGS_APP, ...apps];
    if (settings.homePackages.length) {
      return settings.homePackages.map((p) => pool.find((a) => a.packageName === p)).filter(Boolean) as InstalledApp[];
    }
    const dockSet = new Set(dock.map((a) => a.packageName));
    return [SETTINGS_APP, ...apps.filter((a) => !dockSet.has(a.packageName))];
  }, [apps, dock, settings.homePackages]);

  const pages = useMemo<Page[]>(() => {
    const out: Page[] = [{ key: 'today', kind: 'today' }];
    let i = 0;
    let n = 0;
    do {
      const cap = pageCapacity(height, width, settings, n === 0);
      out.push({ key: `h${n}`, kind: 'home', apps: homeApps.slice(i, i + cap), first: n === 0 });
      i += cap;
      n++;
    } while (i < homeApps.length);
    out.push({ key: 'lib', kind: 'library' });
    return out;
  }, [homeApps, height, width, settings]);

  const goHome = useCallback(() => {
    listRef.current?.scrollToIndex({ index: 1, animated: settings.animations !== 'none' });
    setPageIndex(1);
  }, [settings.animations]);

  // ---- Voltar do Android: sai da edição, depois volta para a página inicial ----
  const stateRef = useRef({ editing, pageIndex, shadeOpen });
  stateRef.current = { editing, pageIndex, shadeOpen };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stateRef.current.editing) setEditing(false);
      else if (stateRef.current.pageIndex !== 1) goHome();
      return true; // um launcher nunca "fecha"
    });
    return () => sub.remove();
  }, [goHome]);

  // ---- Central de notificações (puxar do topo) e busca (puxar no meio) ----
  const openShade = useCallback(() => {
    setShadeOpen(true);
    Animated.spring(progress, { toValue: 1, useNativeDriver: true, bounciness: 0, speed: 16 }).start();
  }, [progress]);
  const closeShade = useCallback(() => {
    Animated.timing(progress, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setShadeOpen(false));
  }, [progress]);

  const gesture = useRef<'shade' | 'search' | 'up' | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const pagesRef = useRef(pages);
  pagesRef.current = pages;

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => {
          const steep = Math.abs(g.dy) > Math.abs(g.dx) * 1.6;
          const vertical = g.dy > 12 && steep;
          if (stateRef.current.shadeOpen) return false;
          // deslizar para cima na tela inicial abre a Biblioteca
          if (g.dy < -12 && steep) {
            const s = settingsRef.current;
            const pg = pagesRef.current[stateRef.current.pageIndex];
            if (s.swipeUp && !stateRef.current.editing && pg?.kind === 'home' && s.homeLayout !== 'list') {
              gesture.current = 'up';
              return true;
            }
            return false;
          }
          if (!vertical) return false;
          if (g.y0 < TOP_INSET + SHADE_ZONE) {
            gesture.current = 'shade';
            return true;
          }
          const s = settingsRef.current;
          const page = pagesRef.current[stateRef.current.pageIndex];
          // na lista a tela rola; lá o gesto de busca ficaria no caminho
          if (s.pullToSearch && !stateRef.current.editing && page?.kind === 'home' && s.homeLayout !== 'list' && g.y0 < height - 200) {
            gesture.current = 'search';
            return true;
          }
          return false;
        },
        onPanResponderGrant: () => {
          if (gesture.current === 'shade') setShadeOpen(true);
        },
        onPanResponderMove: (_, g) => {
          if (gesture.current === 'shade') progress.setValue(Math.max(0, Math.min(1, g.dy / shadeH)));
        },
        onPanResponderRelease: (_, g) => {
          if (gesture.current === 'shade') {
            if (g.dy > shadeH * 0.2 || g.vy > 0.6) openShade();
            else closeShade();
          } else if (gesture.current === 'search' && (g.dy > SEARCH_PULL || g.vy > 0.8)) {
            select();
            setSearchOpen(true);
          } else if (gesture.current === 'up' && (g.dy < -SEARCH_PULL || g.vy < -0.8)) {
            select();
            const last = pagesRef.current.length - 1;
            listRef.current?.scrollToIndex({ index: last, animated: settingsRef.current.animations !== 'none' });
            setPageIndex(last);
          }
          gesture.current = null;
        },
        onPanResponderTerminate: () => {
          if (gesture.current === 'shade') closeShade();
          gesture.current = null;
        },
      }),
    [progress, shadeH, openShade, closeShade, height]
  );

  // ---- Ações ----
  const openSettings = useCallback((page?: string) => {
    setSettingsPage(page);
    setShowSettings(true);
  }, []);

  const open = useCallback(
    (app: InstalledApp, rect?: Rect) => {
      if (app.packageName === SETTINGS_APP.packageName) {
        openSettings();
        return;
      }
      trackLaunch(app.packageName);
      if (settings.openAnimation && settings.animations !== 'none') launch.play(app, rect, () => launchApp(app.packageName));
      else launchApp(app.packageName);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trackLaunch, settings.openAnimation, settings.animations, launch.play]
  );

  const options = useCallback((app: InstalledApp) => {
    if (app.packageName !== SETTINGS_APP.packageName) setMenuApp(app);
  }, []);

  const onDoubleTap = useCallback(() => {
    const a = settings.doubleTap;
    if (a === 'search') setSearchOpen(true);
    else if (a === 'shade') openShade();
    else if (a === 'settings') openSettings();
  }, [settings.doubleTap, openShade, openSettings]);

  const startEditing = useCallback(() => {
    setEditing(true);
  }, []);

  const removeFromHome = useCallback(
    (app: InstalledApp) => {
      thud();
      const seed = settings.homePackages.length ? settings.homePackages : homeApps.map((a) => a.packageName);
      update({ homePackages: seed.filter((p) => p !== app.packageName) });
    },
    [homeApps, settings.homePackages, update]
  );

  const onHome = menuApp ? homeApps.some((a) => a.packageName === menuApp.packageName) : false;
  const inDock = !!menuApp && dock.some((a) => a.packageName === menuApp.packageName);
  // "Adicionar" só faz sentido quando o usuário já escolheu os apps da tela inicial
  const homeState: boolean | null = onHome ? true : settings.homePackages.length && !inDock ? false : null;

  const toggleHome = () => {
    if (!menuApp) return;
    if (onHome) removeFromHome(menuApp);
    else update({ homePackages: [...settings.homePackages, menuApp.packageName] });
    setMenuApp(null);
  };
  const toggleDock = () => {
    if (!menuApp) return;
    const current = settings.dockPackages.length ? settings.dockPackages : dock.map((a) => a.packageName);
    const next = inDock ? current.filter((p) => p !== menuApp.packageName) : [...current, menuApp.packageName].slice(0, DOCK_MAX);
    update({ dockPackages: next.length ? next : [] });
    setMenuApp(null);
  };
  const hideApp = (target: InstalledApp | null = menuApp) => {
    if (!target) return;
    update({
      hiddenPackages: [...settings.hiddenPackages, target.packageName],
      dockPackages: settings.dockPackages.filter((p) => p !== target.packageName),
      homePackages: settings.homePackages.filter((p) => p !== target.packageName),
    });
    setMenuApp(null);
  };
  const confirmUninstall = (target: InstalledApp | null = menuApp) => {
    const app = target;
    if (!app) return;
    setMenuApp(null);
    Alert.alert(`Desinstalar ${app.label}?`, 'O Android vai pedir a confirmação final.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Desinstalar', style: 'destructive', onPress: () => uninstallApp(app.packageName) },
    ]);
  };

  const onHomePage = pages[pageIndex]?.kind === 'home';

  return (
    <BadgeContext.Provider value={badges}>
    <PagerLock.Provider value={setPagerLocked}>
    <View style={styles.root} {...pan.panHandlers}>
      <StatusBar hidden={settings.fullscreen} style="light" />
      <WallpaperView />
      <Animated.FlatList
        ref={listRef as never}
        data={pages}
        keyExtractor={(p: Page) => p.key}
        horizontal
        pagingEnabled
        scrollEnabled={!pagerLocked}
        initialScrollIndex={1}
        getItemLayout={(_: unknown, index: number) => ({ length: width, offset: width * index, index })}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true })}
        onMomentumScrollEnd={(e: { nativeEvent: { contentOffset: { x: number } } }) => setPageIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        scrollEventThrottle={16}
        renderItem={({ item, index }: { item: Page; index: number }) => (
          <Animated.View
            style={
              settings.animations === 'none'
                ? { width }
                : {
                    width,
                    opacity: scrollX.interpolate({ inputRange: [(index - 1) * width, index * width, (index + 1) * width], outputRange: [0.35, 1, 0.35], extrapolate: 'clamp' }),
                    transform: [{ scale: scrollX.interpolate({ inputRange: [(index - 1) * width, index * width, (index + 1) * width], outputRange: [0.92, 1, 0.92], extrapolate: 'clamp' }) }],
                  }
            }
          >
            {item.kind === 'today' ? (
              <TodayPage apps={apps} onOpen={open} onLongPress={options} onOpenCentral={openShade} active={pageIndex === 0} onOpenSystem={() => openSettings('system')} />
            ) : item.kind === 'home' ? (
              <HomePage apps={item.apps} first={item.first} editing={editing} onOpen={open} onLongPress={options} onRemove={removeFromHome} onEdit={startEditing} onDoubleTap={onDoubleTap} />
            ) : (
              <LibraryPage apps={apps} onOpen={open} onLongPress={options} />
            )}
          </Animated.View>
        )}
      />
      {settings.showSearchPill && (
        // mantém o espaço sempre reservado para a altura das páginas não mudar
        <View style={{ opacity: onHomePage && !editing ? 1 : 0 }} pointerEvents={onHomePage && !editing ? 'auto' : 'none'}>
          <SearchPill onPress={() => setSearchOpen(true)} />
        </View>
      )}
      <PageDots count={pages.length} scrollX={scrollX} width={width} />
      {settings.showDock && <Dock apps={dock} onOpen={open} onLongPress={options} />}
      <CoraStatusBar />

      {editing && (
        <MotiView
          from={{ opacity: 0, translateY: -16 }}
          animate={{ opacity: 1, translateY: 0 }}
          transition={spring({ damping: 18 })}
          style={[styles.editBar, { top: TOP_INSET + 6 }]}
        >
          <Text style={{ color: '#fff', fontWeight: '600', fontSize: 14, flex: 1 }}>Toque em − para tirar um app da tela</Text>
          <Pressable onPress={() => { select(); setEditing(false); }} accessibilityRole="button" accessibilityLabel="Concluir edição" style={[styles.doneBtn, { backgroundColor: settings.accent }]}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>OK</Text>
          </Pressable>
        </MotiView>
      )}

      <NotificationShade
        progress={progress}
        height={shadeH}
        open={shadeOpen}
        apps={apps}
        onClose={closeShade}
        onOpenSettings={(page) => {
          closeShade();
          openSettings(page);
        }}
      />
      <SettingsApp visible={showSettings} initialPage={settingsPage} apps={allApps} onClose={() => setShowSettings(false)} />
      <SearchOverlay visible={searchOpen} apps={apps} onClose={() => setSearchOpen(false)} onOpen={open} onLongPress={options} />
      <AppMenu
        app={menuApp}
        inDock={inDock}
        dockFull={dock.length >= DOCK_MAX}
        onHome={homeState}
        onClose={() => setMenuApp(null)}
        onOpen={() => {
          const a = menuApp;
          setMenuApp(null);
          if (a) open(a);
        }}
        onInfo={() => {
          setInfoApp(menuApp);
          setMenuApp(null);
        }}
        onToggleDock={toggleDock}
        onToggleHome={toggleHome}
        onEditHome={() => {
          setMenuApp(null);
          goHome();
          setEditing(true);
        }}
        onHide={() => hideApp()}
        onUninstall={() => confirmUninstall()}
      />
      <AppInfoSheet
        app={infoApp}
        notifications={infoApp ? badges[infoApp.packageName] ?? 0 : 0}
        onClose={() => setInfoApp(null)}
        onOpen={open}
        onHide={(a) => { setInfoApp(null); hideApp(a); }}
        onUninstall={(a) => { setInfoApp(null); confirmUninstall(a); }}
      />
      {launch.node}
    </View>
    </PagerLock.Provider>
    </BadgeContext.Provider>
  );
}

function Root() {
  const { loaded, settings } = useSettings();
  if (!loaded) return <View style={styles.root} />;
  if (!settings.onboarded) return <Onboarding />;
  return <Launcher />;
}

export default function App() {
  // Carrega Inter e os ícones Font Awesome antes de mostrar a interface (evita troca de fonte/ícone vazio).
  const [ready] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, ...FontAwesome6.font });
  if (!ready) return <View style={styles.root} />;
  return (
    <SettingsProvider>
      {/* Respeita "Remover animações" do Android (acessibilidade) */}
      <ReducedMotionConfig mode={ReduceMotion.System} />
      <Root />
    </SettingsProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  editBar: {
    position: 'absolute', left: 14, right: 14, flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingLeft: 18, paddingRight: 6, minHeight: 56, borderRadius: 28, backgroundColor: 'rgba(20,20,30,0.85)',
  },
  doneBtn: { paddingHorizontal: 22, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
