import React from 'react';
import { Pressable, View } from 'react-native';
import { useSettings } from '../hooks/useSettings';
import { tap } from '../haptics';
import { Glass } from './Glass';
import { Icon } from './Icon';
import { Text } from './Text';

/** Atalho de busca acima do dock (como no iOS). */
export function SearchPill({ onPress }: { onPress: () => void }) {
  const { glass } = useSettings();
  return (
    <View style={{ alignItems: 'center', height: 56, justifyContent: 'center' }}>
      <Pressable
        onPress={() => {
          tap();
          onPress();
        }}
        accessibilityRole="search"
        accessibilityLabel="Buscar"
      >
        <Glass radius={22} intensity={50}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 22, minHeight: 44 }}>
            <Icon name="magnifying-glass" size={14} color={glass.text} />
            <Text style={{ color: glass.text, fontSize: 14, fontWeight: '600' }}>Buscar</Text>
          </View>
        </Glass>
      </Pressable>
    </View>
  );
}
