# Cora Launcher

Launcher Android (React Native + Expo) que dá ao celular a cara de um novo sistema, o "Cora 15".
Não substitui o Android: ele roda por cima, como tela inicial.

## Recursos (MVP)
- Tela inicial com relógio e dock
- Gaveta de apps com busca e long-press (informações / desinstalar)
- Painel de controles rápidos (atalhos para as configurações do sistema)
- Temas (Cora Noite / Cora Aurora) e colunas configuráveis

## Estrutura
- `modules/cora-launcher`: módulo nativo Kotlin (lista apps, abre apps, abre configurações)
- `plugins/withLauncherIntent.js`: config plugin que registra o app como HOME
- `src/`: telas, componentes, temas e configurações

## Rodar
Não funciona no Expo Go (usa código nativo). Precisa de Android SDK e um aparelho/emulador:

```bash
npm install
npx expo run:android
```

Depois, no Android: Configurações → Apps → App padrão de início → Cora Launcher.
Sem o módulo nativo (ex.: bundler sem build), o app entra em modo demonstração com apps de exemplo.

## Design
Veja [docs/UX-LAWS.md](docs/UX-LAWS.md) para as leis de UX/UI aplicadas e as ferramentas usadas
(NativeWind, Moti/Reanimated, Font Awesome 6, Inter).

## Atualizações
Cada push na branch de desenvolvimento gera uma release `build-N` no GitHub com o APK.
O app consulta a última release ao abrir e oferece a atualização.
