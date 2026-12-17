import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { InstalledApp } from '../../modules/cora-launcher';
import { useSettings } from '../hooks/useSettings';
import { TOP_INSET } from '../layout';
import { AppIcon } from './AppIcon';
import { Glass } from './Glass';
import { Icon } from './Icon';
import { Text, TextInput } from './Text';

type Props = {
  visible: boolean;
  apps: InstalledApp[];
  onClose: () => void;
  onOpen: (a: InstalledApp) => void;
  onLongPress: (a: InstalledApp) => void;
};

/** Busca rápida: sem texto mostra os mais usados; digitando filtra por nome (prefixo primeiro). */
export function SearchOverlay({ visible, apps, onClose, onOpen, onLongPress }: Props) {
  const { glass, settings } = useSettings();
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return [...apps]
        .sort((a, b) => (settings.launchCounts[b.packageName] ?? 0) - (settings.launchCounts[a.packageName] ?? 0))
        .slice(0, 8);
    }
    const starts: InstalledApp[] = [];
    const contains: InstalledApp[] = [];
    for (const a of apps) {
      const l = a.label.toLowerCase();
      if (l.startsWith(q)) starts.push(a);
      else if (l.includes(q)) contains.push(a);
    }
    return [...starts, ...contains];
  }, [apps, query, settings.launchCounts]);

  const close = () => {
    setQuery('');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <Glass radius={0} intensity={90} style={StyleSheet.absoluteFill}>
        <View style={{ flex: 1, paddingTop: TOP_INSET + 16, paddingHorizontal: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[styles.field, { borderColor: glass.border }]}>
              <Icon name="magnifying-glass" size={15} color={glass.muted} />
              <TextInput
                autoFocus
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar apps"
                placeholderTextColor={glass.muted}
                accessibilityLabel="Buscar apps"
                returnKeyType="search"
                onSubmitEditing={() => results[0] && (onOpen(results[0]), close())}
                style={{ flex: 1, color: glass.text, fontSize: 17, marginLeft: 10, paddingVertical: 12 }}
              />
            </View>
            <Pressable onPress={close} style={{ minHeight: 44, justifyContent: 'center' }} accessibilityRole="button">
              <Text style={{ color: settings.accent, fontWeight: '600', fontSize: 16 }}>Cancelar</Text>
            </Pressable>
          </View>

          <Text style={{ color: glass.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1.2, marginTop: 22, marginBottom: 6 }}>
            {query.trim() ? `${results.length} RESULTADO${results.length === 1 ? '' : 'S'}` : 'MAIS USADOS'}
          </Text>

          <FlatList
            data={results}
            keyExtractor={(a) => a.packageName}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 40 }}
            ListEmptyComponent={<Text style={{ color: glass.muted, textAlign: 'center', marginTop: 40 }}>Nenhum app encontrado</Text>}
            renderItem={({ item }) => (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <View style={{ width: 52 }}>
                  <AppIcon app={item} size={44} showLabel={false} fill={false} onPress={(a) => (onOpen(a), close())} onLongPress={onLongPress} />
                </View>
                <Text
                  onPress={() => {
                    onOpen(item);
                    close();
                  }}
                  style={{ flex: 1, color: glass.text, fontSize: 17, fontWeight: '500', paddingVertical: 10 }}
                >
                  {item.label}
                </Text>
              </View>
            )}
          />
        </View>
      </Glass>
    </Modal>
  );
}

const styles = StyleSheet.create({
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, minHeight: 48 },
});
