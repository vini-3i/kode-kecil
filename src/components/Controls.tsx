import * as Network from 'expo-network';
import React, { createContext, useContext, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Modal, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import {
  VolumeStream, getSystemInfo, openDndAccess, openPanel, openSystemSettings, openWriteSettings, setAutoBrightness,
  setAutoRotate, setBrightness, setDnd, setRingerMode, setScreenTimeout, setTorch, setVolume,
} from '../../modules/cora-launcher';
import { select, tap } from '../haptics';
import { useSettings } from '../hooks/useSettings';
import { useSystem } from '../hooks/useSystem';
import { Glass } from './Glass';
import { Icon, IconName } from './Icon';
import { Text } from './Text';

/** O pager de páginas usa isto para parar de rolar enquanto o dedo arrasta um slider. */
export const PagerLock = createContext<(locked: boolean) => void>(() => {});

const clamp = (v: number) => Math.max(0, Math.min(1, v));

function Slider({ label, icon, value, onChange }: { label: string; icon: IconName; value: number; onChange: (v: number, final: boolean) => void }) {
  const { settings, glass } = useSettings();
  const lock = useContext(PagerLock);
  const [drag, setDrag] = useState<number | null>(null);
  const width = useRef(1);
  const start = useRef(0);
  const cur = useRef(0);
  const sentAt = useRef(0);
  const cb = useRef(onChange);
  cb.current = onChange;
  const lockRef = useRef(lock);
  lockRef.current = lock;

  const pan = useMemo(() => {
    const push = (v: number, final = false) => {
      cur.current = v;
      setDrag(v);
      const now = Date.now();
      if (final || now - sentAt.current > 70) {
        sentAt.current = now;
        cb.current(v, final);
      }
    };
    const end = () => {
      lockRef.current(false);
      cb.current(cur.current, true);
      setDrag(null);
      select();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        lockRef.current(true);
        start.current = clamp(e.nativeEvent.locationX / width.current);
        push(start.current);
      },
      onPanResponderMove: (_, g) => push(clamp(start.current + g.dx / width.current)),
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  }, []);

  const v = drag ?? value;
  return (
    <View style={styles.sliderRow}>
      <View
        style={[styles.track, { backgroundColor: 'rgba(255,255,255,0.16)' }]}
        onLayout={(e: LayoutChangeEvent) => (width.current = e.nativeEvent.layout.width || 1)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(clamp(v + (e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1)), true)}
        {...pan.panHandlers}
      >
        <View pointerEvents="none" style={[styles.fill, { width: `${v * 100}%`, backgroundColor: settings.accent }]} />
        <View pointerEvents="none" style={styles.sliderContent}>
          <Icon name={icon} size={15} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '600', fontSize: 14, flex: 1, marginLeft: 10 }}>{label}</Text>
          <Text style={{ color: glass.text, fontWeight: '700', fontSize: 13 }}>{Math.round(v * 100)}%</Text>
        </View>
      </View>
    </View>
  );
}

type Act = { label: string; icon: IconName; run: () => void; primary?: boolean };

/** Diálogo de um atalho: mostra o estado e as opções (Wi-Fi, Bluetooth etc.). */
export function QuickDialog({ title, icon, status, note, actions, onClose }: { title: string; icon: IconName; status?: string; note?: string; actions: Act[]; onClose: () => void }) {
  const { glass, settings } = useSettings();
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fechar" />
      <View style={styles.center} pointerEvents="box-none">
        <Glass radius={28} intensity={80} style={{ width: '100%', maxWidth: 400 }}>
          <View style={{ padding: 22 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={[styles.dialogIcon, { backgroundColor: settings.accent }]}>
                <Icon name={icon} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: glass.text, fontSize: 20, fontWeight: '700' }}>{title}</Text>
                {!!status && <Text style={{ color: glass.muted, fontSize: 14, marginTop: 2 }}>{status}</Text>}
              </View>
            </View>
            {!!note && <Text style={{ color: glass.muted, fontSize: 13, lineHeight: 19, marginTop: 14 }}>{note}</Text>}
            <View style={{ gap: 8, marginTop: 18 }}>
              {actions.map((a) => (
                <Pressable
                  key={a.label}
                  onPress={() => { tap(); a.run(); }}
                  accessibilityRole="button"
                  style={[styles.action, a.primary ? { backgroundColor: settings.accent, borderColor: settings.accent } : { borderColor: glass.border }]}
                >
                  <Icon name={a.icon} size={15} color={a.primary ? '#fff' : glass.text} style={{ width: 22 }} />
                  <Text style={{ color: a.primary ? '#fff' : glass.text, fontWeight: '600', fontSize: 15 }}>{a.label}</Text>
                </Pressable>
              ))}
              <Pressable onPress={onClose} accessibilityRole="button" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: glass.muted, fontWeight: '600' }}>Fechar</Text>
              </Pressable>
            </View>
          </View>
        </Glass>
      </View>
    </Modal>
  );
}

