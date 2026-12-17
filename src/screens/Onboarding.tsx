import { MotiView } from 'moti';
import React, { useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  isDefaultLauncher, isNotificationAccessGranted, openHomeSettings, openNotificationAccessSettings,
} from '../../modules/cora-launcher';
import { Glass } from '../components/Glass';
import { Icon, IconName } from '../components/Icon';
import { Text } from '../components/Text';
import { WallpaperView } from '../components/Wallpaper';
import { select, tap } from '../haptics';
import { HomeLayout, useSettings } from '../hooks/useSettings';
import { TOP_INSET } from '../layout';
import { wallpapers } from '../theme/themes';
import { spring } from '../theme/tokens';

const ACCENTS = ['#7B5CFF', '#4C9AFF', '#18C5D8', '#34C759', '#FFB020', '#FF6B6B', '#F06595', '#FFFFFF'];
const LAYOUTS: { key: HomeLayout; title: string; desc: string; icon: IconName }[] = [
  { key: 'grid', title: 'Grade', desc: 'Ícones em páginas, relógio e widgets.', icon: 'table-cells-large' },
  { key: 'list', title: 'Lista', desc: 'Nomes grandes, fácil de ler e tocar.', icon: 'list' },
  { key: 'minimal', title: 'Minimal', desc: 'Relógio enorme e só seus favoritos.', icon: 'minus' },
];
const STEPS = 4;

function Choice({ on, title, desc, icon, onPress }: { on: boolean; title: string; desc: string; icon: IconName; onPress: () => void }) {
  const { glass, settings } = useSettings();
  return (
    <Pressable onPress={() => { select(); onPress(); }} accessibilityRole="radio" accessibilityState={{ checked: on }}>
      <Glass radius={20} style={{ borderWidth: 2, borderColor: on ? settings.accent : 'transparent' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, minHeight: 72 }}>
          <View style={[styles.badge, { backgroundColor: on ? settings.accent : 'rgba(255,255,255,0.12)' }]}>
            <Icon name={icon} size={18} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: glass.text, fontSize: 17, fontWeight: '700' }}>{title}</Text>
            <Text style={{ color: glass.muted, fontSize: 13, marginTop: 2 }}>{desc}</Text>
          </View>
          {on && <Icon name="circle-check" size={20} color={settings.accent} />}
        </View>
      </Glass>
    </Pressable>
  );
}

function PermRow({ done, title, desc, icon, onPress }: { done: boolean; title: string; desc: string; icon: IconName; onPress: () => void }) {
  const { glass, settings } = useSettings();
  return (
    <Glass radius={20}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}>
        <View style={[styles.badge, { backgroundColor: done ? '#34C759' : settings.accent }]}>
          <Icon name={done ? 'check' : icon} size={17} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: glass.text, fontSize: 16, fontWeight: '700' }}>{title}</Text>
          <Text style={{ color: glass.muted, fontSize: 13, marginTop: 2 }}>{desc}</Text>
        </View>
        {!done && (
          <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityLabel={title} style={[styles.small, { borderColor: glass.border }]}>
            <Text style={{ color: glass.text, fontWeight: '700', fontSize: 14 }}>Ativar</Text>
          </Pressable>
        )}
      </View>
    </Glass>
  );
}

