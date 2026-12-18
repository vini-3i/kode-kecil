import React, { useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { InstalledApp } from '../../modules/cora-launcher';
import { AppIcon } from '../components/AppIcon';
import { Reveal } from '../components/Reveal';
import { Text } from '../components/Text';
import { ClockWidget, Widget } from '../components/Widgets';
import { thud, tap } from '../haptics';
import { Settings, useSettings } from '../hooks/useSettings';
import { TOP_INSET } from '../layout';
import { motion } from '../theme/tokens';

type Props = {
  apps: InstalledApp[];
  first: boolean;
  editing: boolean;
  onOpen: (a: InstalledApp) => void;
  onLongPress: (a: InstalledApp) => void;
  onRemove: (a: InstalledApp) => void;
  /** pressionar e segurar um espaço vazio: entra no modo de edição */
  onEdit: () => void;
  /** dois toques rápidos no espaço vazio */
  onDoubleTap?: () => void;
};

const hasWidgets = (s: Settings) => s.widgetLeft !== 'none' || s.widgetRight !== 'none';

/** Fundo da página: pressionar e segurar edita; dois toques seguidos executam o gesto escolhido. */
function EmptyPress({ children, onEdit, onDoubleTap, style }: { children: React.ReactNode; onEdit: () => void; onDoubleTap?: () => void; style?: object }) {
  const last = useRef(0);
  return (
    <Pressable
      style={style}
      onPress={() => {
        const now = Date.now();
        if (now - last.current < 320) {
          last.current = 0;
          onDoubleTap?.();
        } else {
          last.current = now;
        }
      }}
      onLongPress={() => { thud(); onEdit(); }}
      delayLongPress={450}
      accessible={false}
    >
      {children}
    </Pressable>
  );
}

function GridPage({ apps, first, editing, onOpen, onLongPress, onRemove, onEdit, onDoubleTap }: Props) {
  const { settings } = useSettings();
  const cols = settings.columns;
  const rows: InstalledApp[][] = [];
  for (let i = 0; i < apps.length; i += cols) rows.push(apps.slice(i, i + cols));
  return (
    <EmptyPress onEdit={onEdit} onDoubleTap={onDoubleTap} style={[styles.page, { paddingTop: TOP_INSET + 8 }]}>
      {first && (
        <>
          <ClockWidget />
          {hasWidgets(settings) && (
            <View style={styles.widgets}>
              <Widget kind={settings.widgetLeft} delay={180} />
              <Widget kind={settings.widgetRight} delay={260} />
            </View>
          )}
        </>
      )}
      {rows.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((a, j) => (
            <AppIcon
              key={a.packageName}
              app={a}
              index={i * cols + j}
              size={settings.iconSize}
              editing={editing}
              onRemove={a.packageName.startsWith('cora.') ? undefined : onRemove}
              onPress={onOpen}
              onLongPress={onLongPress}
            />
          ))}
          {Array.from({ length: cols - row.length }, (_, k) => <View key={`e${k}`} style={{ flex: 1 }} />)}
        </View>
      ))}
    </EmptyPress>
  );
}

/** Lista: nomes grandes, ícones pequenos (leitura rápida, alvos largos — Lei de Fitts). */
function ListPage({ apps, editing, onOpen, onLongPress, onRemove, onEdit, onDoubleTap }: Props) {
  const { settings } = useSettings();
  return (
    <ScrollView contentContainerStyle={{ paddingTop: TOP_INSET + 8, paddingBottom: 200 }} showsVerticalScrollIndicator={false}>
      <EmptyPress onEdit={onEdit} onDoubleTap={onDoubleTap}>
        <ClockWidget />
        <View style={{ paddingHorizontal: 18 }}>
          {apps.map((a, i) => (
            <Reveal key={a.packageName} delay={Math.min(i, 14) * motion.stagger}>
              <View style={styles.listRow}>
                <View style={{ width: 52 }}>
                  <AppIcon app={a} size={40} showLabel={false} fill={false} editing={editing} onRemove={a.packageName.startsWith('cora.') ? undefined : onRemove} onPress={onOpen} onLongPress={onLongPress} />
                </View>
                <Pressable
                  style={{ flex: 1, minHeight: 52, justifyContent: 'center' }}
                  onPress={() => { if (!editing) { tap(); onOpen(a); } }}
                  onLongPress={() => { thud(); onLongPress(a); }}
                  accessibilityRole="button"
                  accessibilityLabel={a.label}
                >
                  <Text numberOfLines={1} style={[styles.listLabel, settings.iconStyle === 'tinted' && { color: '#fff' }]}>{a.label}</Text>
                </Pressable>
              </View>
            </Reveal>
          ))}
        </View>
      </EmptyPress>
    </ScrollView>
  );
}

