import React, { useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, SectionList, StyleSheet, View, useWindowDimensions } from 'react-native';
import { InstalledApp } from '../../modules/cora-launcher';
import { AppIcon } from '../components/AppIcon';
import { Glass } from '../components/Glass';
import { Icon, IconName } from '../components/Icon';
import { Reveal } from '../components/Reveal';
import { Text, TextInput } from '../components/Text';
import { WallpaperView } from '../components/Wallpaper';
import { select, tap } from '../haptics';
import { useSettings } from '../hooks/useSettings';
import { TOP_INSET } from '../layout';
import { Category, groupByCategory } from '../categories';
import { motion } from '../theme/tokens';

type Props = {
  apps: InstalledApp[];
  onOpen: (a: InstalledApp) => void;
  onLongPress: (a: InstalledApp) => void;
};

const byUsage = (counts: Record<string, number>) => (a: InstalledApp, b: InstalledApp) =>
  (counts[b.packageName] ?? 0) - (counts[a.packageName] ?? 0) || a.label.localeCompare(b.label);

function MiniIcon({ app, size }: { app: InstalledApp; size: number }) {
  const { settings } = useSettings();
  const r = size * 0.24;
  return app.icon ? (
    <Image source={{ uri: `data:image/png;base64,${app.icon}` }} style={{ width: size, height: size, borderRadius: r }} />
  ) : (
    <View style={{ width: size, height: size, borderRadius: r, backgroundColor: settings.accent, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.45 }}>{app.label.charAt(0)}</Text>
    </View>
  );
}

/** Pasta de categoria: 3 apps tocáveis direto + um quadrado com o resto (como a Biblioteca do iOS). */
function CategoryCard({ category, apps, size, index, onOpen, onMore }: { category: Category; apps: InstalledApp[]; size: number; index: number; onOpen: (a: InstalledApp) => void; onMore: () => void }) {
  const { glass } = useSettings();
  const cell = (size - 16 * 2 - 12) / 2;
  const direct = apps.length <= 4 ? apps : apps.slice(0, 3);
  const rest = apps.length <= 4 ? [] : apps.slice(3, 7);
  return (
    <Reveal delay={Math.min(index, 8) * motion.stagger} style={{ width: size }}>
      <Glass radius={26}>
        <View style={{ padding: 16, flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {direct.map((a) => (
            <Pressable key={a.packageName} onPress={() => { tap(); onOpen(a); }} accessibilityRole="button" accessibilityLabel={a.label}>
              <MiniIcon app={a} size={cell} />
            </Pressable>
          ))}
          {rest.length > 0 && (
            <Pressable onPress={() => { select(); onMore(); }} accessibilityRole="button" accessibilityLabel={`Ver todos em ${category.title}`} style={{ width: cell, height: cell, flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 4, borderRadius: cell * 0.24, backgroundColor: 'rgba(255,255,255,0.08)' }}>
              {rest.map((a) => <MiniIcon key={a.packageName} app={a} size={(cell - 12) / 2} />)}
            </Pressable>
          )}
        </View>
      </Glass>
      <Pressable onPress={() => { select(); onMore(); }} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 36 }}>
        <Icon name={category.icon as IconName} size={11} color="rgba(255,255,255,0.8)" />
        <Text numberOfLines={1} style={{ color: '#fff', fontSize: 13, fontWeight: '600' }}>{category.title}</Text>
        <Text style={{ color: glass.muted, fontSize: 12 }}>{apps.length}</Text>
      </Pressable>
    </Reveal>
  );
}