const fmtTimeout = (ms: number) => (ms < 60000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60000)} min`);

type Tile = { key: string; label: string; icon: IconName; on?: boolean; sub?: string; press: () => void };

/**
 * Painel de controle do sistema: brilho e volumes (sliders) + atalhos.
 * Wi-Fi, Bluetooth, Dados, Avião, Não perturbe e Bateria abrem um diálogo com as opções;
 * Lanterna e Rotação alternam direto.
 */
export function ControlPanel({ live = false, compact = false, onLaunch, onOpenSystem }: { live?: boolean; compact?: boolean; onLaunch?: () => void; onOpenSystem?: () => void }) {
  const { glass, settings } = useSettings();
  const { state, refresh } = useSystem(live);
  const net = Network.useNetworkState();
  const [dialog, setDialog] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  const go = (action: string) => {
    setDialog(null);
    onLaunch?.();
    openSystemSettings(action);
  };
  const panel = (name: 'wifi' | 'internet' | 'volume' | 'nfc', fallback: string) => {
    setDialog(null);
    onLaunch?.();
    if (!openPanel(name)) openSystemSettings(fallback);
  };

  const ensureWrite = (r: string) => {
    if (r === 'needs_permission') setDialog('perm');
    return r === 'ok';
  };

  const wifiConnected = net?.type === Network.NetworkStateType.WIFI && !!net?.isConnected;
  const ringNext = ({ 2: 1, 1: 0, 0: 2 } as Record<number, 0 | 1 | 2>)[state.ringerMode] ?? 2;
  const ringName = { 2: 'Normal', 1: 'Vibrar', 0: 'Silencioso' }[state.ringerMode] ?? 'Normal';
  const tiles: Tile[] = [
    { key: 'wifi', label: 'Wi-Fi', icon: 'wifi', on: state.wifi, sub: state.wifi ? (wifiConnected ? 'Conectado' : 'Ligado') : 'Desligado', press: () => setDialog('wifi') },
    { key: 'bluetooth', label: 'Bluetooth', icon: 'bluetooth-b', on: state.bluetooth, sub: state.bluetooth ? 'Ligado' : 'Desligado', press: () => setDialog('bluetooth') },
    { key: 'data', label: 'Dados', icon: 'tower-cell', press: () => setDialog('data') },
    { key: 'airplane', label: 'Avião', icon: 'plane', press: () => setDialog('airplane') },
    {
      key: 'torch', label: 'Lanterna', icon: 'lightbulb', on: state.torch, sub: state.torch ? 'Ligada' : 'Desligada',
      press: () => {
        if (!setTorch(!state.torch)) setMsg('Este aparelho não tem lanterna disponível.');
        setTimeout(refresh, 150);
      },
    },
    {
      key: 'rotate', label: 'Rotação', icon: 'rotate', on: state.autoRotate, sub: state.autoRotate ? 'Automática' : 'Travada',
      press: () => {
        ensureWrite(setAutoRotate(!state.autoRotate));
        setTimeout(refresh, 150);
      },
    },
    {
      key: 'dnd', label: 'Não perturbe', icon: 'moon', on: state.dnd, sub: state.dnd ? 'Ligado' : 'Desligado',
      press: () => {
        if (!state.dndAccess) return setDialog('dndperm');
        setDnd(!state.dnd);
        setTimeout(refresh, 200);
      },
    },
    { key: 'battery', label: 'Bateria', icon: 'battery-half', press: () => setDialog('battery') },
    {
      key: 'ring', label: 'Som', icon: state.ringerMode === 0 ? 'bell-slash' : state.ringerMode === 1 ? 'vibrate' : 'bell', on: state.ringerMode !== 2, sub: ringName,
      press: () => {
        if (setRingerMode(ringNext) === 'needs_dnd_access') setDialog('dndperm');
        setTimeout(refresh, 200);
      },
    },
    { key: 'timeout', label: 'Tela', icon: 'mobile-screen', sub: fmtTimeout(state.screenTimeout), press: () => setDialog('timeout') },
    { key: 'location', label: 'Local', icon: 'location-dot', press: () => setDialog('location') },
    { key: 'nfc', label: 'NFC', icon: 'wifi', press: () => panel('nfc', 'android.settings.NFC_SETTINGS') },
  ];

  const sliders: { label: string; icon: IconName; value: number; apply: (v: number, final: boolean) => void }[] = [
    {
      label: 'Brilho', icon: 'sun', value: state.brightness,
      apply: (v, final) => {
        if (!ensureWrite(setBrightness(v)) && final) setMsg('');
        if (final) setTimeout(refresh, 150);
      },
    },
    ...(['music', 'ring', 'alarm'] as VolumeStream[])
      .slice(0, compact ? 1 : 3)
      .map((k) => ({
        label: { music: 'Mídia', ring: 'Toque', alarm: 'Alarme' }[k],
        icon: ({ music: 'volume-high', ring: 'bell', alarm: 'clock' } as Record<VolumeStream, IconName>)[k],
        value: state[k].max ? state[k].value / state[k].max : 0,
        apply: (v: number, final: boolean) => {
          const ok = setVolume(k, Math.round(v * state[k].max));
          if (!ok && final) setMsg('O Android bloqueou esse volume (modo Não perturbe?).');
          if (final) setTimeout(refresh, 150);
        },
      })),
  ];

  let dlg: React.ReactNode = null;
  const close = () => setDialog(null);
  if (dialog === 'wifi') {
    dlg = (
      <QuickDialog
        title="Wi-Fi" icon="wifi" onClose={close}
        status={state.wifi ? (wifiConnected ? 'Ligado e conectado' : 'Ligado, sem conexão') : 'Desligado'}
        note="Use o painel do Android para ligar, desligar e escolher a rede sem sair do Cora."
        actions={[
          { label: 'Abrir painel do Wi-Fi', icon: 'wifi', primary: true, run: () => panel('wifi', 'android.settings.WIFI_SETTINGS') },
          { label: 'Internet (Wi-Fi e dados)', icon: 'globe', run: () => panel('internet', 'android.settings.WIRELESS_SETTINGS') },
          { label: 'Configurações de Wi-Fi', icon: 'gear', run: () => go('android.settings.WIFI_SETTINGS') },
        ]}
      />
    );
  } else if (dialog === 'bluetooth') {
    dlg = (
      <QuickDialog
        title="Bluetooth" icon="bluetooth-b" onClose={close}
        status={state.bluetooth ? 'Ligado' : 'Desligado'}
        note="O Android não deixa apps ligarem o Bluetooth sozinhos. Toque abaixo para ligar, parear ou ver dispositivos."
        actions={[
          { label: 'Abrir Bluetooth', icon: 'bluetooth-b', primary: true, run: () => go('android.settings.BLUETOOTH_SETTINGS') },
          { label: 'Dispositivos conectados', icon: 'headphones', run: () => go('android.settings.BLUETOOTH_SETTINGS') },
        ]}
      />
    );
  } else if (dialog === 'data') {
    dlg = (
      <QuickDialog
        title="Dados móveis" icon="tower-cell" onClose={close}
        status={net?.type === Network.NetworkStateType.CELLULAR ? 'Usando dados móveis' : 'Não está usando dados móveis'}
        actions={[
          { label: 'Internet (Wi-Fi e dados)', icon: 'globe', primary: true, run: () => panel('internet', 'android.settings.WIRELESS_SETTINGS') },
          { label: 'Rede móvel e roaming', icon: 'gear', run: () => go('android.settings.DATA_ROAMING_SETTINGS') },
          { label: 'Uso de dados', icon: 'chart-simple', run: () => go('android.settings.DATA_USAGE_SETTINGS') },
        ]}
      />
    );
  } else if (dialog === 'airplane') {
    dlg = (
      <QuickDialog
        title="Modo avião" icon="plane" onClose={close}
        note="Desliga rádio, Wi-Fi e Bluetooth de uma vez. O Android pede que você mesmo ative."
        actions={[{ label: 'Abrir modo avião', icon: 'plane', primary: true, run: () => go('android.settings.AIRPLANE_MODE_SETTINGS') }]}
      />
    );
  } else if (dialog === 'dndperm') {
    dlg = (
      <QuickDialog
        title="Não perturbe" icon="moon" onClose={close}
        note="Para ligar o Não perturbe e silenciar o toque sem sair do Cora, o Android pede que você permita o acesso ao Não perturbe uma única vez."
        actions={[
          { label: 'Permitir acesso', icon: 'check', primary: true, run: () => { setDialog(null); onLaunch?.(); openDndAccess(); } },
          { label: 'Abrir Som e vibração', icon: 'volume-high', run: () => go('android.settings.SOUND_SETTINGS') },
        ]}
      />
    );
  } else if (dialog === 'battery') {
    const info = getSystemInfo();
    dlg = (
      <QuickDialog
        title="Bateria" icon="battery-half" onClose={close}
        status={`${Math.round(info.batteryLevel)}% · ${info.charging ? `Carregando${info.plugged ? ` (${info.plugged})` : ''}` : 'Na bateria'}`}
        note={`Temperatura ${info.temperature.toFixed(1).replace('.', ',')} °C · Saúde ${info.health} · Tensão ${info.voltage.toFixed(2).replace('.', ',')} V`}
        actions={[
          { label: 'Economia de bateria', icon: 'leaf', primary: true, run: () => go('android.settings.BATTERY_SAVER_SETTINGS') },
          { label: 'Mais detalhes (Sistema do Cora)', icon: 'microchip', run: () => { setDialog(null); onLaunch?.(); onOpenSystem?.(); } },
        ]}
      />
    );
  } else if (dialog === 'timeout') {
    const opts: [string, number][] = [['15 segundos', 15000], ['30 segundos', 30000], ['1 minuto', 60000], ['2 minutos', 120000], ['5 minutos', 300000], ['10 minutos', 600000]];
    dlg = (
      <QuickDialog
        title="Tela" icon="mobile-screen" onClose={close}
        status={`Apaga após ${fmtTimeout(state.screenTimeout)}`}
        actions={[
          ...opts.map(([label, ms]) => ({
            label, icon: (state.screenTimeout === ms ? 'circle-check' : 'circle') as IconName, primary: state.screenTimeout === ms,
            run: () => { if (ensureWrite(setScreenTimeout(ms))) setDialog(null); setTimeout(refresh, 150); },
          })),
          {
            label: state.autoBrightness ? 'Brilho automático: ligado' : 'Brilho automático: desligado', icon: 'wand-magic-sparkles' as IconName,
            run: () => { ensureWrite(setAutoBrightness(!state.autoBrightness)); setTimeout(refresh, 150); },
          },
        ]}
      />
    );
  } else if (dialog === 'location') {
    dlg = (
      <QuickDialog
        title="Localização" icon="location-dot" onClose={close}
        note="O Android não deixa apps ligarem a localização sozinhos."
        actions={[{ label: 'Abrir localização', icon: 'location-dot', primary: true, run: () => go('android.settings.LOCATION_SOURCE_SETTINGS') }]}
      />
    );
  } else if (dialog === 'perm') {
    dlg = (
      <QuickDialog
        title="Permissão necessária" icon="sliders" onClose={close}
        note="Para mudar brilho e rotação, o Android pede que você permita ao Cora “Modificar configurações do sistema”. É uma chave só, que você pode desligar quando quiser."
        actions={[{ label: 'Permitir agora', icon: 'check', primary: true, run: () => { setDialog(null); onLaunch?.(); openWriteSettings(); } }]}
      />
    );
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 8 }}>
        {sliders.map((s) => (
          <Slider key={s.label} label={s.label} icon={s.icon} value={s.value} onChange={s.apply} />
        ))}
      </View>
      <View style={styles.grid}>
        {tiles.map((t) => (
          <Pressable
            key={t.key}
            onPress={() => { tap(); t.press(); }}
            accessibilityRole="button"
            accessibilityLabel={t.label}
            accessibilityState={t.on === undefined ? undefined : { selected: t.on }}
            style={[styles.tile, { borderColor: t.on ? settings.accent : glass.border, backgroundColor: t.on ? settings.accent : 'rgba(255,255,255,0.07)' }]}
          >
            <Icon name={t.icon} size={18} color={t.on ? '#fff' : glass.text} />
            <Text numberOfLines={1} style={{ color: t.on ? '#fff' : glass.text, fontSize: 11.5, fontWeight: '600', marginTop: 6 }}>{t.label}</Text>
            {!!t.sub && <Text numberOfLines={1} style={{ color: t.on ? 'rgba(255,255,255,0.8)' : glass.muted, fontSize: 10.5 }}>{t.sub}</Text>}
          </Pressable>
        ))}
      </View>
      {!!msg && <Text style={{ color: glass.muted, fontSize: 12, textAlign: 'center' }}>{msg}</Text>}
      {dlg}
    </View>
  );
}

const styles = StyleSheet.create({
  sliderRow: { minHeight: 52 },
  track: { height: 52, borderRadius: 18, overflow: 'hidden', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  sliderContent: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '22.5%', minHeight: 76, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.55)' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialogIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1 },
});