/** Minimal: relógio enorme e poucos favoritos só em texto (menos estímulos, mais foco — Lei de Hick). */
function MinimalPage({ apps, editing, onOpen, onLongPress, onRemove, onEdit, onDoubleTap }: Props) {
  const { settings } = useSettings();
  const favs = apps.slice(0, 7);
  return (
    <EmptyPress onEdit={onEdit} onDoubleTap={onDoubleTap} style={[styles.page, { paddingTop: TOP_INSET + 30, paddingHorizontal: 28 }]}>
      <ClockWidget big />
      <View style={{ flex: 1, justifyContent: 'center', gap: 4 }}>
        {favs.map((a, i) => (
          <Reveal key={a.packageName} delay={120 + i * motion.stagger}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {editing && !a.packageName.startsWith('cora.') && (
                <Pressable onPress={() => onRemove(a)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Remover ${a.label}`} style={styles.minRemove}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>−</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => { if (!editing) { tap(); onOpen(a); } }}
                onLongPress={() => { thud(); onLongPress(a); }}
                accessibilityRole="button"
                accessibilityLabel={a.label}
                style={{ minHeight: 52, justifyContent: 'center', flex: 1 }}
              >
                <Text numberOfLines={1} style={[styles.minLabel, i === 0 && { color: settings.accent }]}>{a.label}</Text>
              </Pressable>
            </View>
          </Reveal>
        ))}
        {apps.length > favs.length && (
          <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 14, marginTop: 14 }}>Deslize para a esquerda para ver todos os apps →</Text>
        )}
      </View>
    </EmptyPress>
  );
}

export function HomePage(props: Props) {
  const { settings } = useSettings();
  if (settings.homeLayout === 'list') return <ListPage {...props} />;
  if (settings.homeLayout === 'minimal') return <MinimalPage {...props} />;
  return <GridPage {...props} />;
}

/** Quantos ícones cabem por página (a primeira tem menos por causa do relógio e dos widgets). */
export function pageCapacity(height: number, width: number, s: Settings, first: boolean) {
  if (s.homeLayout !== 'grid') return Number.MAX_SAFE_INTEGER; // lista e minimal usam uma página só
  const rowH = s.iconSize + (s.showLabels ? 38 : 22);
  const bottom = (s.showDock ? 106 : 20) + 28 + (s.showSearchPill ? 56 : 0) + 14; // dock + pontos + busca + folga
  let top = TOP_INSET + 8;
  if (first) {
    top += s.clockStyle === 'compacto' ? 100 : 160;
    if (hasWidgets(s)) top += (width - 20 - 16 - 12) / 2 / 1.45 + 14;
  }
  return Math.max(1, Math.floor((height - top - bottom) / rowH)) * s.columns;
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: 10 },
  widgets: { flexDirection: 'row', gap: 12, paddingHorizontal: 8, marginBottom: 14 },
  row: { flexDirection: 'row' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  listLabel: { color: '#fff', fontSize: 20, fontWeight: '600', letterSpacing: -0.3, textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 6 },
  minLabel: { color: '#fff', fontSize: 30, fontWeight: '600', letterSpacing: -0.8, textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 8 },
  minRemove: { width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(255,69,58,0.9)', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
});
