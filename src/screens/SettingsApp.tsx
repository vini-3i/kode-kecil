import { MotiView } from 'moti';
import React, { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Share, StyleSheet, Switch, View } from 'react-native';
import {
  InstalledApp, downloadAndInstall, getPreviousCrash, getVersionInfo, isNativeAvailable,
  isNotificationAccessGranted, onDownloadProgress, openNotificationAccessSettings,
} from '../../modules/cora-launcher';
import { Glass } from '../components/Glass';
import { Icon, IconName } from '../components/Icon';
import { Text, TextInput } from '../components/Text';
import { WallpaperView } from '../components/Wallpaper';
import { select, tap } from '../haptics';
import { AnimationLevel, IconShape, Settings, WidgetKind, useSettings } from '../hooks/useSettings';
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
  { name: 'Clássico', icon: 'table-cells-large', patch: { columns: 4, iconSize: 58, iconShape: 'squircle', showLabels: true, showDock: true, showSearchPill: true, clockStyle: 'grande', widgetLeft: 'date', widgetRight: 'day' } },
  { name: 'Compacto', icon: 'table-cells', patch: { columns: 5, iconSize: 50, iconShape: 'squircle', showLabels: true, showDock: true, showSearchPill: false, clockStyle: 'compacto', widgetLeft: 'none', widgetRight: 'none' } },
  { name: 'Minimal', icon: 'circle', patch: { columns: 4, iconSize: 58, iconShape: 'circle', showLabels: false, showDock: true, showSearchPill: false, clockStyle: 'grande', widgetLeft: 'none', widgetRight: 'none' } },
  { name: 'Foco', icon: 'bullseye', patch: { columns: 4, iconSize: 66, iconShape: 'squircle', showLabels: true, showDock: true, showSearchPill: true, clockStyle: 'compacto', widgetLeft: 'battery', widgetRight: 'day', animations: 'reduced' } },
];

const isHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);

function Section({ title, icon, index, children }: { title: string; icon: IconName; index: number; children: React.ReactNode }) {
  const { glass, settings } = useSettings();
  const body = (
    <>
      <View className="flex-row items-center mb-2 ml-1.5" style={{ gap: 8 }}>
        <Icon name={icon} size={12} color={settings.accent} />
        <Text className="text-caption" style={{ color: glass.muted, fontWeight: '700', letterSpacing: 1.2 }}>{title.toUpperCase()}</Text>
      </View>
      <Glass radius={22}>
        <View className="p-1.5">{children}</View>
      </Glass>
    </>
  );
  if (settings.animations === 'none') return <View style={{ marginBottom: 24 }}>{body}</View>;
  return (
    <MotiView from={{ opacity: 0, translateY: 20 }} animate={{ opacity: 1, translateY: 0 }} transition={spring({ damping: 20, delay: 60 + Math.min(index, 6) * 50 })} style={{ marginBottom: 24 }}>
      {body}
    </MotiView>
  );
}

