import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Dimensions, FlatList, StyleSheet, View } from 'react-native';
import { InstalledApp, launchApp, openAppInfo, uninstallApp } from './modules/cora-launcher';
import { QuickPanel } from './src/components/QuickPanel';
import { SettingsProvider, useSettings } from './src/hooks/useSettings';
import { useApps } from './src/hooks/useApps';
import { DrawerScreen } from './src/screens/DrawerScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

const { width } = Dimensions.get('window');
const PAGES = ['home', 'drawer', 'settings'] as const;
const DOCK_PACKAGES_HINT = ['telefone', 'mensagens', 'câmera', 'navegador', 'phone', 'messag', 'camera', 'chrome'];

function Launcher() {
  const { theme } = useSettings();
  const { apps } = useApps();
  const [panel, setPanel] = useState(false);
  const pager = useRef<FlatList>(null);

  // Dock: tenta achar apps essenciais; se não achar, usa os 4 primeiros.
  const dock = useMemo(() => {
    const found = apps.filter((a) =>
      DOCK_PACKAGES_HINT.some((h) => (a.label + a.packageName).toLowerCase().includes(h))
    );
    return (found.length >= 4 ? found : apps).slice(0, 4);
  }, [apps]);

  const open = useCallback((app: InstalledApp) => launchApp(app.packageName), []);

  const options = useCallback((app: InstalledApp) => {
    Alert.alert(app.label, undefined, [
      { text: 'Informações do app', onPress: () => openAppInfo(app.packageName) },
      { text: 'Desinstalar', style: 'destructive', onPress: () => uninstallApp(app.packageName) },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  }, []);

  const render = ({ item }: { item: (typeof PAGES)[number] }) => (
    <View style={{ width }}>
      {item === 'home' && <HomeScreen dock={dock} onOpen={open} onLongPress={options} />}
      {item === 'drawer' && <DrawerScreen apps={apps} onOpen={open} onLongPress={options} />}
      {item === 'settings' && <SettingsScreen />}
    </View>
  );

  return (
    <LinearGradient colors={theme.background as [string, string]} style={styles.root}>
      <StatusBar style={theme.statusBar} />
      <FlatList
        ref={pager}
        data={PAGES as unknown as (typeof PAGES)[number][]}
        keyExtractor={(p) => p}
        renderItem={render}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
      />
      {/* Área de toque no topo abre o painel rápido */}
      <View style={styles.topHandle} onTouchEnd={() => setPanel(true)} />
      <QuickPanel visible={panel} onClose={() => setPanel(false)} />
    </LinearGradient>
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
  root: { flex: 1 },
  topHandle: { position: 'absolute', top: 0, left: 0, right: 0, height: 28 },
});
