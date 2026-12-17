import React from 'react';
import { StyleSheet, View } from 'react-native';
import { InstalledApp } from '../../modules/cora-launcher';
import { AppIcon } from '../components/AppIcon';
import { Clock } from '../components/Clock';

type Props = {
  dock: InstalledApp[];
  onOpen: (app: InstalledApp) => void;
  onLongPress: (app: InstalledApp) => void;
};

export function HomeScreen({ dock, onOpen, onLongPress }: Props) {
  return (
    <View style={styles.root}>
      <Clock />
      <View style={styles.spacer} />
      <View style={styles.dock}>
        {dock.map((app) => (
          <AppIcon key={app.packageName} app={app} showLabel={false} size={56} onPress={onOpen} onLongPress={onLongPress} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  spacer: { flex: 1 },
  dock: { flexDirection: 'row', paddingHorizontal: 16, paddingBottom: 28 },
});