function Row({ label, children, hint, stack }: { label: string; children?: React.ReactNode; hint?: string; stack?: boolean }) {
  const { glass } = useSettings();
  return (
    <View style={{ paddingHorizontal: 14, paddingVertical: 10, minHeight: 52, flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'stretch' : 'center', gap: stack ? 10 : 0 }}>
      <View style={{ flex: stack ? undefined : 1, paddingRight: 10 }}>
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
    <View className="flex-row flex-wrap" style={{ gap: 6 }}>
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

function Button({ label, onPress, danger, disabled }: { label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  const { glass } = useSettings();
  return (
    <Pressable onPress={() => { tap(); onPress(); }} disabled={disabled} accessibilityRole="button" style={[styles.btn, { borderColor: danger ? '#FF453A' : glass.border, opacity: disabled ? 0.5 : 1 }]}>
      <Text className="text-body" style={{ color: danger ? '#FF453A' : glass.text, fontWeight: '600' }}>{label}</Text>
    </Pressable>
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
        accessibilityLabel="Código de cor hexadecimal"
        style={[styles.hexInput, { color: glass.text, borderColor: isHex(text) ? glass.border : '#FF453A' }]}
      />
    </View>
  );
}

const WIDGET_OPTIONS: { label: string; value: WidgetKind }[] = [
  { label: 'Data', value: 'date' }, { label: 'Dia', value: 'day' }, { label: 'Bateria', value: 'battery' }, { label: 'Nenhum', value: 'none' },
];
const ANIM_OPTIONS: { label: string; value: AnimationLevel }[] = [
  { label: 'Completas', value: 'full' }, { label: 'Reduzidas', value: 'reduced' }, { label: 'Nenhuma', value: 'none' },
];

export function SettingsApp({ visible, apps, onClose }: { visible: boolean; apps: InstalledApp[]; onClose: () => void }) {
  const { settings, update, reset, glass, exportSettings, importSettings } = useSettings();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [access, setAccess] = useState(false);
  const [importText, setImportText] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const [crash, setCrash] = useState<string | null>(null);
  const version = getVersionInfo();

  useEffect(() => {
    if (!visible) return;
    setAccess(isNotificationAccessGranted());
    setCrash(getPreviousCrash());
  }, [visible]);

  const hidden = apps.filter((a) => settings.hiddenPackages.includes(a.packageName));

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
      { text: 'Restaurar', style: 'destructive', onPress: reset },
    ]);

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <WallpaperView />
        <View style={[styles.header, { paddingTop: TOP_INSET + 10 }]}>
          <Text style={styles.title}>Ajustes do Cora</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar ajustes" style={[styles.done, { backgroundColor: settings.accent }]}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>OK</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Section title="Estilos prontos" icon="wand-magic-sparkles" index={0}>
            <View style={styles.presets}>
              {PRESETS.map((p) => (
                <Pressable key={p.name} onPress={() => { tap(); update(p.patch); }} accessibilityRole="button" style={[styles.preset, { borderColor: glass.border }]}>
                  <Icon name={p.icon} size={16} color={settings.accent} />
                  <Text className="text-footnote mt-1" style={{ color: glass.text, fontWeight: '600' }}>{p.name}</Text>
                </Pressable>
              ))}
            </View>
          </Section>

          <Section title="Aparência" icon="palette" index={1}>
            <Row label="Tema" stack>
              <Segmented value={settings.appearance} onChange={(v) => update({ appearance: v })} options={[{ label: 'Automático', value: 'auto' }, { label: 'Escuro', value: 'dark' }, { label: 'Claro', value: 'light' }]} />
            </Row>
            <Row label="Papel de parede" />
            <View style={styles.swatches}>
              {Object.entries(wallpapers).map(([k, w]) => (
                <Pressable key={k} accessibilityLabel={`Papel de parede ${w.name}`} onPress={() => { select(); update({ wallpaperKey: k, customBg: false }); }} style={[styles.swatch, { backgroundColor: w.colors[1], borderColor: !settings.customBg && settings.wallpaperKey === k ? glass.text : 'transparent' }]} />
              ))}
            </View>
            <Toggle label="Cores de fundo personalizadas" value={settings.customBg} onChange={(v) => update({ customBg: v })} />
            {settings.customBg && (
              <View style={{ paddingHorizontal: 14, paddingBottom: 12 }}>
                <View style={[styles.swatches, { paddingHorizontal: 0 }]}>
                  {BG_PRESETS.map(([a, b]) => (
                    <Pressable key={a + b} onPress={() => { select(); update({ bgColor1: a, bgColor2: b }); }} style={[styles.swatch, { backgroundColor: b, borderColor: a }]} />
                  ))}
                </View>
                <Text className="text-caption" style={{ color: glass.muted, marginTop: 10, marginBottom: 6 }}>Cor de cima</Text>
                <HexField value={settings.bgColor1} onChange={(v) => update({ bgColor1: v })} />
                <Text className="text-caption" style={{ color: glass.muted, marginTop: 10, marginBottom: 6 }}>Cor de baixo</Text>
                <HexField value={settings.bgColor2} onChange={(v) => update({ bgColor2: v })} />
              </View>
            )}
            <Row label="Cor de destaque" />
            <View style={styles.swatches}>
              {ACCENTS.map((c) => (
                <Pressable key={c} accessibilityLabel={`Destaque ${c}`} onPress={() => { select(); update({ accent: c }); }} style={[styles.swatch, { backgroundColor: c, borderColor: settings.accent === c ? glass.text : 'transparent' }]} />
              ))}
            </View>
            <View style={{ paddingHorizontal: 14, paddingBottom: 12 }}>
              <HexField value={settings.accent} onChange={(v) => update({ accent: v })} />
            </View>
            <Toggle label="Vidro translúcido" hint="Desligue para painéis mais opacos e legíveis." value={settings.blur} onChange={(v) => update({ blur: v })} />
          </Section>

          <Section title="Layout" icon="table-cells-large" index={2}>
            <Row label="Colunas" stack>
              <Segmented value={settings.columns} onChange={(v) => update({ columns: v })} options={[{ label: '4', value: 4 }, { label: '5', value: 5 }, { label: '6', value: 6 }]} />
            </Row>
            <Row label="Tamanho dos ícones" stack>
              <Segmented value={settings.iconSize} onChange={(v) => update({ iconSize: v })} options={[{ label: 'P', value: 50 }, { label: 'M', value: 58 }, { label: 'G', value: 66 }]} />
            </Row>
            <Row label="Formato dos ícones" stack>
              <Segmented<IconShape> value={settings.iconShape} onChange={(v) => update({ iconShape: v })} options={[{ label: 'Arredondado', value: 'squircle' }, { label: 'Círculo', value: 'circle' }, { label: 'Quadrado', value: 'square' }]} />
            </Row>
            <Row label="Relógio" stack>
              <Segmented value={settings.clockStyle} onChange={(v) => update({ clockStyle: v })} options={[{ label: 'Grande', value: 'grande' }, { label: 'Compacto', value: 'compacto' }]} />
            </Row>
            <Toggle label="Saudação no relógio" value={settings.showGreeting} onChange={(v) => update({ showGreeting: v })} />
            <Toggle label="Nomes dos apps" value={settings.showLabels} onChange={(v) => update({ showLabels: v })} />
            <Toggle label="Dock" value={settings.showDock} onChange={(v) => update({ showDock: v })} />
            <Toggle label="Botão de busca" value={settings.showSearchPill} onChange={(v) => update({ showSearchPill: v })} />
          </Section>

          <Section title="Widgets" icon="shapes" index={3}>
            <Row label="Widget da esquerda" stack>
              <Segmented value={settings.widgetLeft} onChange={(v) => update({ widgetLeft: v })} options={WIDGET_OPTIONS} />
            </Row>
            <Row label="Widget da direita" stack>
              <Segmented value={settings.widgetRight} onChange={(v) => update({ widgetRight: v })} options={WIDGET_OPTIONS} />
            </Row>
          </Section>

          <Section title="Apps" icon="grip" index={4}>
            <Row label="Dock" hint={settings.dockPackages.length ? `${settings.dockPackages.length} apps escolhidos por você` : 'Automático (Telefone, Mensagens, Câmera…). Pressione e segure um app para fixar.'}>
              {settings.dockPackages.length > 0 && <Button label="Automático" onPress={() => update({ dockPackages: [] })} />}
            </Row>
            <Row label="Biblioteca" stack>
              <Segmented value={settings.librarySort} onChange={(v) => update({ librarySort: v })} options={[{ label: 'A–Z', value: 'az' }, { label: 'Mais usados', value: 'usage' }]} />
            </Row>
            <Row label="Apps ocultos" hint={hidden.length ? undefined : 'Nenhum. Pressione e segure um app para ocultar.'} />
            {hidden.map((a) => (
              <Row key={a.packageName} label={a.label}>
                <Button label="Mostrar" onPress={() => update({ hiddenPackages: settings.hiddenPackages.filter((p) => p !== a.packageName) })} />
              </Row>
            ))}
          </Section>

          <Section title="Movimento e toque" icon="hand-pointer" index={5}>
            <Row label="Animações" stack>
              <Segmented value={settings.animations} onChange={(v) => update({ animations: v })} options={ANIM_OPTIONS} />
            </Row>
            <Toggle label="Vibração ao tocar" value={settings.haptics} onChange={(v) => update({ haptics: v })} />
          </Section>

          <Section title="Barra de status" icon="mobile-screen" index={6}>
            <Toggle label="Tela cheia" hint="Esconde a barra e os botões do Android; o Cora mostra a própria barra." value={settings.fullscreen} onChange={(v) => update({ fullscreen: v })} />
            <Toggle label="Relógio 24 horas" value={settings.status24h} onChange={(v) => update({ status24h: v })} />
            <Toggle label="Porcentagem da bateria" value={settings.showBatteryPct} onChange={(v) => update({ showBatteryPct: v })} />
          </Section>

          <Section title="Notificações" icon="bell" index={7}>
            <Row label="Acesso a notificações" hint={access ? 'Ativado: puxe do topo para ver.' : 'Necessário para a central de notificações do Cora.'}>
              <Button label={access ? 'Gerenciar' : 'Ativar'} onPress={openNotificationAccessSettings} />
            </Row>
          </Section>

          <Section title="Backup" icon="floppy-disk" index={8}>
            <Row label="Exportar configurações" hint="Compartilha um texto que você pode colar em outro aparelho.">
              <Button label="Exportar" onPress={() => Share.share({ message: exportSettings() })} />
            </Row>
            <View style={{ paddingHorizontal: 14, paddingBottom: 12 }}>
              <Text className="text-body" style={{ color: glass.text, fontWeight: '500', marginBottom: 8 }}>Importar configurações</Text>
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
                {!!importMsg && <Text className="text-caption" style={{ color: glass.muted, flex: 1 }}>{importMsg}</Text>}
              </View>
            </View>
          </Section>

          <Section title="Atualizações" icon="cloud-arrow-down" index={9}>
            <Row label={`Versão ${version.versionName} (build ${version.versionCode})`} hint={`Fonte: github.com/${REPO}`} />
            <Toggle label="Verificar ao abrir" value={settings.autoUpdate} onChange={(v) => update({ autoUpdate: v })} />
            <Row label="Buscar atualização agora" hint={status || undefined}>
              <Button label="Atualizar" disabled={busy || !isNativeAvailable} onPress={runUpdate} />
            </Row>
          </Section>

          <Section title="Diagnóstico" icon="stethoscope" index={10}>
            <Row label="Módulo nativo" hint={isNativeAvailable ? 'Ativo' : 'Ausente (modo demonstração)'} />
            <Row label="Último erro registrado" hint={crash ? 'Há um relatório salvo.' : 'Nenhum erro registrado.'}>
              {!!crash && <Button label="Compartilhar" onPress={() => Share.share({ message: crash })} />}
            </Row>
          </Section>

          <Pressable onPress={confirmReset} accessibilityRole="button" style={{ alignItems: 'center', justifyContent: 'center', minHeight: 52 }}>
            <Text style={{ color: '#FF453A', fontWeight: '600' }}>Restaurar padrões</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 10 },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5, color: '#fff' },
  done: { paddingHorizontal: 20, minHeight: 44, justifyContent: 'center', borderRadius: 22 },
  content: { padding: 16, paddingBottom: 60 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 14, paddingBottom: 10 },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 3 },
  presets: { flexDirection: 'row', gap: 8, padding: 8 },
  preset: { flex: 1, minHeight: 64, justifyContent: 'center', alignItems: 'center', borderRadius: 16, borderWidth: 1 },
  btn: { paddingHorizontal: 16, minHeight: 44, justifyContent: 'center', borderRadius: 12, borderWidth: 1 },
  hexRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hexSwatch: { width: 34, height: 34, borderRadius: 10, borderWidth: 1 },
  hexInput: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, fontSize: 15, letterSpacing: 1 },
  importBox: { minHeight: 90, borderWidth: 1, borderRadius: 12, padding: 10, textAlignVertical: 'top', fontSize: 12 },
});
