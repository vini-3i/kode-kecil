import { LinearGradient } from 'expo-linear-gradient';
import { MotiView } from 'moti';
import React, { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Share, StyleSheet, Switch, View } from 'react-native';
import {
  InstalledApp, SystemInfo, downloadAndInstall, getPreviousCrash, getSystemInfo, isDefaultLauncher, isNativeAvailable,
  openDndAccess, openUsageAccess, openWriteSettings, setAutoBrightness, setAutoRotate, setDnd, setRingerMode, setScreenTimeout,
  isNotificationAccessGranted, onDownloadProgress, openHomeSettings, openNotificationAccessSettings,
} from '../../modules/cora-launcher';
import { Glass } from '../components/Glass';
import { Icon, IconName } from '../components/Icon';
import { Text, TextInput } from '../components/Text';
import { WallpaperView } from '../components/Wallpaper';
import { select, tap } from '../haptics';
import {
  AnimationLevel, HomeLayout, IconShape, Settings, TODAY_WIDGETS, TodayWidget, WidgetKind, useSettings,
} from '../hooks/useSettings';
import { fmtDuration, useUsage } from '../hooks/useUsage';
import { useSystem } from '../hooks/useSystem';
import { TOP_INSET } from '../layout';
import { wallpapers } from '../theme/themes';
import { spring } from '../theme/tokens';
import { REPO, checkForUpdate } from '../updater';
import { formatVersion } from '../version';

