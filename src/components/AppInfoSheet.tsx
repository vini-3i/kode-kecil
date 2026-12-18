import React, { useMemo } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  InstalledApp, getAppDetails, openAppInfo, openAppNotificationSettings, openUsageAccess,
} from '../../modules/cora-launcher';
import { tap } from '../haptics';
import { useSettings } from '../hooks/useSettings';
import { fmtDuration, useUsage } from '../hooks/useUsage';
import { TOP_INSET } from '../layout';
import { Glass } from './Glass';
import { Icon, IconName } from './Icon';
import { Text } from './Text';
import { WallpaperView } from './Wallpaper';

const PERMS: Record<string, [string, IconName]> = {
  CAMERA: ['Câmera', 'camera'],
  RECORD_AUDIO: ['Microfone', 'microphone'],
  ACCESS_FINE_LOCATION: ['Localização', 'location-dot'],
  ACCESS_COARSE_LOCATION: ['Localização', 'location-dot'],
  READ_CONTACTS: ['Contatos', 'address-book'],
  WRITE_CONTACTS: ['Contatos', 'address-book'],
  READ_SMS: ['SMS', 'comment-sms'],
  SEND_SMS: ['SMS', 'comment-sms'],
  READ_CALL_LOG: ['Registro de chamadas', 'phone'],
  CALL_PHONE: ['Telefone', 'phone'],
  READ_PHONE_STATE: ['Telefone', 'phone'],
  READ_CALENDAR: ['Agenda', 'calendar'],
  WRITE_CALENDAR: ['Agenda', 'calendar'],
  READ_MEDIA_IMAGES: ['Fotos e vídeos', 'image'],
  READ_MEDIA_VIDEO: ['Fotos e vídeos', 'image'],
  READ_EXTERNAL_STORAGE: ['Arquivos', 'folder'],
  WRITE_EXTERNAL_STORAGE: ['Arquivos', 'folder'],
  READ_MEDIA_AUDIO: ['Música e áudio', 'music'],
  POST_NOTIFICATIONS: ['Notificações', 'bell'],
  BLUETOOTH_CONNECT: ['Dispositivos próximos', 'bluetooth-b'],
  BLUETOOTH_SCAN: ['Dispositivos próximos', 'bluetooth-b'],
  NEARBY_WIFI_DEVICES: ['Dispositivos próximos', 'wifi'],
  BODY_SENSORS: ['Sensores do corpo', 'heart-pulse'],
  ACTIVITY_RECOGNITION: ['Atividade física', 'person-running'],
};
const INSTALLERS: Record<string, string> = {
  'com.android.vending': 'Google Play Store',
  'com.amazon.venezia': 'Amazon Appstore',
  'com.sec.android.app.samsungapps': 'Galaxy Store',
  'com.miui.packageinstaller': 'Xiaomi',
  'com.android.packageinstaller': 'Instalador do Android',
  'com.google.android.packageinstaller': 'Instalador do Android',
};
const mb = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)} GB` : `${(n / 1e6).toFixed(1)} MB`).replace('.', ',');
const date = (t: number) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });

function Row({ label, value, children }: { label: string; value?: string; children?: React.ReactNode }) {
  const { glass } = useSettings();
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 11, minHeight: 50, flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1, paddingRight: 8 }}>
        <Text style={{ color: glass.text, fontSize: 15.5, fontWeight: '500' }}>{label}</Text>
        {!!value && <Text style={{ color: glass.muted, fontSize: 13, marginTop: 2 }}>{value}</Text>}
      </View>
      {children}
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { glass } = useSettings();
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={{ marginBottom: 22 }}>
      <Text style={{ color: glass.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1.2, marginLeft: 18, marginBottom: 8 }}>{title.toUpperCase()}</Text>
      <Glass radius={22}>
        {items.map((c, i) => (
          <View key={i}>
            {i > 0 && <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: glass.border, marginHorizontal: 16 }} />}
            {c}
          </View>
        ))}
      </Glass>
    </View>
  );
}

function Action({ icon, label, onPress, danger }: { icon: IconName; label: string; onPress: () => void; danger?: boolean }) {
  const { glass } = useSettings();
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={label} style={[styles.action, { borderColor: glass.border }]}>
      <Icon name={icon} size={17} color={danger ? '#FF453A' : glass.text} />
      <Text style={{ color: danger ? '#FF453A' : glass.text, fontSize: 12.5, fontWeight: '600', marginTop: 6 }}>{label}</Text>
    </Pressable>
  );
}

type Props = {
  app: InstalledApp | null;
  notifications: number;
  onClose: () => void;
  onOpen: (a: InstalledApp) => void;
  onUninstall: (a: InstalledApp) => void;
  onHide: (a: InstalledApp) => void;
};

/** "Informações do app" dentro do Cora: o que dá para ver aqui fica aqui; o resto leva às telas do Android. */
export function AppInfoSheet({ app, notifications, onClose, onOpen, onUninstall, onHide }: Props) {
  const { glass, settings } = useSettings();
  const { access, usage } = useUsage(!!app);
  const d = useMemo(() => (app ? getAppDetails(app.packageName) : null), [app]);
  if (!app) return null;

  const pkg = app.packageName;
  const mine = usage.find((u) => u.packageName === pkg);
  const perms = [...new Map((d?.permissions ?? []).map((p) => p.replace('android.permission.', '')).filter((p) => PERMS[p]).map((p) => [PERMS[p][0], PERMS[p][1]])).entries()];
  const opens = settings.launchCounts[pkg] ?? 0;

  return (
    <Modal visible animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <WallpaperView />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]} />
        <View style={[styles.bar, { paddingTop: TOP_INSET }]}>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar" style={styles.round}>
            <Icon name="chevron-left" size={15} />
          </Pressable>
          <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>Informações do app</Text>
          <View style={{ width: 44 }} />
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 80 }}>
          <View style={{ alignItems: 'center', marginBottom: 20, marginTop: 6 }}>
            {app.icon ? (
              <Image source={{ uri: `data:image/png;base64,${app.icon}` }} style={styles.icon} />
            ) : (
              <View style={[styles.icon, { backgroundColor: settings.accent, alignItems: 'center', justifyContent: 'center' }]}>
                <Text style={{ color: '#fff', fontSize: 36, fontWeight: '700' }}>{app.label.charAt(0)}</Text>
              </View>
            )}
            <Text style={{ color: '#fff', fontSize: 26, fontWeight: '700', marginTop: 12, letterSpacing: -0.5 }}>{app.label}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, marginTop: 2 }}>{d ? `Versão ${d.versionName}` : pkg}</Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 24 }}>
            <Action icon="arrow-up-right-from-square" label="Abrir" onPress={() => { onClose(); onOpen(app); }} />
            <Action icon="eye-slash" label="Ocultar" onPress={() => { onClose(); onHide(app); }} />
            <Action icon="trash" label="Desinstalar" danger onPress={() => onUninstall(app)} />
            <Action icon="gear" label="No Android" onPress={() => openAppInfo(pkg)} />
          </View>

          <Section title="Notificações">
            <Row label="Ativas agora" value={notifications ? `${notifications} notificaç${notifications > 1 ? 'ões' : 'ão'}` : 'Nenhuma'} />
            <Row label="Gerenciar notificações do app">
              <Pressable onPress={() => { tap(); openAppNotificationSettings(pkg); }} accessibilityRole="button" accessibilityLabel="Gerenciar notificações" style={[styles.btn, { borderColor: glass.border }]}>
                <Text style={{ color: glass.text, fontWeight: '600', fontSize: 14 }}>Abrir</Text>
              </Pressable>
            </Row>
          </Section>

          <Section title="Permissões">
            {perms.length ? (
              perms.map(([label, icon]) => (
                <Row key={label} label={label}>
                  <Icon name={icon as IconName} size={16} color={settings.accent} />
                </Row>
              ))
            ) : (
              <Row label="Nenhuma permissão sensível concedida" />
            )}
            <Row label="Alterar permissões" value={d ? `${d.permissions.length} concedidas de ${d.requested} pedidas` : undefined}>
              <Pressable onPress={() => { tap(); openAppInfo(pkg); }} accessibilityRole="button" accessibilityLabel="Alterar permissões" style={[styles.btn, { borderColor: glass.border }]}>
                <Text style={{ color: glass.text, fontWeight: '600', fontSize: 14 }}>Abrir</Text>
              </Pressable>
            </Row>
          </Section>

          <Section title="Uso">
            <Row label="Aberto pelo Cora" value={`${opens} ${opens === 1 ? 'vez' : 'vezes'}`} />
            {access ? (
              <Row label="Tempo de uso hoje" value={mine ? fmtDuration(mine.ms) : 'Ainda não usado hoje'} />
            ) : (
              <Row label="Tempo de uso" value="Precisa do acesso ao uso do aparelho">
                <Pressable onPress={() => { tap(); openUsageAccess(); }} accessibilityRole="button" accessibilityLabel="Ativar acesso ao uso" style={[styles.btn, { borderColor: glass.border }]}>
                  <Text style={{ color: glass.text, fontWeight: '600', fontSize: 14 }}>Ativar</Text>
                </Pressable>
              </Row>
            )}
            {access && !!mine && <Row label="Último uso" value={new Date(mine.last).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} />}
          </Section>

          {d && (
            <Section title="Detalhes">
              <Row label="Tamanho do app" value={mb(d.apkSize)} />
              <Row label="Pacote" value={pkg} />
              <Row label="Instalado em" value={date(d.firstInstall)} />
              <Row label="Atualizado em" value={date(d.lastUpdate)} />
              <Row label="Instalado por" value={d.installer ? INSTALLERS[d.installer] ?? d.installer : 'Origem desconhecida'} />
              <Row label="Tipo" value={d.system ? 'App do sistema' : 'App instalado por você'} />
              <Row label="Compilado para Android" value={`API ${d.targetSdk}`} />
            </Section>
          )}

          <Text style={{ color: glass.muted, fontSize: 12.5, lineHeight: 18, textAlign: 'center', marginHorizontal: 12 }}>
            Forçar parada, desativar e limpar dados só podem ser feitos pelo próprio Android. O botão “No Android” abre essa tela.
          </Text>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10, backgroundColor: 'rgba(0,0,0,0.35)' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  icon: { width: 92, height: 92, borderRadius: 22 },
  action: { flex: 1, minHeight: 70, borderRadius: 18, borderWidth: 1, backgroundColor: 'rgba(255,255,255,0.07)', alignItems: 'center', justifyContent: 'center' },
  btn: { minHeight: 40, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