/** Primeiro uso em 4 passos curtos (Lei de Miller: pouca coisa por tela; sempre dá para pular). */
export function Onboarding() {
  const { settings, update } = useSettings();
  const [step, setStep] = useState(0);
  const [isHome, setIsHome] = useState(isDefaultLauncher());
  const [notif, setNotif] = useState(isNotificationAccessGranted());

  // volta das telas do Android: atualiza o estado das permissões
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      setIsHome(isDefaultLauncher());
      setNotif(isNotificationAccessGranted());
    });
    return () => sub.remove();
  }, []);

  const finish = () => update({ onboarded: true });
  const next = () => (step < STEPS - 1 ? setStep(step + 1) : finish());
  const anim = settings.animations !== 'none';

  let body: React.ReactNode;
  if (step === 0) {
    body = (
      <View style={{ alignItems: 'center', paddingTop: 60 }}>
        <View style={[styles.logo, { backgroundColor: settings.accent }]}>
          <Text style={{ color: '#fff', fontSize: 54, fontWeight: '700', letterSpacing: -2 }}>C</Text>
        </View>
        <Text style={styles.h1}>Bem-vindo ao Cora</Text>
        <Text style={styles.p}>Uma tela inicial rápida, bonita e do seu jeito. Vamos deixar tudo pronto em menos de um minuto.</Text>
        <View style={{ gap: 14, marginTop: 30, alignSelf: 'stretch' }}>
          {([
            ['house', 'Três layouts', 'Grade, lista ou minimal.'],
            ['sun', 'Painel Hoje', 'Deslize para a direita: bateria, dia, notificações e atalhos.'],
            ['layer-group', 'Biblioteca inteligente', 'Apps organizados por categoria sozinhos.'],
          ] as [IconName, string, string][]).map(([icon, t, d]) => (
            <View key={t} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <Icon name={icon} size={18} color={settings.accent} style={{ width: 26, textAlign: 'center' }} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>{t}</Text>
                <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13 }}>{d}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    );
  } else if (step === 1) {
    body = (
      <View style={{ gap: 12 }}>
        <Text style={styles.h1L}>Escolha o layout</Text>
        <Text style={[styles.pL, { marginBottom: 8 }]}>Dá para trocar depois em Ajustes → Tela inicial.</Text>
        {LAYOUTS.map((l) => (
          <Choice key={l.key} on={settings.homeLayout === l.key} title={l.title} desc={l.desc} icon={l.icon} onPress={() => update({ homeLayout: l.key })} />
        ))}
      </View>
    );
  } else if (step === 2) {
    body = (
      <View>
        <Text style={styles.h1L}>Seu estilo</Text>
        <Text style={[styles.pL, { marginBottom: 18 }]}>O fundo muda ao vivo enquanto você escolhe.</Text>
        <Text style={styles.label}>PAPEL DE PAREDE</Text>
        <View style={styles.swatches}>
          {Object.entries(wallpapers).map(([k, w]) => {
            const on = !settings.customBg && settings.wallpaperKey === k;
            return (
              <Pressable key={k} onPress={() => { select(); update({ wallpaperKey: k, customBg: false }); }} accessibilityLabel={`Papel de parede ${w.name}`} accessibilityState={{ selected: on }} style={{ alignItems: 'center', width: 64 }}>
                <View style={[styles.wp, { backgroundColor: w.colors[1], borderColor: on ? '#fff' : 'transparent' }]}>
                  <View style={{ flex: 1, borderRadius: 12, backgroundColor: w.colors[0], opacity: 0.6, margin: 10 }} />
                </View>
                <Text numberOfLines={1} style={{ color: '#fff', fontSize: 11, marginTop: 4 }}>{w.name}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.label, { marginTop: 22 }]}>COR DE DESTAQUE</Text>
        <View style={styles.swatches}>
          {ACCENTS.map((c) => (
            <Pressable key={c} onPress={() => { select(); update({ accent: c }); }} accessibilityLabel={`Destaque ${c}`} accessibilityState={{ selected: settings.accent === c }} style={[styles.dot, { backgroundColor: c, borderColor: settings.accent === c ? '#fff' : 'transparent' }]} />
          ))}
        </View>
        <Text style={[styles.label, { marginTop: 22 }]}>ÍCONES</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {([['color', 'Coloridos'], ['tinted', 'Com tom']] as const).map(([k, t]) => {
            const on = settings.iconStyle === k;
            return (
              <Pressable key={k} onPress={() => { select(); update({ iconStyle: k }); }} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.small, { flex: 1, minHeight: 48, borderColor: on ? settings.accent : 'rgba(255,255,255,0.25)', backgroundColor: on ? settings.accent : 'transparent' }]}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>{t}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  } else {
    body = (
      <View style={{ gap: 12 }}>
        <Text style={styles.h1L}>Quase lá</Text>
        <Text style={[styles.pL, { marginBottom: 8 }]}>Duas permissões deixam o Cora completo. Você pode ativar depois em Ajustes.</Text>
        <PermRow done={isHome} icon="house" title="Tela inicial padrão" desc="O botão Início do Android abre o Cora." onPress={openHomeSettings} />
        <PermRow done={notif} icon="bell" title="Notificações" desc="Mostra suas notificações na central do Cora." onPress={openNotificationAccessSettings} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <WallpaperView />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.25)' }]} />
      <View style={{ paddingTop: TOP_INSET + 14, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`Passo ${step + 1} de ${STEPS}`}>
          {Array.from({ length: STEPS }, (_, i) => (
            <View key={i} style={{ height: 6, width: i === step ? 22 : 6, borderRadius: 3, backgroundColor: i <= step ? '#fff' : 'rgba(255,255,255,0.35)' }} />
          ))}
        </View>
        <Pressable onPress={finish} accessibilityRole="button" hitSlop={12} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontWeight: '600' }}>Pular</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 40 }}>
        {anim ? (
          <MotiView key={step} from={{ opacity: 0, translateX: 30 }} animate={{ opacity: 1, translateX: 0 }} transition={spring({ damping: 20 })}>
            {body}
          </MotiView>
        ) : (
          body
        )}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 12, padding: 24, paddingBottom: 36 }}>
        {step > 0 && (
          <Pressable onPress={() => { tap(); setStep(step - 1); }} accessibilityRole="button" accessibilityLabel="Voltar" style={[styles.cta, { flex: 0, width: 56, backgroundColor: 'rgba(255,255,255,0.14)' }]}>
            <Icon name="chevron-left" size={16} />
          </Pressable>
        )}
        <Pressable onPress={() => { tap(); next(); }} accessibilityRole="button" style={[styles.cta, { backgroundColor: settings.accent }]}>
          <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700' }}>{step === 0 ? 'Começar' : step === STEPS - 1 ? 'Concluir' : 'Continuar'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { width: 104, height: 104, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 26, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 20, elevation: 12 },
  h1: { color: '#fff', fontSize: 32, fontWeight: '700', letterSpacing: -0.8, textAlign: 'center' },
  p: { color: 'rgba(255,255,255,0.8)', fontSize: 16, lineHeight: 23, textAlign: 'center', marginTop: 10 },
  h1L: { color: '#fff', fontSize: 32, fontWeight: '700', letterSpacing: -0.8 },
  pL: { color: 'rgba(255,255,255,0.8)', fontSize: 15, lineHeight: 21, marginTop: 4 },
  label: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '700', letterSpacing: 1.2, marginBottom: 10 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  wp: { width: 60, height: 84, borderRadius: 16, borderWidth: 3, overflow: 'hidden' },
  dot: { width: 44, height: 44, borderRadius: 22, borderWidth: 3 },
  badge: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  small: { paddingHorizontal: 16, minHeight: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  cta: { flex: 1, minHeight: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
