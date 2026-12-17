import { MotiView } from 'moti';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { InstalledApp } from '../../modules/cora-launcher';
import { AppIcon } from './AppIcon';
import { spring } from '../theme/tokens';
import { Glass } from './Glass';

export function Dock({ apps, onOpen, onLongPress }: { apps: InstalledApp[]; onOpen: (a: InstalledApp) => void; onLongPress: (a: InstalledApp) => void }) {
  return (
    <MotiView from={{ opacity: 0, translateY: 40 }} animate={{ opacity: 1, translateY: 0 }} transition={spring({ damping: 18, delay: 120 })}>
    <Glass style={styles.dock} radius={34} intensity={55}>
      <View style={styles.row}>
        {apps.map((a) => (
          <AppIcon key={a.packageName} app={a} index={0} size={58} showLabel={false} onPress={onOpen} onLongPress={onLongPress} />
        ))}
      </View>
    </Glass>
    </MotiView>
  );
}

const styles = StyleSheet.create({
  dock: { marginHorizontal: 14, marginBottom: 14 },
  row: { flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 10 },
});
