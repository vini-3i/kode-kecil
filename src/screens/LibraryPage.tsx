import React, { useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';
import { InstalledApp } from '../../modules/cora-launcher';
import { AppIcon } from '../components/AppIcon';
import { Pressable } from 'react-native';
import { Glass } from '../components/Glass';
import { Icon } from '../components/Icon';
import { Text, TextInput } from '../components/Text';
import { useSettings } from '../hooks/useSettings';
import { TOP_INSET } from '../layout';

type Props = {
  apps: InstalledApp[];
  onOpen: (a: InstalledApp) => void;
  onLongPress: (a: InstalledApp) => void;
};

/** Biblioteca: busca + lista alfabética em seções (Lei de Hick: filtrar reduz o número de opções). */
export function LibraryPage({ apps, onOpen, onLongPress }: Props) {
  const { glass, settings, update } = useSettings();
  const [query, setQuery] = useState('');

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? apps.filter((a) => a.label.toLowerCase().includes(q)) : apps;
    if (settings.librarySort === 'usage') {
      const sorted = [...list].sort(
        (a, b) => (settings.launchCounts[b.packageName] ?? 0) - (settings.launchCounts[a.packageName] ?? 0) || a.label.localeCompare(b.label)
      );
      return [{ title: 'Mais usados', data: sorted }];
    }
    const map = new Map<string, InstalledApp[]>();
    for (const a of list) {
      const k = /[a-z]/i.test(a.label.charAt(0)) ? a.label.charAt(0).toUpperCase() : '#';
      map.set(k, [...(map.get(k) ?? []), a]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([title, data]) => ({ title, data }));
  }, [apps, query, settings.librarySort, settings.launchCounts]);

  return (
    <View className="flex-1 px-5" style={{ paddingTop: TOP_INSET + 24 }}>
      <Text className="text-display text-white mb-4" style={{ fontWeight: '700' }}>Biblioteca</Text>
      <Glass radius={16} style={{ marginBottom: 8 }}>
        <View className="flex-row items-center px-4" style={{ minHeight: 48 }}>
          <Icon name="magnifying-glass" size={15} color={glass.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar apps"
            placeholderTextColor={glass.muted}
            accessibilityLabel="Buscar apps"
            style={{ flex: 1, color: glass.text, fontSize: 16, paddingVertical: 12, marginLeft: 10 }}
          />
        </View>
      </Glass>
      <View className="flex-row" style={{ gap: 8, marginBottom: 4 }}>
        {([['az', 'A–Z'], ['usage', 'Mais usados']] as const).map(([k, label]) => {
          const on = settings.librarySort === k;
          return (
            <Pressable
              key={k}
              onPress={() => update({ librarySort: k })}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              className="items-center justify-center rounded-pill border px-4"
              style={{ minHeight: 44, borderColor: glass.border, backgroundColor: on ? settings.accent : 'transparent' }}
            >
              <Text className="text-footnote" style={{ color: on ? '#fff' : glass.text, fontWeight: '600' }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(a) => a.packageName}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 140 }}
        renderSectionHeader={({ section }) => (
          <Text className="text-footnote mt-4 mb-1" style={{ color: 'rgba(255,255,255,0.7)', fontWeight: '700' }}>{section.title}</Text>
        )}
        renderItem={({ item }) => (
          <View className="flex-row items-center" style={{ gap: 14 }}>
            <View style={{ width: 52 }}>
              <AppIcon app={item} size={44} showLabel={false} fill={false} onPress={onOpen} onLongPress={onLongPress} />
            </View>
            <Text className="flex-1 text-headline text-white py-2" style={{ fontWeight: '500' }} onPress={() => onOpen(item)}>
              {item.label}
            </Text>
          </View>
        )}
      />
    </View>
  );
}