const ACCENTS = ['#7B5CFF', '#4C9AFF', '#18C5D8', '#34C759', '#FFB020', '#FF6B6B', '#F06595', '#FFFFFF'];
const BG_PRESETS: [string, string][] = [
  ['#0A0F2C', '#2B1B6B'], ['#2A0F2E', '#E8744F'], ['#04141F', '#17A2A2'],
  ['#111111', '#333333'], ['#0F2027', '#2C5364'], ['#DCE8FF', '#FFE3EE'],
];
const PRESETS: { name: string; icon: IconName; patch: Partial<Settings> }[] = [
  { name: 'Clássico', icon: 'table-cells-large', patch: { homeLayout: 'grid', columns: 4, iconSize: 58, iconShape: 'squircle', showLabels: true, showDock: true, showSearchPill: true, clockStyle: 'grande', widgetLeft: 'date', widgetRight: 'day' } },
  { name: 'Compacto', icon: 'table-cells', patch: { homeLayout: 'grid', columns: 5, iconSize: 50, iconShape: 'squircle', showLabels: true, showDock: true, showSearchPill: false, clockStyle: 'compacto', widgetLeft: 'none', widgetRight: 'none' } },
  { name: 'Lista', icon: 'list', patch: { homeLayout: 'list', showDock: true, showSearchPill: true, clockStyle: 'compacto' } },
  { name: 'Foco', icon: 'bullseye', patch: { homeLayout: 'minimal', showDock: false, showSearchPill: false, animations: 'reduced' } },
];
const TODAY_LABELS: Record<TodayWidget, string> = {
  battery: 'Bateria', day: 'Progresso do dia', notifications: 'Notificações', frequent: 'Mais usados', shortcuts: 'Controles do sistema (brilho, volume, Wi-Fi…)',
};
const WIDGET_OPTIONS: { label: string; value: WidgetKind }[] = [
  { label: 'Data', value: 'date' }, { label: 'Dia', value: 'day' }, { label: 'Bateria', value: 'battery' }, { label: 'Nenhum', value: 'none' },
];
const ANIM_OPTIONS: { label: string; value: AnimationLevel }[] = [
  { label: 'Completas', value: 'full' }, { label: 'Reduzidas', value: 'reduced' }, { label: 'Nenhuma', value: 'none' },
];
const fmtTimeout = (ms: number) => (ms < 60000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60000)} min`);
const gb = (n: number) => `${(n / 1e9).toFixed(1).replace('.', ',')} GB`;
const TIMEOUTS: { label: string; value: number }[] = [
  { label: '15 s', value: 15000 }, { label: '30 s', value: 30000 }, { label: '1 min', value: 60000 }, { label: '5 min', value: 300000 }, { label: '10 min', value: 600000 },
];
const isHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);

type PageKey = 'root' | 'usage' | 'system' | 'appearance' | 'home' | 'dock' | 'today' | 'library' | 'motion' | 'status' | 'notifications' | 'backup' | 'updates' | 'about';
const PAGES: { key: Exclude<PageKey, 'root'>; title: string; icon: IconName; color: string; group: number; words: string }[] = [
  { key: 'appearance', title: 'Aparência', icon: 'palette', color: '#7B5CFF', group: 0, words: 'tema escuro claro papel de parede cor destaque ícones formato vidro blur fundo' },
  { key: 'home', title: 'Tela inicial', icon: 'house', color: '#4C9AFF', group: 0, words: 'layout grade lista minimal colunas relógio widgets dock busca saudação nomes' },
  { key: 'dock', title: 'Dock e apps', icon: 'grip', color: '#18C5D8', group: 0, words: 'dock apps ocultos histórico uso fixar' },
  { key: 'today', title: 'Hoje', icon: 'sun', color: '#FFB020', group: 0, words: 'painel hoje widgets bateria dia notificações controles' },
  { key: 'library', title: 'Biblioteca', icon: 'layer-group', color: '#34C759', group: 0, words: 'biblioteca categorias ordem a-z mais usados' },
  { key: 'motion', title: 'Gestos e movimento', icon: 'hand-pointer', color: '#F06595', group: 1, words: 'gestos puxar buscar animações vibração haptics movimento' },
  { key: 'status', title: 'Barra de status', icon: 'mobile-screen', color: '#8E8E93', group: 1, words: 'barra status tela cheia 24 horas bateria porcentagem' },
  { key: 'usage', title: 'Tempo de uso', icon: 'hourglass-half', color: '#FF9F0A', group: 1, words: 'tempo de uso tela hoje apps mais usados bem-estar digital' },
  { key: 'system', title: 'Sistema Android', icon: 'microchip', color: '#30B0C7', group: 1, words: 'sistema bateria armazenamento memória aparelho tela tempo brilho som toque vibrar não perturbe permissões modelo android' },
  { key: 'notifications', title: 'Notificações', icon: 'bell', color: '#FF453A', group: 1, words: 'notificações acesso central' },
  { key: 'backup', title: 'Backup', icon: 'floppy-disk', color: '#5E5CE6', group: 2, words: 'backup exportar importar configurações' },
  { key: 'updates', title: 'Atualizações', icon: 'cloud-arrow-down', color: '#0A84FF', group: 2, words: 'atualização atualizar versão github build' },
  { key: 'about', title: 'Sobre e diagnóstico', icon: 'circle-info', color: '#636366', group: 2, words: 'sobre diagnóstico erro versão boas-vindas tela inicial padrão' },
];

// ---------- peças ----------

function Group({ title, children, footer }: { title?: string; children: React.ReactNode; footer?: string }) {
  const { glass } = useSettings();
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={{ marginBottom: 24 }}>
      {!!title && <Text style={{ color: glass.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1.2, marginLeft: 18, marginBottom: 8 }}>{title.toUpperCase()}</Text>}
      <Glass radius={22}>
        {items.map((c, i) => (
          <View key={i}>
            {i > 0 && <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: glass.border, marginHorizontal: 16 }} />}
            {c}
          </View>
        ))}
      </Glass>
      {!!footer && <Text style={{ color: glass.muted, fontSize: 12.5, marginHorizontal: 18, marginTop: 8, lineHeight: 18 }}>{footer}</Text>}
    </View>
  );
}

function Row({ label, children, hint, stack }: { label: string; children?: React.ReactNode; hint?: string; stack?: boolean }) {
  const { glass } = useSettings();
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 10, minHeight: 52, flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'stretch' : 'center', gap: stack ? 10 : 0 }}>
      <View style={{ flex: stack ? undefined : 1, paddingRight: 10 }}>
        <Text style={{ color: glass.text, fontSize: 16, fontWeight: '500' }}>{label}</Text>
        {!!hint && <Text style={{ color: glass.muted, fontSize: 12.5, marginTop: 2 }}>{hint}</Text>}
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
    <View style={{ flexDirection: 'row', padding: 3, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.09)', borderWidth: StyleSheet.hairlineWidth, borderColor: glass.border }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => { select(); onChange(o.value); }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={{ flex: 1, minHeight: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, backgroundColor: on ? settings.accent : 'transparent' }}
          >
            <Text numberOfLines={1} style={{ color: on ? '#fff' : glass.text, fontWeight: on ? '700' : '500', fontSize: 13.5 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Button({ label, onPress, danger, disabled }: { label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  const { glass } = useSettings();
  return (
    <Pressable onPress={() => { tap(); onPress(); }} disabled={disabled} accessibilityRole="button" style={[styles.btn, { borderColor: danger ? '#FF453A' : glass.border, opacity: disabled ? 0.5 : 1 }]}>
      <Text style={{ color: danger ? '#FF453A' : glass.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

function NavRow({ title, icon, color, value, onPress }: { title: string; icon: IconName; color: string; value?: string; onPress: () => void }) {
  const { glass } = useSettings();
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={title} android_ripple={{ color: 'rgba(255,255,255,0.12)' }} style={styles.nav}>
      <View style={[styles.navIcon, { backgroundColor: color }]}>
        <Icon name={icon} size={16} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: glass.text, fontSize: 16.5, fontWeight: '600' }}>{title}</Text>
        {!!value && <Text numberOfLines={1} style={{ color: glass.muted, fontSize: 12.5, marginTop: 1 }}>{value}</Text>}
      </View>
      <Icon name="chevron-right" size={12} color={glass.muted} />
    </Pressable>
  );
}

/** Miniatura da tela inicial: mostra na hora o papel de parede, o destaque e o estilo dos ícones. */
function Preview() {
  const { settings, wallpaper, glass } = useSettings();
  const radius = { squircle: 9, circle: 16, square: 3 }[settings.iconShape];
  const tint = settings.iconStyle === 'tinted';
  const colors = ['#FF6B6B', '#FFA94D', '#51CF66', '#22B8CF', '#9775FA', '#F06595', '#4C6EF5', '#FFD43B'];
  return (
    <View style={styles.previewWrap}>
      <View style={[styles.phone, { borderColor: glass.border }]}>
        <LinearGradient colors={wallpaper.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <Text style={{ color: '#fff', fontSize: 26, fontWeight: '700', textAlign: 'center', marginTop: 16, letterSpacing: -1 }}>9:41</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingHorizontal: 12, marginTop: 12 }}>
          {colors.map((c) => (
            <View key={c} style={{ width: 26, height: 26, borderRadius: radius, backgroundColor: tint ? settings.accent : c, opacity: tint ? 0.85 : 1 }} />
          ))}
        </View>
        <View style={{ position: 'absolute', bottom: 8, left: 10, right: 10, height: 34, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.22)', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={{ width: 20, height: 20, borderRadius: radius * 0.8, backgroundColor: settings.accent }} />
          ))}
        </View>
      </View>
    </View>
  );
}

function HexField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { glass } = useSettings();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 34, height: 34, borderRadius: 10, borderWidth: 1, backgroundColor: isHex(text) ? text : '#888', borderColor: glass.border }} />
      <TextInput
        value={text}
        onChangeText={(t) => { setText(t); if (isHex(t)) onChange(t); }}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={7}
        accessibilityLabel="Código de cor hexadecimal"
        style={{ flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, fontSize: 15, letterSpacing: 1, color: glass.text, borderColor: isHex(text) ? glass.border : '#FF453A' }}
      />
    </View>
  );
}

function Swatches({ colors, value, onPick, label }: { colors: string[]; value: string; onPick: (c: string) => void; label: string }) {
  const { glass } = useSettings();
  return (
    <View style={styles.swatches}>
      {colors.map((c) => (
        <Pressable key={c} accessibilityLabel={`${label} ${c}`} accessibilityState={{ selected: value === c }} onPress={() => { select(); onPick(c); }} style={[styles.swatch, { backgroundColor: c, borderColor: value === c ? glass.text : 'transparent' }]} />
      ))}
    </View>
  );
}

// ---------- app ----------

export function SettingsApp({ visible, apps, onClose, initialPage }: { visible: boolean; apps: InstalledApp[]; onClose: () => void; initialPage?: string }) {
  const { settings, update, reset, glass, exportSettings, importSettings } = useSettings();
  const [page, setPage] = useState<PageKey>('root');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [access, setAccess] = useState(false);
  const [isHome, setIsHome] = useState(false);
  const [importText, setImportText] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const [crash, setCrash] = useState<string | null>(null);
  const version = formatVersion();

  useEffect(() => {
    if (!visible) return;
    setPage(PAGES.some((p) => p.key === initialPage) ? (initialPage as PageKey) : 'root');
    setQuery('');
    setAccess(isNotificationAccessGranted());
    setIsHome(isDefaultLauncher());
    setCrash(getPreviousCrash());
  }, [visible, initialPage]);

  const { state: sys, refresh: refreshSys } = useSystem(visible && page === 'system');
  const [info, setInfo] = useState<SystemInfo>(() => getSystemInfo());
  useEffect(() => {
    if (!visible || page !== 'system') return;
    setInfo(getSystemInfo());
    const id = setInterval(() => setInfo(getSystemInfo()), 5000);
    return () => clearInterval(id);
  }, [visible, page]);

  const { access: access2, usage } = useUsage(visible && (page === 'usage' || page === 'root'));
  const hidden = apps.filter((a) => settings.hiddenPackages.includes(a.packageName));
  const back = () => (page === 'root' ? onClose() : setPage('root'));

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
        setStatus(r === 'needs_permission' ? 'Permita “Instalar apps desconhecidos” para o Cora e toque em Atualizar de novo.' : 'Download concluído. Confirme a instalação.');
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
    Alert.alert('Restaurar padrões?', 'Todas as personalizações voltam ao original (o histórico de uso é mantido).', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Restaurar', style: 'destructive', onPress: () => { reset(); setPage('root'); } },
    ]);

  const layoutName = { grid: 'Grade', list: 'Lista', minimal: 'Minimal' }[settings.homeLayout];
  const meta = PAGES.find((p) => p.key === page);
  const summary = (k: PageKey): string | undefined => {
    switch (k) {
      case 'appearance': return `${wallpapers[settings.wallpaperKey]?.name ?? 'Personalizado'} · ${{ auto: 'tema automático', dark: 'escuro', light: 'claro' }[settings.appearance]}`;
      case 'home': return `${layoutName}${settings.homeLayout === 'grid' ? ` · ${settings.columns} colunas` : ''}`;
      case 'dock': return `${settings.dockPackages.length ? settings.dockPackages.length : 'Automático'} no dock · ${hidden.length} ocultos`;
      case 'today': return `${settings.todayWidgets.length} widgets`;
      case 'library': return settings.libraryCategories ? 'Por categoria' : settings.librarySort === 'az' ? 'Lista A–Z' : 'Mais usados';
      case 'motion': return `Animações ${{ full: 'completas', reduced: 'reduzidas', none: 'desligadas' }[settings.animations]}`;
      case 'status': return settings.fullscreen ? 'Tela cheia' : 'Barra do Android';
      case 'notifications': return access ? 'Acesso ativado' : 'Acesso desativado';
      case 'updates': return `Versão ${version.version}`;
      case 'about': return `Build ${version.build}`;
      case 'usage': return access2 ? `${fmtDuration(usage.reduce((t, u) => t + u.ms, 0))} hoje` : 'Precisa de acesso';
      case 'system': return `${Math.round(sys.brightness * 100)}% de brilho · tela ${fmtTimeout(sys.screenTimeout)}`;
      default: return undefined;
    }
  };
  const q = query.trim().toLowerCase();
  const found = q ? PAGES.filter((p) => `${p.title} ${p.words}`.toLowerCase().includes(q)) : [];

  let content: React.ReactNode;
  switch (page) {
    case 'root':
      content = (
        <>
          <Glass radius={26} style={{ marginBottom: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18 }}>
              <LinearGradient colors={[settings.accent, '#000000AA']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logo}>
                <Text style={{ color: '#fff', fontSize: 30, fontWeight: '700', letterSpacing: -1 }}>C</Text>
              </LinearGradient>
              <View style={{ flex: 1 }}>
                <Text style={{ color: glass.text, fontSize: 19, fontWeight: '700' }}>Cora Launcher</Text>
                <Text style={{ color: glass.muted, fontSize: 13, marginTop: 2 }}>{`Versão ${version.version}`}</Text>
                <Text style={{ color: glass.muted, fontSize: 12, marginTop: 1 }}>{`Build ${version.build}`}</Text>
              </View>
              <Pressable onPress={() => { tap(); setPage('updates'); }} accessibilityRole="button" accessibilityLabel="Atualizações" style={[styles.chip, { borderColor: glass.border }]}>
                <Icon name="cloud-arrow-down" size={12} color={settings.accent} />
                <Text style={{ color: glass.text, fontSize: 12.5, fontWeight: '600' }}>Atualizar</Text>
              </Pressable>
            </View>
          </Glass>

          {!isHome && isNativeAvailable && (
            <Pressable onPress={() => { tap(); openHomeSettings(); }} accessibilityRole="button" style={{ marginBottom: 14 }}>
              <Glass radius={22} style={{ borderWidth: 1, borderColor: settings.accent }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}>
                  <View style={[styles.navIcon, { backgroundColor: settings.accent }]}>
                    <Icon name="house-circle-check" size={16} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: glass.text, fontWeight: '700', fontSize: 16 }}>Definir como tela inicial</Text>
                    <Text style={{ color: glass.muted, fontSize: 13, marginTop: 2 }}>Faça o botão Início abrir o Cora.</Text>
                  </View>
                  <Icon name="chevron-right" size={12} color={glass.muted} />
                </View>
              </Glass>
            </Pressable>
          )}

          <Glass radius={16} style={{ marginBottom: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 48 }}>
              <Icon name="magnifying-glass" size={14} color={glass.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar nos ajustes"
                placeholderTextColor={glass.muted}
                accessibilityLabel="Buscar nos ajustes"
                style={{ flex: 1, color: glass.text, fontSize: 16, paddingVertical: 10, marginLeft: 10 }}
              />
              {!!query && (
                <Pressable onPress={() => setQuery('')} hitSlop={12} accessibilityLabel="Limpar busca">
                  <Icon name="circle-xmark" size={16} color={glass.muted} />
                </Pressable>
              )}
            </View>
          </Glass>

          {q ? (
            found.length ? (
              <Group title={`${found.length} resultado${found.length > 1 ? 's' : ''}`}>
                {found.map((p) => (
                  <NavRow key={p.key} title={p.title} icon={p.icon} color={p.color} value={summary(p.key)} onPress={() => { setQuery(''); setPage(p.key); }} />
                ))}
              </Group>
            ) : (
              <Text style={{ color: glass.muted, textAlign: 'center', marginTop: 20 }}>Nada encontrado para “{query}”.</Text>
            )
          ) : (
            <>
              <Group title="Estilos prontos">
                <View style={{ flexDirection: 'row', gap: 8, padding: 10 }}>
                  {PRESETS.map((p) => (
                    <Pressable key={p.name} onPress={() => { tap(); update(p.patch); }} accessibilityRole="button" accessibilityLabel={`Estilo ${p.name}`} style={[styles.preset, { borderColor: glass.border }]}>
                      <Icon name={p.icon} size={16} color={settings.accent} />
                      <Text style={{ color: glass.text, fontWeight: '600', fontSize: 12.5, marginTop: 6 }}>{p.name}</Text>
                    </Pressable>
                  ))}
                </View>
              </Group>
              {[0, 1, 2].map((g) => (
                <Group key={g}>
                  {PAGES.filter((p) => p.group === g).map((p) => (
                    <NavRow key={p.key} title={p.title} icon={p.icon} color={p.color} value={summary(p.key)} onPress={() => setPage(p.key)} />
                  ))}
                </Group>
              ))}
              <Pressable onPress={confirmReset} accessibilityRole="button" style={{ alignItems: 'center', justifyContent: 'center', minHeight: 52 }}>
                <Text style={{ color: '#FF453A', fontWeight: '600' }}>Restaurar padrões</Text>
              </Pressable>
            </>
          )}
        </>
      );
      break;

    case 'usage': {
      const total = usage.reduce((t, u) => t + u.ms, 0);
      const names = new Map(apps.map((a) => [a.packageName, a]));
      const rows = usage.filter((u) => names.has(u.packageName)).slice(0, 12);
      const top = rows[0]?.ms || 1;
      content = access2 ? (
        <>
          <Glass radius={26} style={{ marginBottom: 22 }}>
            <View style={{ padding: 22, alignItems: 'center' }}>
              <Text style={{ color: glass.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1.2 }}>TEMPO DE TELA HOJE</Text>
              <Text style={{ color: glass.text, fontSize: 44, fontWeight: '700', letterSpacing: -1.5, marginTop: 4 }}>{fmtDuration(total)}</Text>
              <Text style={{ color: glass.muted, fontSize: 13 }}>{`${rows.length} apps usados`}</Text>
            </View>
          </Glass>
          <Group title="Mais usados hoje">
            {rows.length ? (
              rows.map((u) => (
                <View key={u.packageName} style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text numberOfLines={1} style={{ color: glass.text, fontSize: 15.5, fontWeight: '500', flex: 1 }}>{names.get(u.packageName)!.label}</Text>
                    <Text style={{ color: glass.muted, fontSize: 13.5 }}>{fmtDuration(u.ms)}</Text>
                  </View>
                  <View style={{ height: 6, borderRadius: 3, backgroundColor: glass.border, overflow: 'hidden', marginTop: 8 }}>
                    <View style={{ height: 6, borderRadius: 3, width: `${Math.max(3, (u.ms / top) * 100)}%`, backgroundColor: settings.accent }} />
                  </View>
                </View>
              ))
            ) : (
              <Row label="Nenhum uso registrado ainda hoje" />
            )}
          </Group>
        </>
      ) : (
        <Group title="Tempo de uso" footer="O Android guarda esses dados no próprio aparelho; o Cora só os lê para mostrar aqui. Nada é enviado para fora.">
          <Row label="Ver o tempo de tela por app" hint="Precisa do acesso ao uso do aparelho (uma chave nos ajustes do Android).">
            <Button label="Ativar" onPress={openUsageAccess} />
          </Row>
        </Group>
      );
      break;
    }

    case 'system': {
      const usedPct = info.storageTotal ? ((info.storageTotal - info.storageFree) / info.storageTotal) * 100 : 0;
      const memPct = info.memTotal ? ((info.memTotal - info.memFree) / info.memTotal) * 100 : 0;
      const guard = (r: string) => {
        if (r === 'needs_permission') {
          Alert.alert('Permissão necessária', 'Permita ao Cora “Modificar configurações do sistema” (é só ligar uma chave).', [
            { text: 'Agora não', style: 'cancel' },
            { text: 'Abrir', onPress: () => openWriteSettings() },
          ]);
        }
        setTimeout(refreshSys, 200);
      };
      const bar = (pct: number, color: string) => (
        <View style={{ height: 8, borderRadius: 4, backgroundColor: glass.border, overflow: 'hidden', marginTop: 8 }}>
          <View style={{ height: 8, borderRadius: 4, width: `${Math.max(2, Math.min(100, pct))}%`, backgroundColor: color }} />
        </View>
      );
      const perm = (label: string, ok: boolean, run: () => void, hint: string) => (
        <Row key={label} label={label} hint={ok ? 'Ativo' : hint}>
          {ok ? <Icon name="circle-check" size={20} color="#34C759" /> : <Button label="Ativar" onPress={run} />}
        </Row>
      );
      content = (
        <>
          <Group title="Tela">
            <Row label="Apagar a tela após" stack>
              <Segmented value={sys.screenTimeout} onChange={(v) => guard(setScreenTimeout(v))} options={TIMEOUTS} />
            </Row>
            <Toggle label="Brilho automático" value={sys.autoBrightness} onChange={(v) => guard(setAutoBrightness(v))} />
            <Toggle label="Rotação automática" value={sys.autoRotate} onChange={(v) => guard(setAutoRotate(v))} />
          </Group>
          <Group title="Som" footer="Para silenciar ou ligar o Não perturbe aqui dentro, permita o acesso ao Não perturbe (em Permissões, abaixo).">
            <Row label="Modo do toque" stack>
              <Segmented
                value={sys.ringerMode}
                onChange={(v) => { if (setRingerMode(v as 0 | 1 | 2) === 'needs_dnd_access') openDndAccess(); setTimeout(refreshSys, 200); }}
                options={[{ label: 'Normal', value: 2 }, { label: 'Vibrar', value: 1 }, { label: 'Silêncio', value: 0 }]}
              />
            </Row>
            <Toggle
              label="Não perturbe"
              value={sys.dnd}
              onChange={(v) => { if (setDnd(v) === 'needs_permission') openDndAccess(); setTimeout(refreshSys, 200); }}
            />
          </Group>
          <Group title="Bateria">
            <Row label={`${Math.round(info.batteryLevel)}%`} hint={info.charging ? `Carregando${info.plugged ? ` · ${info.plugged}` : ''}` : 'Na bateria'}>
              <View style={{ width: 110 }}>{bar(info.batteryLevel, info.charging ? '#34C759' : info.batteryLevel <= 20 ? '#FF453A' : settings.accent)}</View>
            </Row>
            <Row label="Temperatura" hint={`${info.temperature.toFixed(1).replace('.', ',')} °C`} />
            <Row label="Saúde" hint={info.health} />
            <Row label="Tensão" hint={`${info.voltage.toFixed(2).replace('.', ',')} V`} />
          </Group>
          <Group title="Armazenamento e memória">
            <View style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
              <Text style={{ color: glass.text, fontSize: 16, fontWeight: '500' }}>Armazenamento</Text>
              <Text style={{ color: glass.muted, fontSize: 12.5, marginTop: 2 }}>{`${gb(info.storageTotal - info.storageFree)} usados de ${gb(info.storageTotal)} · ${gb(info.storageFree)} livres`}</Text>
              {bar(usedPct, settings.accent)}
            </View>
            <View style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
              <Text style={{ color: glass.text, fontSize: 16, fontWeight: '500' }}>Memória RAM</Text>
              <Text style={{ color: glass.muted, fontSize: 12.5, marginTop: 2 }}>{`${gb(info.memTotal - info.memFree)} em uso de ${gb(info.memTotal)}`}</Text>
              {bar(memPct, memPct > 85 ? '#FF453A' : '#18C5D8')}
            </View>
          </Group>
          <Group title="Aparelho">
            <Row label="Modelo" hint={info.model} />
            <Row label="Android" hint={`${info.android} (API ${info.sdk})`} />
            <Row label="Correção de segurança" hint={info.patch || '—'} />
          </Group>
          <Group title="Permissões do Cora" footer="Cada permissão libera uma função dentro do Cora, sem precisar abrir os ajustes do Android toda vez.">
            {[
              perm('Tela inicial padrão', isHome, openHomeSettings, 'O botão Início abre o Cora'),
              perm('Notificações e mídia', access, openNotificationAccessSettings, 'Central, selos nos ícones e “Tocando agora”'),
              perm('Modificar configurações', sys.canWrite, openWriteSettings, 'Brilho, rotação e tempo de tela'),
              perm('Não perturbe', sys.dndAccess, openDndAccess, 'Silenciar e Não perturbe'),
              perm('Acesso ao uso', access2, openUsageAccess, 'Tempo de uso por app'),
            ]}
          </Group>
        </>
      );
      break;
    }

    case 'appearance':
      content = (
        <>
          <Preview />
          <Group title="Tema">
            <Row label="Painéis" stack>
              <Segmented value={settings.appearance} onChange={(v) => update({ appearance: v })} options={[{ label: 'Automático', value: 'auto' }, { label: 'Escuro', value: 'dark' }, { label: 'Claro', value: 'light' }]} />
            </Row>
            <Toggle label="Vidro translúcido" hint="Desligue para painéis mais opacos e legíveis." value={settings.blur} onChange={(v) => update({ blur: v })} />
          </Group>
          <Group title="Papel de parede">
            <View style={styles.swatches}>
              {Object.entries(wallpapers).map(([k, w]) => {
                const on = !settings.customBg && settings.wallpaperKey === k;
                return (
                  <Pressable key={k} accessibilityLabel={`Papel de parede ${w.name}`} accessibilityState={{ selected: on }} onPress={() => { select(); update({ wallpaperKey: k, customBg: false }); }} style={{ alignItems: 'center', width: 58 }}>
                    <View style={[styles.wp, { backgroundColor: w.colors[1], borderColor: on ? glass.text : 'transparent' }]}>
                      <View style={{ flex: 1, margin: 8, borderRadius: 10, backgroundColor: w.colors[0], opacity: 0.6 }} />
                    </View>
                    <Text numberOfLines={1} style={{ color: glass.muted, fontSize: 11, marginTop: 4 }}>{w.name}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Toggle label="Cores personalizadas" value={settings.customBg} onChange={(v) => update({ customBg: v })} />
            {settings.customBg && (
              <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
                <View style={[styles.swatches, { paddingHorizontal: 0 }]}>
                  {BG_PRESETS.map(([a, b]) => (
                    <Pressable key={a + b} onPress={() => { select(); update({ bgColor1: a, bgColor2: b }); }} style={[styles.swatch, { backgroundColor: b, borderColor: a }]} />
                  ))}
                </View>
                <Text style={{ color: glass.muted, fontSize: 12, marginTop: 10, marginBottom: 6 }}>Cor de cima</Text>
                <HexField value={settings.bgColor1} onChange={(v) => update({ bgColor1: v })} />
                <Text style={{ color: glass.muted, fontSize: 12, marginTop: 10, marginBottom: 6 }}>Cor de baixo</Text>
                <HexField value={settings.bgColor2} onChange={(v) => update({ bgColor2: v })} />
              </View>
            )}
          </Group>
          <Group title="Cor de destaque">
            <Swatches colors={ACCENTS} value={settings.accent} onPick={(c) => update({ accent: c })} label="Destaque" />
            <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
              <HexField value={settings.accent} onChange={(v) => update({ accent: v })} />
            </View>
          </Group>
          <Group title="Ícones" footer="“Com tom” pinta todos os ícones com a cor de destaque, para um visual uniforme.">
            <Row label="Estilo" stack>
              <Segmented value={settings.iconStyle} onChange={(v) => update({ iconStyle: v })} options={[{ label: 'Coloridos', value: 'color' }, { label: 'Com tom', value: 'tinted' }]} />
            </Row>
            <Row label="Formato" stack>
              <Segmented<IconShape> value={settings.iconShape} onChange={(v) => update({ iconShape: v })} options={[{ label: 'Arredondado', value: 'squircle' }, { label: 'Círculo', value: 'circle' }, { label: 'Quadrado', value: 'square' }]} />
            </Row>
          </Group>
        </>
      );
      break;

    case 'home':
      content = (
        <>
          <Group title="Layout" footer="Dica: pressione e segure um espaço vazio da tela inicial para editar.">
            <Row label="Estilo da tela inicial" stack>
              <Segmented<HomeLayout> value={settings.homeLayout} onChange={(v) => update({ homeLayout: v })} options={[{ label: 'Grade', value: 'grid' }, { label: 'Lista', value: 'list' }, { label: 'Minimal', value: 'minimal' }]} />
            </Row>
            {settings.homePackages.length > 0 && (
              <Row label="Apps da tela inicial" hint={`${settings.homePackages.length} escolhidos por você`}>
                <Button label="Mostrar todos" onPress={() => update({ homePackages: [] })} />
              </Row>
            )}
          </Group>
          {settings.homeLayout === 'grid' && (
            <Group title="Grade">
              <Row label="Colunas" stack>
                <Segmented value={settings.columns} onChange={(v) => update({ columns: v })} options={[{ label: '4', value: 4 }, { label: '5', value: 5 }, { label: '6', value: 6 }]} />
              </Row>
              <Row label="Tamanho dos ícones" stack>
                <Segmented value={settings.iconSize} onChange={(v) => update({ iconSize: v })} options={[{ label: 'P', value: 50 }, { label: 'M', value: 58 }, { label: 'G', value: 66 }]} />
              </Row>
              <Toggle label="Nomes dos apps" value={settings.showLabels} onChange={(v) => update({ showLabels: v })} />
            </Group>
          )}
          <Group title="Relógio">
            {settings.homeLayout !== 'minimal' && (
              <Row label="Tamanho" stack>
                <Segmented value={settings.clockStyle} onChange={(v) => update({ clockStyle: v })} options={[{ label: 'Grande', value: 'grande' }, { label: 'Compacto', value: 'compacto' }]} />
              </Row>
            )}
            <Toggle label="Saudação" value={settings.showGreeting} onChange={(v) => update({ showGreeting: v })} />
          </Group>
          {settings.homeLayout === 'grid' && (
            <Group title="Widgets">
              <Row label="Esquerda" stack>
                <Segmented value={settings.widgetLeft} onChange={(v) => update({ widgetLeft: v })} options={WIDGET_OPTIONS} />
              </Row>
              <Row label="Direita" stack>
                <Segmented value={settings.widgetRight} onChange={(v) => update({ widgetRight: v })} options={WIDGET_OPTIONS} />
              </Row>
            </Group>
          )}
          <Group title="Barra inferior">
            <Toggle label="Dock" value={settings.showDock} onChange={(v) => update({ showDock: v })} />
            <Toggle label="Botão de busca" value={settings.showSearchPill} onChange={(v) => update({ showSearchPill: v })} />
            <Toggle label="Selos de notificação" hint="Mostra a quantidade de notificações em cada ícone." value={settings.showBadges} onChange={(v) => update({ showBadges: v })} />
          </Group>
        </>
      );
      break;

    case 'dock':
      content = (
        <>
          <Group title="Dock" footer="Pressione e segure qualquer app para fixar no dock (até 5).">
            <Row label="Apps do dock" hint={settings.dockPackages.length ? `${settings.dockPackages.length} escolhidos por você` : 'Automático (Telefone, Mensagens, Câmera…)'}>
              {settings.dockPackages.length > 0 && <Button label="Automático" onPress={() => update({ dockPackages: [] })} />}
            </Row>
          </Group>
          <Group title="Apps ocultos" footer={hidden.length ? undefined : 'Nenhum. Pressione e segure um app e escolha “Ocultar”.'}>
            {hidden.length === 0 && <Row label="Nenhum app oculto" />}
            {hidden.map((a) => (
              <Row key={a.packageName} label={a.label}>
                <Button label="Mostrar" onPress={() => update({ hiddenPackages: settings.hiddenPackages.filter((p) => p !== a.packageName) })} />
              </Row>
            ))}
          </Group>
          <Group title="Histórico">
            <Row label="Contagem de uso" hint="Usada em “Mais usados” e na ordem das categorias.">
              <Button label="Zerar" danger onPress={() => update({ launchCounts: {} })} />
            </Row>
          </Group>
        </>
      );
      break;

    case 'today':
      content = (
        <Group title="Widgets do painel Hoje" footer="Deslize para a direita na tela inicial para abrir o painel Hoje.">
          {TODAY_WIDGETS.map((w) => (
            <Toggle
              key={w}
              label={TODAY_LABELS[w]}
              value={settings.todayWidgets.includes(w)}
              onChange={(on) => update({ todayWidgets: on ? TODAY_WIDGETS.filter((x) => x === w || settings.todayWidgets.includes(x)) : settings.todayWidgets.filter((x) => x !== w) })}
            />
          ))}
        </Group>
      );
      break;

    case 'library':
      content = (
        <Group title="Biblioteca de apps" footer="As categorias são criadas automaticamente pelo nome de cada app.">
          <Toggle label="Agrupar por categoria" value={settings.libraryCategories} onChange={(v) => update({ libraryCategories: v })} />
          <Row label="Ordem da lista" stack>
            <Segmented value={settings.librarySort} onChange={(v) => update({ librarySort: v })} options={[{ label: 'A–Z', value: 'az' }, { label: 'Mais usados', value: 'usage' }]} />
          </Row>
        </Group>
      );
      break;

    case 'motion':
      content = (
        <>
          <Group title="Gestos" footer="Puxar do topo sempre abre a central de notificações.">
            <Toggle label="Puxar para buscar" hint="Deslize para baixo no meio da tela inicial." value={settings.pullToSearch} onChange={(v) => update({ pullToSearch: v })} />
            <Toggle label="Deslizar para cima" hint="Abre a Biblioteca de apps (Grade e Minimal)." value={settings.swipeUp} onChange={(v) => update({ swipeUp: v })} />
            <Row label="Toque duplo na tela inicial" stack>
              <Segmented value={settings.doubleTap} onChange={(v) => update({ doubleTap: v })} options={[{ label: 'Nada', value: 'none' }, { label: 'Buscar', value: 'search' }, { label: 'Central', value: 'shade' }, { label: 'Ajustes', value: 'settings' }]} />
            </Row>
            <Toggle label="Vibração ao tocar" value={settings.haptics} onChange={(v) => update({ haptics: v })} />
          </Group>
          <Group title="Animações" footer="“Remover animações” do Android também é respeitado.">
            <Row label="Nível" stack>
              <Segmented value={settings.animations} onChange={(v) => update({ animations: v })} options={ANIM_OPTIONS} />
            </Row>
            <Toggle label="Animação ao abrir apps" hint="O ícone cresce até a tela cheia e volta ao fechar." value={settings.openAnimation} onChange={(v) => update({ openAnimation: v })} />
          </Group>
        </>
      );
      break;

    case 'status':
      content = (
        <Group title="Barra de status do Cora">
          <Toggle label="Tela cheia" hint="Esconde a barra e os botões do Android; o Cora mostra a própria barra." value={settings.fullscreen} onChange={(v) => update({ fullscreen: v })} />
          <Toggle label="Relógio 24 horas" value={settings.status24h} onChange={(v) => update({ status24h: v })} />
          <Toggle label="Porcentagem da bateria" value={settings.showBatteryPct} onChange={(v) => update({ showBatteryPct: v })} />
        </Group>
      );
      break;

    case 'notifications':
      content = (
        <Group title="Central de notificações" footer="O Cora lê as notificações só para mostrar na central; nada sai do aparelho.">
          <Row label="Acesso a notificações" hint={access ? 'Ativado: puxe do topo para ver.' : 'Necessário para a central do Cora.'}>
            <Button label={access ? 'Gerenciar' : 'Ativar'} onPress={openNotificationAccessSettings} />
          </Row>
        </Group>
      );
      break;

    case 'backup':
      content = (
        <Group title="Backup">
          <Row label="Exportar configurações" hint="Compartilha um texto que você pode colar em outro aparelho.">
            <Button label="Exportar" onPress={() => Share.share({ message: exportSettings() })} />
          </Row>
          <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
            <Text style={{ color: glass.text, fontWeight: '500', fontSize: 16, marginBottom: 8 }}>Importar configurações</Text>
            <TextInput
              value={importText}
              onChangeText={setImportText}
              multiline
              placeholder="Cole aqui o texto exportado"
              placeholderTextColor={glass.muted}
              accessibilityLabel="Texto das configurações para importar"
              style={[styles.importBox, { color: glass.text, borderColor: glass.border }]}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 }}>
              <Button label="Importar" disabled={!importText.trim()} onPress={() => { const err = importSettings(importText); setImportMsg(err ?? 'Configurações importadas.'); if (!err) setImportText(''); }} />
              {!!importMsg && <Text style={{ color: glass.muted, flex: 1, fontSize: 12 }}>{importMsg}</Text>}
            </View>
          </View>
        </Group>
      );
      break;

    case 'updates':
      content = (
        <Group title="Atualizações" footer={`Fonte: github.com/${REPO}`}>
          <Row label={`Versão ${version.version}`} hint={`Build ${version.build}`} />
          <Toggle label="Verificar ao abrir" value={settings.autoUpdate} onChange={(v) => update({ autoUpdate: v })} />
          <Row label="Buscar atualização agora" hint={status || undefined}>
            <Button label="Atualizar" disabled={busy || !isNativeAvailable} onPress={runUpdate} />
          </Row>
        </Group>
      );
      break;

    case 'about':
      content = (
        <>
          <Group title="Cora Launcher">
            <Row label="Versão" hint={version.version} />
            <Row label="Build" hint={`${version.build}  (build.versão)`} />
            <Row label="Tela inicial padrão" hint={isHome ? 'Sim' : 'Não'}>
              {!isHome && <Button label="Definir" onPress={openHomeSettings} />}
            </Row>
            <Row label="Rever boas-vindas" hint="Mostra de novo a configuração inicial.">
              <Button label="Abrir" onPress={() => { update({ onboarded: false }); onClose(); }} />
            </Row>
          </Group>
          <Group title="Diagnóstico">
            <Row label="Módulo nativo" hint={isNativeAvailable ? 'Ativo' : 'Ausente (modo demonstração)'} />
            <Row label="Último erro registrado" hint={crash ? 'Há um relatório salvo.' : 'Nenhum erro registrado.'}>
              {!!crash && <Button label="Compartilhar" onPress={() => Share.share({ message: crash })} />}
            </Row>
          </Group>
        </>
      );
      break;
  }

  const anim = settings.animations !== 'none';

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={back}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <WallpaperView />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.25)' }]} />
        <View style={[styles.header, { paddingTop: TOP_INSET }]}>
          <View style={styles.headSide}>
            {page !== 'root' && (
              <Pressable onPress={() => { tap(); back(); }} accessibilityRole="button" accessibilityLabel="Voltar" style={styles.round}>
                <Icon name="chevron-left" size={15} />
              </Pressable>
            )}
          </View>
          <Text numberOfLines={1} style={styles.headTitle}>{page === 'root' ? 'Ajustes' : meta?.title}</Text>
          <View style={[styles.headSide, { alignItems: 'flex-end' }]}>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar ajustes" style={[styles.done, { backgroundColor: settings.accent }]}>
              <Text style={{ color: '#fff', fontWeight: '700' }}>OK</Text>
            </Pressable>
          </View>
        </View>
        <ScrollView key={page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {anim ? (
            <MotiView from={{ opacity: 0, translateX: page === 'root' ? -20 : 24 }} animate={{ opacity: 1, translateX: 0 }} transition={spring({ damping: 22, stiffness: 220 })}>
              {content}
            </MotiView>
          ) : (
            content
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10, backgroundColor: 'rgba(0,0,0,0.38)', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.18)' },
  headSide: { width: 76, justifyContent: 'center' },
  headTitle: { flex: 1, textAlign: 'center', color: '#fff', fontSize: 18, fontWeight: '700', letterSpacing: -0.3 },
  title: { fontSize: 34, fontWeight: '700', letterSpacing: -0.8, color: '#fff', marginBottom: 18, marginLeft: 4 },
  round: { minWidth: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  done: { paddingHorizontal: 20, minHeight: 44, justifyContent: 'center', borderRadius: 22 },
  content: { padding: 16, paddingTop: 18, paddingBottom: 80 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, minHeight: 60 },
  navIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 60, height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1 },
  previewWrap: { alignItems: 'center', marginBottom: 22 },
  phone: { width: 170, height: 200, borderRadius: 26, borderWidth: 3, overflow: 'hidden' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3 },
  wp: { width: 54, height: 76, borderRadius: 14, borderWidth: 3, overflow: 'hidden' },
  preset: { flex: 1, minHeight: 68, justifyContent: 'center', alignItems: 'center', borderRadius: 16, borderWidth: 1 },
  btn: { paddingHorizontal: 16, minHeight: 44, justifyContent: 'center', borderRadius: 12, borderWidth: 1 },
  importBox: { minHeight: 90, borderWidth: 1, borderRadius: 12, padding: 10, textAlignVertical: 'top', fontSize: 12 },
});