function CategorySheet({ group, onClose, onOpen, onLongPress }: { group: { category: Category; apps: InstalledApp[] } | null; onClose: () => void; onOpen: (a: InstalledApp) => void; onLongPress: (a: InstalledApp) => void }) {
  const { settings } = useSettings();
  if (!group) return null;
  const cols = 4;
  const rows: InstalledApp[][] = [];
  for (let i = 0; i < group.apps.length; i += cols) rows.push(group.apps.slice(i, i + cols));
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        <WallpaperView />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]} />
        <View style={{ paddingTop: TOP_INSET + 20, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name={group.category.icon as IconName} size={20} color={settings.accent} />
            <Text style={{ color: '#fff', fontSize: 30, fontWeight: '700', letterSpacing: -0.6 }}>{group.category.title}</Text>
          </View>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar" style={styles.close}>
            <Icon name="xmark" size={16} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 10, paddingBottom: 60 }}>
          {rows.map((row, i) => (
            <View key={i} style={{ flexDirection: 'row' }}>
              {row.map((a, j) => (
                <AppIcon key={a.packageName} app={a} index={i * cols + j} size={58} onPress={(x) => { onClose(); onOpen(x); }} onLongPress={(x) => { onClose(); onLongPress(x); }} />
              ))}
              {Array.from({ length: cols - row.length }, (_, k) => <View key={k} style={{ flex: 1 }} />)}
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Biblioteca: categorias automáticas (agrupamento — Lei da Região Comum) ou lista com busca (Lei de Hick). */
export function LibraryPage({ apps, onOpen, onLongPress }: Props) {
  const { glass, settings, update } = useSettings();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState<{ category: Category; apps: InstalledApp[] } | null>(null);
  const q = query.trim().toLowerCase();
  const showList = !settings.libraryCategories || !!q;

  const groups = useMemo(() => {
    const sorted = [...apps].sort(byUsage(settings.launchCounts));
    return groupByCategory(sorted);
  }, [apps, settings.launchCounts]);

  const sections = useMemo(() => {
    const list = q ? apps.filter((a) => a.label.toLowerCase().includes(q) || a.packageName.toLowerCase().includes(q)) : apps;
    if (settings.librarySort === 'usage') return [{ title: q ? 'Resultados' : 'Mais usados', data: [...list].sort(byUsage(settings.launchCounts)) }];
    const map = new Map<string, InstalledApp[]>();
    for (const a of [...list].sort((x, y) => x.label.localeCompare(y.label))) {
      const k = /[a-z]/i.test(a.label.charAt(0)) ? a.label.charAt(0).toUpperCase() : '#';
      map.set(k, [...(map.get(k) ?? []), a]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([title, data]) => ({ title, data }));
  }, [apps, q, settings.librarySort, settings.launchCounts]);

  const cardW = (width - 20 * 2 - 16) / 2;

  const header = (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <Text style={{ color: '#fff', fontSize: 34, fontWeight: '700', letterSpacing: -0.8 }}>Biblioteca</Text>
        <Pressable
          onPress={() => { select(); update({ libraryCategories: !settings.libraryCategories }); }}
          accessibilityRole="button"
          accessibilityLabel={settings.libraryCategories ? 'Mostrar em lista' : 'Mostrar em categorias'}
          style={styles.close}
        >
          <Icon name={settings.libraryCategories ? 'list' : 'grip'} size={16} />
        </Pressable>
      </View>
      <Glass radius={16} style={{ marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 48 }}>
          <Icon name="magnifying-glass" size={15} color={glass.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={`Buscar em ${apps.length} apps`}
            placeholderTextColor={glass.muted}
            accessibilityLabel="Buscar apps"
            style={{ flex: 1, color: glass.text, fontSize: 16, paddingVertical: 12, marginLeft: 10 }}
          />
          {!!query && (
            <Pressable onPress={() => setQuery('')} hitSlop={12} accessibilityLabel="Limpar busca">
              <Icon name="circle-xmark" size={16} color={glass.muted} />
            </Pressable>
          )}
        </View>
      </Glass>
      {showList && (
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 4 }}>
          {([['az', 'A–Z'], ['usage', 'Mais usados']] as const).map(([k, label]) => {
            const on = settings.librarySort === k;
            return (
              <Pressable
                key={k}
                onPress={() => { select(); update({ librarySort: k }); }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[styles.chip, { borderColor: glass.border, backgroundColor: on ? settings.accent : 'transparent' }]}
              >
                <Text style={{ color: on ? '#fff' : glass.text, fontWeight: '600', fontSize: 13 }}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: TOP_INSET + 24 }}>
      {showList ? (
        <SectionList
          sections={sections}
          keyExtractor={(a) => a.packageName}
          keyboardShouldPersistTaps="handled"
          stickySectionHeadersEnabled={false}
          ListHeaderComponent={header}
          contentContainerStyle={{ paddingBottom: 160 }}
          ListEmptyComponent={<Text style={{ color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginTop: 40 }}>Nenhum app encontrado.</Text>}
          renderSectionHeader={({ section }) => (
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontWeight: '700', fontSize: 13, marginTop: 16, marginBottom: 4 }}>{section.title}</Text>
          )}
          renderItem={({ item }) => (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ width: 52 }}>
                <AppIcon app={item} size={44} showLabel={false} fill={false} onPress={onOpen} onLongPress={onLongPress} />
              </View>
              <Pressable style={{ flex: 1, minHeight: 52, justifyContent: 'center' }} onPress={() => { tap(); onOpen(item); }} onLongPress={() => onLongPress(item)} accessibilityRole="button">
                <Text numberOfLines={1} style={{ color: '#fff', fontSize: 17, fontWeight: '500' }}>{item.label}</Text>
              </Pressable>
            </View>
          )}
        />
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 160 }} showsVerticalScrollIndicator={false}>
          {header}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 4 }}>
            {groups.map((g, i) => (
              <CategoryCard key={g.category.key} category={g.category} apps={g.apps} size={cardW} index={i} onOpen={onOpen} onMore={() => setSheet(g)} />
            ))}
          </View>
        </ScrollView>
      )}
      <CategorySheet group={sheet} onClose={() => setSheet(null)} onOpen={onOpen} onLongPress={onLongPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 40, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
