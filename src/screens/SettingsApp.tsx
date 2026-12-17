import { MotiView } from 'moti';
import React, { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import {
  downloadAndInstall, getVersionInfo, isNativeAvailable, isNotificationAccessGranted,
  onDownloadProgress, openNotificationAccessSettings,
} from '../../modules/cora-launcher';
import { Glass } from '../components/Glass';
import { Icon, IconName } from '../components/Icon';
import { Text, TextInput } from '../components/Text';
import { select, tap } from '../haptics';
import { spring } from '../theme/tokens';
import { WallpaperView } from '../components/Wallpaper';
import { DEFAULTS, IconShape, Settings, useSettings } from '../hooks/useSettings';
import { TOP_INSET } from '../layout';
import { REPO, checkForUpdate } from '../updater';
import { wallpapers } from '../theme/themes';

const ACCENTS = ['#7B5CFF', '#4C9AFF', '#18C5D8', '#34C759', '#FFB020', '#FF6B6B', '#F06595', '#FFFFFF'];
const BG_PRESETS: [string, string][] = [
  ['#0A0F2C', '#2B1B6B'], ['#2A0F2E', '#E8744F'], ['#04141F', '#17A2A2'],
  ['#111111', '#333333'], ['#0F2027', '#2C5364'], ['#DCE8FF', '#FFE3EE'],
];

const PRESETS: { name: string; patch: Partial<Settings> }[] = [
  { name: 'Clássico', patch: { columns: 4, iconSize: 60, iconShape: 'squircle', showLabels: true, showDock: true, clockStyle: 'grande', widgetDay: true, widgetProgress: true } },
  { name: 'Compacto', patch: { columns: 5, iconSize: 54, iconShape: 'squircle', showLabels: true, showDock: true, clockStyle: 'compacto', widgetDay: false, widgetProgress: false } },
  { name: 'Minimal', patch: { columns: 4, iconSize: 60, iconShape: 'circle', showLabels: false, showDock: true, clockStyle: 'grande', widgetDay: false, widgetProgress: false } },
];

const isHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);

