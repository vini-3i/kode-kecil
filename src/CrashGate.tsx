/**
 * Porteiro de inicialização. Roda ANTES do app de verdade e usa só componentes básicos do React Native:
 *  - se a última abertura terminou em falha, mostra o relatório (em vez de fechar de novo);
 *  - carrega o app dentro de um ErrorBoundary e captura erros de JavaScript.
 */
import React from 'react';
import { Pressable, ScrollView, Share, StatusBar, StyleSheet, Text, View } from 'react-native';
import { clearPendingCrash, getPendingCrash, markBootOk } from '../modules/cora-launcher';

type State = { phase: 'check' | 'crash' | 'app'; report: string; error: string | null };

let pushError: ((msg: string) => void) | null = null;

// Erros de JS passam a ser mostrados na tela, não derrubam o processo.
const g = globalThis as unknown as { ErrorUtils?: { setGlobalHandler(h: (e: Error, fatal?: boolean) => void): void } };
g.ErrorUtils?.setGlobalHandler((error, fatal) => {
  const msg = `${fatal ? '[fatal] ' : ''}${error?.name ?? 'Error'}: ${error?.message ?? String(error)}\n\n${error?.stack ?? ''}`;
  pushError?.(msg);
});

function ReportScreen({ title, text, primary, onPrimary }: { title: string; text: string; primary: string; onPrimary: () => void }) {
  return (
    <View style={styles.root}>
      <StatusBar hidden={false} barStyle="light-content" />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.sub}>Tire um print desta tela e envie para corrigirmos.</Text>
      <ScrollView style={styles.box}>
        <Text selectable style={styles.mono}>{text}</Text>
      </ScrollView>
      <View style={styles.row}>
        <Pressable style={[styles.btn, styles.btnGhost]} onPress={() => Share.share({ message: text })}>
          <Text style={styles.btnText}>Compartilhar</Text>
        </Pressable>
        <Pressable style={styles.btn} onPress={onPrimary}>
          <Text style={styles.btnText}>{primary}</Text>
        </Pressable>
      </View>
    </View>
  );
}

class Boundary extends React.Component<{ children: React.ReactNode; onError: (m: string) => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    this.props.onError(`${error.name}: ${error.message}\n\n${error.stack ?? ''}`);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default class CrashGate extends React.Component<object, State> {
  state: State = { phase: 'check', report: '', error: null };
  private timer: ReturnType<typeof setTimeout> | null = null;

  componentDidMount() {
    pushError = (msg) => this.setState({ error: msg });
    let pending: string | null = null;
    try {
      pending = getPendingCrash();
    } catch {
      pending = null;
    }
    if (pending) this.setState({ phase: 'crash', report: pending });
    else this.start();
  }

  componentWillUnmount() {
    pushError = null;
    if (this.timer) clearTimeout(this.timer);
  }

  private start = () => {
    this.setState({ phase: 'app', error: null });
    // Considera a abertura bem-sucedida depois de alguns segundos sem falha.
    this.timer = setTimeout(() => {
      try {
        markBootOk();
      } catch {}
    }, 4000);
  };

  private retry = () => {
    try {
      clearPendingCrash();
    } catch {}
    this.start();
  };

  render() {
    const { phase, report, error } = this.state;
    if (error) {
      return <ReportScreen title="O Cora encontrou um erro" text={error} primary="Tentar de novo" onPrimary={this.retry} />;
    }
    if (phase === 'crash') {
      return <ReportScreen title="O Cora fechou na última vez" text={report} primary="Abrir mesmo assim" onPrimary={this.retry} />;
    }
    if (phase === 'app') {
      const App = require('../App').default as React.ComponentType;
      return (
        <Boundary onError={(m) => this.setState({ error: m })}>
          <App />
        </Boundary>
      );
    }
    return <View style={styles.root} />;
  }
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0B12', padding: 20, paddingTop: 56 },
  title: { color: '#fff', fontSize: 22, fontWeight: '700' },
  sub: { color: 'rgba(255,255,255,0.65)', marginTop: 6, marginBottom: 14 },
  box: { flex: 1, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, padding: 12 },
  mono: { color: '#E6E6F0', fontSize: 11, fontFamily: 'monospace' },
  row: { flexDirection: 'row', gap: 10, marginTop: 14, paddingBottom: 12 },
  btn: { flex: 1, minHeight: 48, borderRadius: 14, backgroundColor: '#7B5CFF', alignItems: 'center', justifyContent: 'center' },
  btnGhost: { backgroundColor: 'rgba(255,255,255,0.12)' },
  btnText: { color: '#fff', fontWeight: '700' },
});
