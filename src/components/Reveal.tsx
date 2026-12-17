import { MotiView } from 'moti';
import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { useSettings } from '../hooks/useSettings';
import { spring, timing } from '../theme/tokens';

type Props = {
  children: React.ReactNode;
  delay?: number;
  /** começa menor e cresce (ícones) */
  scale?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Entrada animada em um só lugar: respeita a opção "Animações" dos Ajustes
 * (completas / reduzidas / nenhuma). Sem animação vira uma View comum.
 */
export function Reveal({ children, delay = 0, scale = false, style }: Props) {
  const { settings } = useSettings();
  if (settings.animations === 'none') return <View style={style}>{children}</View>;
  const reduced = settings.animations === 'reduced';
  return (
    <MotiView
      from={{ opacity: 0, translateY: reduced ? 0 : 16, scale: scale && !reduced ? 0.8 : 1 }}
      animate={{ opacity: 1, translateY: 0, scale: 1 }}
      transition={reduced ? timing({ duration: 150 }) : spring({ damping: 18, stiffness: 180, delay })}
      style={style}
    >
      {children}
    </MotiView>
  );
}
