import React, { useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { InstalledApp } from '../../modules/cora-launcher';
import { AppIcon } from '../components/AppIcon';
import { Glass } from '../components/Glass';
import { useSettings } from '../hooks/useSettings';

type Props = {
  apps: InstalledApp[];
  onOpen: (a: InstalledApp) => void;
  onLongPress: (a: InstalledApp) => void;
};

/** Biblioteca de apps: busca + lista alfabética em seções, como a App Library do iOS. */
export function LibraryPage({ apps, onOpen, onLongPress }: Props) {
  const { glass } = useSettings();
  const [query, setQuery] = useState('');

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? apps.filter((a) => a.label.toLowerCase().includes(q)) : apps;
    const map = new Map<string, InstalledApp[]>();
    for (const a of list) {
      const k = /[a-z]/i.test(a.label.charAt(0)) ? a.label.charAt(0).toUpperCase() : '#';
      map.set(k, [...(map.get(k) ?? []), a]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([title, data]) => ({ title, data }));
  }, [apps, query]);

  return (
    <View style={styles.page}>
      <Text style={styles.title}>Biblioteca</Text>
      <Glass radius={16} style={styles.searchBox}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar apps"
          placeholderTextColor={glass.muted}
          style={[styles.search, { color: glass.text }]}
        />
      </Glass>
      <SectionList
        sections={sections}
        keyExtractor={(a) => a.packageName}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 30 }}
        renderSectionHeader={({ section }) => <Text style={styles.header}>{section.title}</Text>}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <AppIcon app={item} size={44} showLabel={false} onPress={onOpen} onLongPress={onLongPress} />
            <Text style={styles.name} onPress={() => onOpen(item)}>
              {item.label}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingTop: 54, paddingHorizontal: 20 },
  title: { color: '#fff', fontSize: 32, fontWeight: '700', marginBottom: 12 },
  searchBox: { marginBottom: 8 },
  search: { fontSize: 16, paddingHorizontal: 16, paddingVertical: 12 },
  header: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '700', marginTop: 16, marginBottom: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  name: { color: '#fff', fontSize: 17, fontWeight: '500', flex: 1, paddingVertical: 8 },
});