function Section({ title, icon, index, children }: { title: string; icon: IconName; index: number; children: React.ReactNode }) {
  const { glass, settings } = useSettings();
  return (
    <MotiView
      from={{ opacity: 0, translateY: 20 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={spring({ damping: 20, delay: 80 + index * 60 })}
      className="mb-6"
    >
      <View className="flex-row items-center mb-2 ml-1.5" style={{ gap: 8 }}>
        <Icon name={icon} size={12} color={settings.accent} />
        <Text className="text-caption" style={{ color: glass.muted, fontWeight: '700', letterSpacing: 1.2 }}>{title.toUpperCase()}</Text>
      </View>
      <Glass radius={22}>
        <View className="p-1.5">{children}</View>
      </Glass>
    </MotiView>
  );
}

function Row({ label, children, hint }: { label: string; children?: React.ReactNode; hint?: string }) {
  const { glass } = useSettings();
  return (
    <View className="flex-row items-center px-3.5 py-2.5" style={{ minHeight: 52 }}>
      <View className="flex-1 pr-2.5">
        <Text className="text-body" style={{ color: glass.text, fontWeight: '500' }}>{label}</Text>
        {!!hint && <Text className="text-caption mt-0.5" style={{ color: glass.muted }}>{hint}</Text>}
      </View>
      {children}
    </View>
  );
}

function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const { settings } = useSettings();
  return (
    <Row label={label} hint={hint}>
      <Switch value={value} onValueChange={(v) => { select(); onChange(v); }} trackColor={{ true: settings.accent }} accessibilityLabel={label} />
    </Row>
  );
}

function Segmented<T extends string | number>({ options, value, onChange }: { options: { label: string; value: T }[]; value: T; onChange: (v: T) => void }) {
  const { glass, settings } = useSettings();
  return (
    <View className="flex-row" style={{ gap: 6 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => { select(); onChange(o.value); }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            className="items-center justify-center rounded-xl border px-3"
            style={{ minHeight: 44, minWidth: 44, borderColor: glass.border, backgroundColor: on ? settings.accent : 'transparent' }}
          >
            <Text className="text-body" style={{ color: on ? '#fff' : glass.text, fontWeight: '600' }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function HexField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { glass } = useSettings();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <View style={styles.hexRow}>
      <View style={[styles.hexSwatch, { backgroundColor: isHex(text) ? text : '#888', borderColor: glass.border }]} />
      <TextInput
        value={text}
        onChangeText={(t) => {
          setText(t);
          if (isHex(t)) onChange(t);
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={7}
        style={[styles.hexInput, { color: glass.text, borderColor: isHex(text) ? glass.border : '#FF453A' }]}
      />
    </View>
  );
}

export function SettingsApp({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { settings, update, reset, glass } = useSettings();
  const [status, setStatus] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [access, setAccess] = useState(isNotificationAccessGranted());
  const version = getVersionInfo();

  useEffect(() => {
    if (visible) setAccess(isNotificationAccessGranted());
  }, [visible]);

  const runUpdate = async () => {
    setBusy(true);
    setStatus('Verificando…');
    try {
      const info = await checkForUpdate();
      if (!info) {
        setStatus('Você já está na versão mais recente.');
        return;
      }
      setStatus(`Baixando build ${info.build}…`);
      const off = onDownloadProgress((p) => setStatus(`Baixando build ${info.build}… ${p}%`));
      try {
        const r = await downloadAndInstall(info.url);
        setStatus(
          r === 'needs_permission'
            ? 'Permita “Instalar apps desconhecidos” para o Cora e toque em Atualizar de novo.'
            : 'Download concluído. Confirme a instalação.'
        );
      } finally {
        off();
      }
    } catch (e) {
      setStatus(`Falhou: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const confirmReset = () =>
    Alert.alert('Restaurar padrões?', 'Todas as personalizações voltam ao original.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Restaurar', style: 'destructive', onPress: reset },
    ]);

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <WallpaperView />
        <View style={[styles.header, { paddingTop: TOP_INSET + 10 }]}>
          <Text style={[styles.title, { color: '#fff' }]}>Ajustes do Cora</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar ajustes" style={[styles.done, { backgroundColor: settings.accent }]}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>OK</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          <Section title="Estilos prontos" icon="wand-magic-sparkles" index={0}>
            <View style={styles.presets}>
              {PRESETS.map((p) => (
                <Pressable key={p.name} onPress={() => { tap(); update(p.patch); }} style={[styles.preset, { borderColor: glass.border }]}>
                  <Text style={{ color: glass.text, fontWeight: '600' }}>{p.name}</Text>
                </Pressable>
              ))}
            </View>
          </Section>

          <Section title="Aparência" icon="palette" index={1}>
            <Row label="Tema">
              <Segmented value={settings.appearance} onChange={(v) => update({ appearance: v })} options={[{ label: 'Escuro', value: 'dark' }, { label: 'Claro', value: 'light' }]} />
            </Row>
            <Row label="Papel de parede" />
            <View style={styles.swatches}>
              {Object.entries(wallpapers).map(([k, w]) => (
                <Pressable
                  key={k}
                  onPress={() => { select(); update({ wallpaperKey: k, customBg: false }); }}
                  style={[styles.swatch, { backgroundColor: w.colors[1], borderColor: !settings.customBg && settings.wallpaperKey === k ? glass.text : 'transparent' }]}
                />
              ))}
            </View>
            <Toggle label="Cores de fundo personalizadas" value={settings.customBg} onChange={(v) => update({ customBg: v })} />
            {settings.customBg && (
              <View style={{ paddingHorizontal: 14, paddingBottom: 12 }}>
                <View style={styles.swatches}>
                  {BG_PRESETS.map(([a, b]) => (
                    <Pressable key={a + b} onPress={() => update({ bgColor1: a, bgColor2: b })} style={[styles.swatch, { backgroundColor: b, borderColor: a }]} />
                  ))}
                </View>
                <Text style={[styles.mini, { color: glass.muted }]}>Cor de cima</Text>
                <HexField value={settings.bgColor1} onChange={(v) => update({ bgColor1: v })} />
                <Text style={[styles.mini, { color: glass.muted }]}>Cor de baixo</Text>
                <HexField value={settings.bgColor2} onChange={(v) => update({ bgColor2: v })} />
              </View>
            )}
            <Row label="Cor de destaque" />
            <View style={styles.swatches}>
              {ACCENTS.map((c) => (
                <Pressable key={c} onPress={() => { select(); update({ accent: c }); }} style={[styles.swatch, { backgroundColor: c, borderColor: settings.accent === c ? glass.text : 'transparent' }]} />
              ))}
            </View>
            <View style={{ paddingHorizontal: 14, paddingBottom: 12 }}>
              <HexField value={settings.accent} onChange={(v) => update({ accent: v })} />
            </View>
          </Section>

          <Section title="Layout" icon="table-cells-large" index={2}>
            <Row label="Colunas">
              <Segmented value={settings.columns} onChange={(v) => update({ columns: v })} options={[{ label: '4', value: 4 }, { label: '5', value: 5 }, { label: '6', value: 6 }]} />
            </Row>
            <Row label="Tamanho dos ícones">
              <Segmented value={settings.iconSize} onChange={(v) => update({ iconSize: v })} options={[{ label: 'P', value: 50 }, { label: 'M', value: 58 }, { label: 'G', value: 66 }]} />
            </Row>
            <Row label="Formato dos ícones">
              <Segmented<IconShape> value={settings.iconShape} onChange={(v) => update({ iconShape: v })} options={[{ label: '◼︎', value: 'squircle' }, { label: '●', value: 'circle' }, { label: '▪︎', value: 'square' }]} />
            </Row>
            <Row label="Relógio">
              <Segmented value={settings.clockStyle} onChange={(v) => update({ clockStyle: v })} options={[{ label: 'Grande', value: 'grande' }, { label: 'Compacto', value: 'compacto' }]} />
            </Row>
            <Toggle label="Nomes dos apps" value={settings.showLabels} onChange={(v) => update({ showLabels: v })} />
            <Toggle label="Dock" value={settings.showDock} onChange={(v) => update({ showDock: v })} />
            <Toggle label="Widget de data" value={settings.widgetDay} onChange={(v) => update({ widgetDay: v })} />
            <Toggle label="Widget de progresso do dia" value={settings.widgetProgress} onChange={(v) => update({ widgetProgress: v })} />
          </Section>

          <Section title="Barra de status" icon="mobile-screen" index={3}>
            <Toggle label="Tela cheia" hint="Esconde a barra e os botões do Android; o Cora mostra a própria barra." value={settings.fullscreen} onChange={(v) => update({ fullscreen: v })} />
            <Toggle label="Relógio 24 horas" value={settings.status24h} onChange={(v) => update({ status24h: v })} />
            <Toggle label="Porcentagem da bateria" value={settings.showBatteryPct} onChange={(v) => update({ showBatteryPct: v })} />
          </Section>

          <Section title="Notificações" icon="bell" index={4}>
            <Row label="Acesso a notificações" hint={access ? 'Ativado: puxe do topo para ver.' : 'Necessário para a central de notificações do Cora.'}>
              <Pressable onPress={openNotificationAccessSettings} style={[styles.btn, { borderColor: glass.border }]}>
                <Text style={{ color: glass.text, fontWeight: '600' }}>{access ? 'Gerenciar' : 'Ativar'}</Text>
              </Pressable>
            </Row>
          </Section>

          <Section title="Atualizações" icon="cloud-arrow-down" index={5}>
            <Row label={`Versão ${version.versionName} (build ${version.versionCode})`} hint={`Fonte: github.com/${REPO}`} />
            <Toggle label="Verificar ao abrir" value={settings.autoUpdate} onChange={(v) => update({ autoUpdate: v })} />
            <Row label="Buscar atualização agora" hint={status || undefined}>
              <Pressable disabled={busy || !isNativeAvailable} onPress={runUpdate} style={[styles.btn, { borderColor: glass.border, opacity: busy ? 0.5 : 1 }]}>
                <Text style={{ color: glass.text, fontWeight: '600' }}>Atualizar</Text>
              </Pressable>
            </Row>
          </Section>

          <Pressable onPress={confirmReset} style={{ alignItems: 'center', padding: 14 }}>
            <Text style={{ color: '#FF453A', fontWeight: '600' }}>Restaurar padrões</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 10 },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  done: { paddingHorizontal: 20, minHeight: 44, justifyContent: 'center', borderRadius: 22 },
  content: { padding: 16, paddingBottom: 60 },
  sectionTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, marginBottom: 8, marginLeft: 6 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, minHeight: 48 },
  rowLabel: { fontSize: 15, fontWeight: '500' },
  seg: { flexDirection: 'row', gap: 6 },
  segItem: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, borderWidth: 1 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 14, paddingBottom: 10 },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3 },
  presets: { flexDirection: 'row', gap: 8, padding: 8 },
  preset: { flex: 1, minHeight: 52, justifyContent: 'center', borderRadius: 16, borderWidth: 1, alignItems: 'center' },
  btn: { paddingHorizontal: 16, minHeight: 44, justifyContent: 'center', borderRadius: 12, borderWidth: 1 },
  mini: { fontSize: 12, marginTop: 10, marginBottom: 6 },
  hexRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hexSwatch: { width: 34, height: 34, borderRadius: 10, borderWidth: 1 },
  hexInput: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, fontSize: 15, letterSpacing: 1 },
});
