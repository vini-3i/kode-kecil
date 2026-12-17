import React from 'react';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { InstalledApp } from '../../modules/cora-launcher';
import { useSettings } from '../hooks/useSettings';
import { Glass } from './Glass';
import { Icon, IconName } from './Icon';
import { Text } from './Text';

type Action = { label: string; icon: IconName; danger?: boolean; onPress: () => void };

export const DOCK_MAX = 5;

/** Menu de contexto (pressionar e segurar um app): ações em uma folha de vidro, com alvos de 52 pt. */
export function AppMenu({ app, inDock, dockFull, onClose, onOpen, onInfo, onToggleDock, onHide, onUninstall }: {
  app: InstalledApp | null;
  inDock: boolean;
  dockFull: boolean;
  onClose: () => void;
  onOpen: () => void;
  onInfo: () => void;
  onToggleDock: () => void;
  onHide: () => void;
  onUninstall: () => void;
}) {
  const { glass, settings } = useSettings();
  if (!app) return null;

  const actions: Action[] = [
    { label: 'Abrir', icon: 'arrow-up-right-from-square', onPress: onOpen },
    { label: 'Informações do app', icon: 'circle-info', onPress: onInfo },
    ...(inDock || !dockFull
      ? [{ label: inDock ? 'Remover do dock' : 'Adicionar ao dock', icon: 'thumbtack' as IconName, onPress: onToggleDock }]
      : []),
    { label: 'Ocultar da tela inicial', icon: 'eye-slash', onPress: onHide },
    { label: 'Desinstalar', icon: 'trash', danger: true, onPress: onUninstall },
  ];

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fechar menu" />
      <View style={styles.sheetWrap} pointerEvents="box-none">
        <Glass radius={28} intensity={80}>
          <View style={styles.header}>
            {app.icon ? (
              <Image source={{ uri: `data:image/png;base64,${app.icon}` }} style={styles.icon} />
            ) : (
              <View style={[styles.icon, { backgroundColor: settings.accent, alignItems: 'center', justifyContent: 'center' }]}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 20 }}>{app.label.charAt(0)}</Text>
              </View>
            )}
            <Text numberOfLines={1} style={{ color: glass.text, fontSize: 18, fontWeight: '700', flex: 1 }}>{app.label}</Text>
          </View>
          {actions.map((a) => (
            <Pressable
              key={a.label}
              onPress={() => {
                a.onPress();
              }}
              accessibilityRole="button"
              style={[styles.row, { borderTopColor: glass.border }]}
            >
              <Icon name={a.icon} size={16} color={a.danger ? '#FF453A' : glass.text} style={{ width: 24, textAlign: 'center' }} />
              <Text style={{ color: a.danger ? '#FF453A' : glass.text, fontSize: 16, fontWeight: '500' }}>{a.label}</Text>
            </Pressable>
          ))}
        </Glass>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', padding: 14, paddingBottom: 28 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  icon: { width: 44, height: 44, borderRadius: 11 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, minHeight: 52, borderTopWidth: StyleSheet.hairlineWidth },
});
