import { MotiView } from 'moti';
import React, { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Share, StyleSheet, Switch, View } from 'react-native';
import {
  InstalledApp, downloadAndInstall, getPreviousCrash, getVersionInfo, isDefaultLauncher, isNativeAvailable,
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
import { TOP_INSET } from '../layout';
import { wallpapers } from '../theme/themes';
import { spring } from '../theme/tokens';
import { REPO, checkForUpdate } from '../updater';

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
const isHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);

type PageKey = 'root' | 'appearance' | 'home' | 'dock' | 'today' | 'library' | 'motion' | 'status' | 'notifications' | 'backup' | 'updates' | 'about';
const PAGES: { key: Exclude<PageKey, 'root'>; title: string; icon: IconName; color: string; group: number }[] = [
  { key: 'appearance', title: 'Aparência', icon: 'palette', color: '#7B5CFF', group: 0 },
  { key: 'home', title: 'Tela inicial', icon: 'house', color: '#4C9AFF', group: 0 },
  { key: 'dock', title: 'Dock e apps', icon: 'grip', color: '#18C5D8', group: 0 },
  { key: 'today', title: 'Hoje', icon: 'sun', color: '#FFB020', group: 0 },
  { key: 'library', title: 'Biblioteca', icon: 'layer-group', color: '#34C759', group: 0 },
  { key: 'motion', title: 'Gestos e movimento', icon: 'hand-pointer', color: '#F06595', group: 1 },
  { key: 'status', title: 'Barra de status', icon: 'mobile-screen', color: '#8E8E93', group: 1 },
  { key: 'notifications', title: 'Notificações', icon: 'bell', color: '#FF453A', group: 1 },
  { key: 'backup', title: 'Backup', icon: 'floppy-disk', color: '#5E5CE6', group: 2 },
  { key: 'updates', title: 'Atualizações', icon: 'cloud-arrow-down', color: '#0A84FF', group: 2 },
  { key: 'about', title: 'Sobre e diagnóstico', icon: 'circle-info', color: '#636366', group: 2 },
];

// ---------- peças ----------

function Group({ title, children, footer }: { title?: string; children: React.ReactNode; footer?: string }) {
  const { glass } = useSettings();
  return (
    <View style={{ marginBottom: 22 }}>
      {!!title && <Text style={{ color: glass.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1.2, marginLeft: 16, marginBottom: 8 }}>{title.toUpperCase()}</Text>}
      <Glass radius={20}>
        <View style={{ paddingVertical: 4 }}>{children}</View>
      </Glass>
      {!!footer && <Text style={{ color: glass.muted, fontSize: 12, marginHorizontal: 16, marginTop: 8, lineHeight: 17 }}>{footer}</Text>}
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
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => { select(); onChange(o.value); }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderColor: on ? settings.accent : glass.border, backgroundColor: on ? settings.accent : 'transparent' }}
          >
            <Text style={{ color: on ? '#fff' : glass.text, fontWeight: '600', fontSize: 14 }}>{o.label}</Text>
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

function Divider() {
  const { glass } = useSettings();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: glass.border, marginLeft: 62 }} />;
}

function NavRow({ title, icon, color, value, onPress }: { title: string; icon: IconName; color: string; value?: string; onPress: () => void }) {
  const { glass } = useSettings();
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => [styles.nav, pressed && { backgroundColor: 'rgba(255,255,255,0.06)' }]}>
      <View style={[styles.navIcon, { backgroundColor: color }]}>
        <Icon name={icon} size={14} />
      </View>
      <Text style={{ color: glass.text, fontSize: 16, fontWeight: '500', flex: 1 }}>{title}</Text>
      {!!value && <Text style={{ color: glass.muted, fontSize: 14, marginRight: 8 }}>{value}</Text>}
      <Icon name="chevron-right" size={12} color={glass.muted} />
    </Pressable>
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

