import * as Battery from 'expo-battery';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { InstalledApp, MediaInfo, getMedia, mediaControl } from '../../modules/cora-launcher';
import { AppIcon } from '../components/AppIcon';
import { ControlPanel } from '../components/Controls';
import { Glass } from '../components/Glass';
import { Icon, IconName } from '../components/Icon';
import { Reveal } from '../components/Reveal';
import { Text } from '../components/Text';
import { tap } from '../haptics';
import { useNotifications } from '../hooks/useNotifications';
import { TodayWidget, useSettings } from '../hooks/useSettings';
import { TOP_INSET } from '../layout';
import { capFirst } from '../text';
import { motion } from '../theme/tokens';

function useNow() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const greeting = (h: number) => (h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite');

function Card({ title, icon, children, onPress, style, delay }: { title: string; icon: IconName; children: React.ReactNode; onPress?: () => void; style?: object; delay: number }) {
  const { glass, settings } = useSettings();
  const body = (
    <Glass radius={24}>
      <View style={{ padding: 16, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name={icon} size={12} color={settings.accent} />
          <Text style={{ color: glass.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>{title.toUpperCase()}</Text>
        </View>
        {children}
      </View>
    </Glass>
  );
  return (
    <Reveal delay={delay} style={style}>
      {onPress ? (
        <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={title}>{body}</Pressable>
      ) : (
        body
      )}
    </Reveal>
  );
}

function Bar({ pct, color, track }: { pct: number; color: string; track: string }) {
  return (
    <View style={{ height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: track }}>
      <View style={{ height: 6, borderRadius: 3, width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color }} />
    </View>
  );
}

type Props = {
  apps: InstalledApp[];
  onOpen: (a: InstalledApp) => void;
  onLongPress: (a: InstalledApp) => void;
  onOpenCentral: () => void;
  onOpenSystem?: () => void;
  /** a página está visível (só então consulta mídia e volume) */
  active: boolean;
};

/** Painel "Hoje" (à esquerda da tela inicial): saudação, data e widgets configuráveis. */
/** "Tocando agora": controla o app de música/vídeo ativo (precisa do acesso a notificações). */
function MediaCard({ active, apps, onOpen, delay }: { active: boolean; apps: InstalledApp[]; onOpen: (a: InstalledApp) => void; delay: number }) {
  const { glass, settings } = useSettings();
  const [media, setMedia] = useState<MediaInfo | null>(() => getMedia());
  useEffect(() => {
    if (!active) return;
    const read = () => setMedia(getMedia());
    read();
    const id = setInterval(read, 2500);
    return () => clearInterval(id);
  }, [active]);
  if (!media || (!media.title && !media.playing)) return null;
  const app = apps.find((a) => a.packageName === media.packageName);
  const press = (a: 'play' | 'pause' | 'next' | 'previous') => {
    tap();
    mediaControl(a);
    setTimeout(() => setMedia(getMedia()), 250);
  };
  return (
    <Card title="Tocando agora" icon="music" delay={delay}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => app && onOpen(app)} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`Abrir ${app?.label ?? 'player'}`}>
          <Text numberOfLines={1} style={{ color: glass.text, fontSize: 17, fontWeight: '700' }}>{media.title || 'Sem título'}</Text>
          <Text numberOfLines={1} style={{ color: glass.muted, fontSize: 13, marginTop: 2 }}>{media.artist || app?.label || ''}</Text>
        </Pressable>
        <Pressable onPress={() => press('previous')} accessibilityRole="button" accessibilityLabel="Anterior" style={styles.mbtn}>
          <Icon name="backward-step" size={16} color={glass.text} />
        </Pressable>
        <Pressable onPress={() => press(media.playing ? 'pause' : 'play')} accessibilityRole="button" accessibilityLabel={media.playing ? 'Pausar' : 'Tocar'} style={[styles.mbtn, { backgroundColor: settings.accent }]}>
          <Icon name={media.playing ? 'pause' : 'play'} size={16} />
        </Pressable>
        <Pressable onPress={() => press('next')} accessibilityRole="button" accessibilityLabel="Próxima" style={styles.mbtn}>
          <Icon name="forward-step" size={16} color={glass.text} />
        </Pressable>
      </View>
    </Card>
  );
}

export function TodayPage({ apps, onOpen, onLongPress, onOpenCentral, onOpenSystem, active }: Props) {
  const { glass, settings } = useSettings();
  const now = useNow();
  const level = Battery.useBatteryLevel();
  const charging = Battery.useBatteryState() === Battery.BatteryState.CHARGING;
  const { items, granted } = useNotifications();

  const frequent = useMemo(
    () =>
      [...apps]
        .filter((a) => (settings.launchCounts[a.packageName] ?? 0) > 0)
        .sort((a, b) => (settings.launchCounts[b.packageName] ?? 0) - (settings.launchCounts[a.packageName] ?? 0))
        .slice(0, 4),
    [apps, settings.launchCounts]
  );

  const dayPct = Math.round(((now.getHours() * 60 + now.getMinutes()) / 1440) * 100);
  const batPct = Math.round(level * 100);
  const w = settings.todayWidgets;
  const has = (k: TodayWidget) => w.includes(k);

  return (
    <ScrollView contentContainerStyle={{ paddingTop: TOP_INSET + 24, paddingHorizontal: 18, paddingBottom: 160, gap: 12 }} showsVerticalScrollIndicator={false}>
      <Reveal>
        <Text style={styles.greet}>{greeting(now.getHours())}</Text>
        <Text style={styles.date}>{capFirst(now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))}</Text>
      </Reveal>

      <MediaCard active={active} apps={apps} onOpen={onOpen} delay={motion.stagger} />

      {(has('battery') || has('day')) && (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {has('battery') && (
            <Card title="Bateria" icon={charging ? 'bolt' : 'battery-three-quarters'} delay={motion.stagger} style={{ flex: 1 }}>
              <Text style={[styles.big, { color: glass.text }]}>{level >= 0 ? `${batPct}%` : '—'}</Text>
              <Bar pct={level >= 0 ? batPct : 0} color={charging ? '#34C759' : batPct <= 20 ? '#FF453A' : settings.accent} track={glass.border} />
              <Text style={{ color: glass.muted, fontSize: 12 }}>{charging ? 'Carregando' : 'Na bateria'}</Text>
            </Card>
          )}
          {has('day') && (
            <Card title="Dia" icon="hourglass-half" delay={motion.stagger * 2} style={{ flex: 1 }}>
              <Text style={[styles.big, { color: glass.text }]}>{dayPct}%</Text>
              <Bar pct={dayPct} color={settings.accent} track={glass.border} />
              <Text style={{ color: glass.muted, fontSize: 12 }}>{`${24 - now.getHours() - 1} h ${60 - now.getMinutes()} min restantes`}</Text>
            </Card>
          )}
        </View>
      )}

      {has('notifications') && (
        <Card title="Notificações" icon="bell" delay={motion.stagger * 3} onPress={onOpenCentral}>
          {!granted ? (
            <Text style={{ color: glass.text, fontSize: 15 }}>Ative o acesso para ver suas notificações aqui.</Text>
          ) : items.length === 0 ? (
            <Text style={{ color: glass.text, fontSize: 15 }}>Tudo em dia ✓</Text>
          ) : (
            <View style={{ gap: 6 }}>
              <Text style={{ color: glass.text, fontSize: 15, fontWeight: '600' }}>{`${items.length} notificaç${items.length === 1 ? 'ão' : 'ões'}`}</Text>
              {items.slice(0, 3).map((n) => (
                <Text key={n.key} numberOfLines={1} style={{ color: glass.muted, fontSize: 13 }}>
                  {`${n.appName} · ${n.title || n.text}`}
                </Text>
              ))}
            </View>
          )}
        </Card>
      )}

      {has('frequent') && (
        <Card title="Mais usados" icon="star" delay={motion.stagger * 4}>
          {frequent.length === 0 ? (
            <Text style={{ color: glass.muted, fontSize: 14 }}>Os apps que você mais abre aparecem aqui.</Text>
          ) : (
            <View style={{ flexDirection: 'row' }}>
              {frequent.map((a, i) => (
                <AppIcon key={a.packageName} app={a} index={i} size={50} onPress={onOpen} onLongPress={onLongPress} />
              ))}
              {Array.from({ length: 4 - frequent.length }, (_, k) => <View key={k} style={{ flex: 1 }} />)}
            </View>
          )}
        </Card>
      )}

      {has('shortcuts') && (
        <Card title="Controles" icon="sliders" delay={motion.stagger * 5}>
          <ControlPanel compact live={active} onOpenSystem={onOpenSystem} />
        </Card>
      )}

      {w.length === 0 && (
        <Text style={{ color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginTop: 20 }}>Escolha widgets em Ajustes → Hoje.</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  greet: { color: '#fff', fontSize: 34, fontWeight: '700', letterSpacing: -0.8 },
  date: { color: 'rgba(255,255,255,0.75)', fontSize: 16, fontWeight: '500', marginTop: 2, marginBottom: 8 },
  mbtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  big: { fontSize: 36, fontWeight: '700', letterSpacing: -1 },
});
