import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

/** Mostra o erro na tela em vez de fechar o app, para dar para ver o que houve. */
export function ErrorScreen({ message, onBack }: { message: string; onBack: () => void }) {
  return (
    <View style={s.root}>
      <Text style={s.title}>Algo deu errado no 3D</Text>
      <ScrollView style={s.box}>
        <Text style={s.msg} selectable>{message}</Text>
      </ScrollView>
      <Pressable style={s.btn} onPress={onBack}>
        <Text style={s.btnTxt}>VOLTAR AO MENU</Text>
      </Pressable>
    </View>
  );
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode; onError?: (m: string) => void }, { err: string }> {
  state = { err: '' };
  static getDerivedStateFromError(e: any) {
    return { err: String(e?.stack ?? e) };
  }
  componentDidCatch(e: any) {
    this.props.onError?.(String(e?.stack ?? e));
  }
  render() {
    return this.state.err ? <ErrorScreen message={this.state.err} onBack={() => this.setState({ err: '' })} /> : this.props.children;
  }
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1a0b0b', padding: 20 },
  title: { color: '#fca5a5', fontSize: 20, fontWeight: '900', marginBottom: 8 },
  box: { flex: 1, backgroundColor: '#000', borderRadius: 8, padding: 10 },
  msg: { color: '#fecaca', fontSize: 11 },
  btn: { backgroundColor: '#e63946', padding: 12, borderRadius: 10, alignSelf: 'flex-start', marginTop: 10 },
  btnTxt: { color: '#fff', fontWeight: '900' },
});
