# Cora Launcher

Launcher Android (React Native + Expo) com visual inspirado no iOS. Não substitui o Android: roda por cima, como tela inicial.

## Recursos
- **Três painéis**: Hoje (à esquerda), tela inicial e Biblioteca (à direita)
- **Tela inicial em 3 layouts**: Grade (páginas de ícones, relógio e widgets), Lista (nomes grandes) e Minimal (relógio enorme e poucos favoritos)
- **Modo de edição**: pressione e segure um espaço vazio; os ícones tremem e o botão − tira o app da tela inicial
- **Painel Hoje**: saudação, bateria, progresso do dia, resumo das notificações, mais usados e controles do sistema (cada widget pode ser ligado ou desligado)
- **Controles do sistema** (Hoje e central de notificações): sliders de brilho, volume de mídia, toque e alarme; lanterna e rotação alternam direto; Wi-Fi, Bluetooth, dados, avião, Não perturbe e bateria abrem um diálogo com as opções (o Wi-Fi usa o painel nativo do Android). Brilho e rotação pedem a permissão "Modificar configurações do sistema"
- **Sistema Android dentro do Cora** (Ajustes → Sistema Android): bateria (temperatura, saúde, tensão), armazenamento, memória, dados do aparelho, tempo de tela, brilho automático, rotação, modo do toque, Não perturbe e uma central das permissões do Cora
- **Informações do app dentro do Cora** (segure um app → Informações): notificações ativas, permissões concedidas com nomes em português, tempo de uso hoje, tamanho, versão, quem instalou e datas; Forçar parada e desativar continuam só no Android (botão "No Android")
- **Tempo de uso** (Ajustes): tempo de tela de hoje e ranking de apps (precisa do "Acesso ao uso", uma chave do Android)
- **Animação de abertura**: o ícone cresce até a tela cheia ao abrir um app e volta ao fechar (dá para desligar)
- **Mais gestos**: deslizar para cima abre a Biblioteca, toque duplo no espaço vazio (Buscar, Central ou Ajustes) e páginas que escalam ao deslizar
- **Tocando agora** no painel Hoje (play, pausa, próxima e anterior) e **selos de notificação** nos ícones
- **Lista de apps ao vivo**: instalar, atualizar ou remover um app atualiza a tela inicial na hora
- **Biblioteca inteligente**: apps agrupados sozinhos por categoria (Mensagens, Social, Jogos…), ou lista A–Z / por uso, com busca
- **Gestos**: puxe do topo para a central de notificações; puxe no meio da tela para buscar; Voltar sai da edição e retorna à tela inicial
- **Boas-vindas** no primeiro uso: layout, papel de parede, cor de destaque, estilo dos ícones e permissões
- **Ajustes** em páginas (como no iOS): Aparência, Tela inicial, Dock e apps, Hoje, Biblioteca, Gestos e movimento, Barra de status, Notificações, Backup, Atualizações, Sobre
- Ícones coloridos ou "com tom" (pintados com a cor de destaque); formatos arredondado, círculo ou quadrado
- Menu ao pressionar e segurar um app: abrir, informações, tela inicial, dock, editar, ocultar, desinstalar
- Tela cheia com barra de status própria; central de notificações própria
- Atualização pelo GitHub: cada push gera uma release `build-A` (tag); o app verifica ao abrir. Versão: build = `A.B.C` e versão = `B.C` (ex.: build 11.3.11 → versão 3.11; A = número da build, B = série, C = revisão)
- Relatório de falhas: se o app fechar, a próxima abertura mostra o erro (e Ajustes → Sobre guarda o último)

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