export function SettingsApp({ visible, apps, onClose }: { visible: boolean; apps: InstalledApp[]; onClose: () => void }) {
  const { settings, update, reset, glass, exportSettings, importSettings } = useSettings();
  const [page, setPage] = useState<PageKey>('root');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [access, setAccess] = useState(false);
  const [isHome, setIsHome] = useState(false);
  const [importText, setImportText] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const [crash, setCrash] = useState<string | null>(null);
  const version = getVersionInfo();

  useEffect(() => {
    if (!visible) return;
    setPage('root');
    setAccess(isNotificationAccessGranted());
    setIsHome(isDefaultLauncher());
    setCrash(getPreviousCrash());
  }, [visible]);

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

  let content: React.ReactNode;
  switch (page) {
    case 'root':
      content = (
        <>
          {!isHome && isNativeAvailable && (
            <Pressable onPress={() => { tap(); openHomeSettings(); }} accessibilityRole="button" style={{ marginBottom: 22 }}>
              <Glass radius={20} style={{ borderWidth: 1, borderColor: settings.accent }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}>
                  <View style={[styles.navIcon, { backgroundColor: settings.accent, width: 40, height: 40, borderRadius: 12 }]}>
                    <Icon name="house-circle-check" size={18} />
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
          <Group title="Estilos prontos">
            <View style={{ flexDirection: 'row', gap: 8, padding: 8 }}>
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
              {PAGES.filter((p) => p.group === g).map((p, i) => (
                <View key={p.key}>
                  {i > 0 && <Divider />}
                  <NavRow
                    title={p.title}
                    icon={p.icon}
                    color={p.color}
                    value={p.key === 'home' ? layoutName : p.key === 'notifications' ? (access ? 'Ativas' : 'Desativadas') : p.key === 'updates' ? `build ${version.versionCode}` : undefined}
                    onPress={() => setPage(p.key)}
                  />
                </View>
              ))}
            </Group>
          ))}
          <Pressable onPress={confirmReset} accessibilityRole="button" style={{ alignItems: 'center', justifyContent: 'center', minHeight: 52 }}>
            <Text style={{ color: '#FF453A', fontWeight: '600' }}>Restaurar padrões</Text>
          </Pressable>
        </>
      );
      break;

    case 'appearance':
      content = (
        <>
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
            <Toggle label="Vibração ao tocar" value={settings.haptics} onChange={(v) => update({ haptics: v })} />
          </Group>
          <Group title="Animações" footer="“Remover animações” do Android também é respeitado.">
            <Row label="Nível" stack>
              <Segmented value={settings.animations} onChange={(v) => update({ animations: v })} options={ANIM_OPTIONS} />
            </Row>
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
          <Row label={`Versão ${version.versionName}`} hint={`build ${version.versionCode}`} />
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
            <Row label="Versão" hint={`${version.versionName} (build ${version.versionCode})`} />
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
        <View style={[styles.header, { paddingTop: TOP_INSET + 8 }]}>
          {page === 'root' ? (
            <View style={{ width: 44 }} />
          ) : (
            <Pressable onPress={() => { tap(); back(); }} accessibilityRole="button" accessibilityLabel="Voltar" style={[styles.round, { flexDirection: 'row', width: undefined, paddingHorizontal: 14, gap: 6 }]}>
              <Icon name="chevron-left" size={13} />
              <Text style={{ color: '#fff', fontWeight: '600' }}>Ajustes</Text>
            </Pressable>
          )}
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar ajustes" style={[styles.done, { backgroundColor: settings.accent }]}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>OK</Text>
          </Pressable>
        </View>
        <ScrollView key={page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>{page === 'root' ? 'Ajustes' : meta?.title}</Text>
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
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 6 },
  title: { fontSize: 34, fontWeight: '700', letterSpacing: -0.8, color: '#fff', marginBottom: 18, marginLeft: 4 },
  round: { minWidth: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  done: { paddingHorizontal: 20, minHeight: 44, justifyContent: 'center', borderRadius: 22 },
  content: { padding: 16, paddingBottom: 60 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, minHeight: 52 },
  navIcon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3 },
  wp: { width: 54, height: 76, borderRadius: 14, borderWidth: 3, overflow: 'hidden' },
  preset: { flex: 1, minHeight: 68, justifyContent: 'center', alignItems: 'center', borderRadius: 16, borderWidth: 1 },
  btn: { paddingHorizontal: 16, minHeight: 44, justifyContent: 'center', borderRadius: 12, borderWidth: 1 },
  importBox: { minHeight: 90, borderWidth: 1, borderRadius: 12, padding: 10, textAlignVertical: 'top', fontSize: 12 },
});
