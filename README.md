# Cora Launcher

Launcher Android (React Native + Expo) com visual inspirado no iOS. Não substitui o Android: roda por cima, como tela inicial.

## Recursos
- Tela inicial com relógio, saudação, widgets (data, dia, bateria), grade de ícones e dock editável (até 5 apps)
- Busca rápida (mais usados quando vazia), Biblioteca A–Z ou por uso, apps ocultos
- Menu ao pressionar e segurar um app: abrir, informações, dock, ocultar, desinstalar
- Tela cheia com barra de status própria; central de notificações própria (puxe do topo)
- Ajustes completos: tema automático/claro/escuro, papel de parede e cores, layout, animações, vibração, backup (exportar/importar)
- Atualização pelo GitHub: cada push gera uma release `build-N`; o app verifica ao abrir
- Relatório de falhas: se o app fechar, a próxima abertura mostra o erro (e Ajustes → Diagnóstico guarda o último)

## Estrutura
- `modules/cora-launcher`: módulo nativo Kotlin (apps, notificações, tela cheia, instalação de atualização, registro de falhas)
- `plugins/withLauncherIntent.js`: registra o app como HOME
- `src/CrashGate.tsx`: porteiro de inicialização (relatório de falhas e erros de JS)
- `src/`: telas, componentes, configurações, temas

## Rodar
Não funciona no Expo Go (usa código nativo):

```bash
npm install
npx expo run:android
```
Depois: Configurações → Apps → App padrão de início → Cora Launcher.

## Verificações
```bash
npm run typecheck
npm test        # monta o app inteiro em modo demonstração e valida configurações e o CrashGate
```
O CI roda as duas antes de compilar o APK.

## Design
Veja [docs/UX-LAWS.md](docs/UX-LAWS.md): leis de UX aplicadas e ferramentas (NativeWind, Moti/Reanimated, Font Awesome 6, Inter).

## Limitações conhecidas
- O desfoque real do vidro no Android ainda não está ativo (os painéis são translúcidos).
- O APK é assinado com a chave de debug do template: serve para teste e atualização entre builds, não para a Play Store.
- Sem testes em aparelho real nesta etapa: a validação automática cobre JavaScript, não código nativo.
