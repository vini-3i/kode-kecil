import { FontAwesome6 } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, TextStyle } from 'react-native';

export type IconName = React.ComponentProps<typeof FontAwesome6>['name'];

/** Ícone Font Awesome 6 (já embutido no app, funciona offline). */
export function Icon({ name, size = 20, color = '#fff', style, solid = true }: { name: IconName; size?: number; color?: string; style?: StyleProp<TextStyle>; solid?: boolean }) {
  return <FontAwesome6 name={name} size={size} color={color} style={style} solid={solid} />;
}
