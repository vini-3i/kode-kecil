import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { InstalledApp } from '../../modules/cora-launcher';
import { AppIcon } from '../components/AppIcon';
import { useSettings } from '../hooks/useSettings';

type Props = {
  apps: InstalledApp[];
  onOpen: (app: InstalledApp) => void;
  onLongPress: (app: InstalledApp) => void;
};

export function DrawerScreen({ apps, onOpen, onLongPress }: Props) {
  const { theme, settings } = useSettings();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? apps.filter((a) => a.label.toLowerCase().includes(q)) : apps;
  }, [apps, query]);

  return (
    <View style={styles.root}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Buscar apps"
        placeholderTextColor={theme.textMuted}
        style={[styles.search, { backgroundColor: theme.surface, color: theme.text }]}
      />
      <FlatList
        key={settings.columns}
        data={filtered}
        numColumns={settings.columns}
        keyExtractor={(a) => a.packageName}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <AppIcon app={item} onPress={onOpen} onLongPress={onLongPress} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingTop: 48 },
  search: { marginHorizontal: 16, marginBottom: 12, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16 },
  list: { paddingHorizontal: 8, paddingBottom: 24 },
});
