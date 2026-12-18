# Leis de UX e princípios de UI aplicados no Cora

Fontes: [Laws of UX](https://lawsofux.com/) e as [Human Interface Guidelines da Apple](https://developer.apple.com/design/human-interface-guidelines/).
São regras práticas de comunidade, não leis científicas rígidas.

| Princípio | O que diz | Onde aplicamos |
|---|---|---|
| **Lei de Fitts** | Alvos maiores e mais próximos são mais fáceis de acertar. HIG: toque mínimo de 44×44 pt. | Todos os botões, chips, interruptores e ícones têm ≥ 44 pt; dock na parte de baixo (alcance do polegar); a central abre de uma faixa no topo; na Lista os nomes inteiros são o alvo de toque. |
| **Lei de Hick** | Mais opções = decisão mais lenta. | Ajustes divididos em páginas curtas (navegação em pilha); "Estilos prontos" resumem várias escolhas em um toque; layout Minimal mostra só 7 favoritos; a Biblioteca filtra por busca. |
| **Lei de Miller / chunking** | Agrupe a informação em blocos pequenos. | Dock com 4 apps, atalhos rápidos em grade 4×2, apps em páginas e seções A–Z. |
| **Limiar de Doherty** | Resposta abaixo de ~400 ms mantém o fluxo. | Todas as animações usam 140–380 ms (`tokens.ts`); feedback tátil imediato (haptics) em toque, toggles e pressionar e segurar. |
| **Efeito estética-usabilidade** | Interfaces bonitas parecem mais fáceis de usar. | Vidro fosco, sombras suaves, cantos arredondados consistentes, fonte Inter, ícones Font Awesome. |
| **Proximidade / região comum** | Itens próximos e dentro da mesma área são lidos como grupo. | Cartões de vidro agrupam as linhas de cada seção; a Biblioteca agrupa apps por categoria em pastas; espaçamento em múltiplos de 8. |
| **Similaridade** | Elementos parecidos são entendidos como equivalentes. | Mesmo estilo de cartão para notificações, widgets e ajustes; ícones com o mesmo raio. |
| **Von Restorff** | O item diferente é lembrado. | A cor de destaque marca só o essencial: opção selecionada, "Limpar tudo", botão OK. |
| **Lei de Jakob** | Usuários esperam o que já conhecem de outros apps. | Padrões do iOS: dock, páginas com pontos, painel Hoje à esquerda, Biblioteca à direita, ícones que tremem na edição, Ajustes com ícones coloridos. |
| **Revelação progressiva** | Mostre o básico primeiro e o avançado sob demanda. | Boas-vindas em 4 passos; Ajustes mostram só as opções do layout escolhido (ex.: colunas só na Grade). |
| **Continuidade espacial** | Transições que mostram de onde algo vem e para onde vai ajudam a entender a navegação. | O app abre crescendo a partir do próprio ícone e encolhe de volta ao voltar; páginas escalam e esmaecem ao deslizar. |
| **Estados e feedback** | O sistema deve mostrar o que está acontecendo. | Mensagens de progresso na atualização; estado vazio "Tudo em dia"; ícone de bateria carregando. |
| **Prevenção de erro** | Confirmar ações destrutivas. | Remover app e "Restaurar padrões" pedem confirmação; o campo de cor sinaliza hex inválido. |
| **Acessibilidade** | Contraste, rótulos e redução de movimento. | `accessibilityLabel`/`role` nos controles; animações respeitam "Remover animações" do Android (`ReducedMotionConfig`); texto com sombra sobre o papel de parede. |
| **Pico-final** | O começo e o fim da experiência marcam a memória. | Entrada em cascata dos ícones e widgets, saída suave das notificações dispensadas. |

## Ferramentas (e por que não são as da web)
- **Tailwind** → [NativeWind](https://www.nativewind.dev/) (classes Tailwind em React Native; tokens em `tailwind.config.js`).
- **Framer Motion** → [Moti](https://moti.fyi/), que usa a mesma ideia declarativa (`from`/`animate`/`exit`) sobre o Reanimated. Framer Motion em si só funciona na web.
- **GSAP** → linhas do tempo com Reanimated/Moti (atrasos encadeados). O GSAP depende do DOM e não roda em React Native.
- **Font Awesome** → Font Awesome 6 embutido via `@expo/vector-icons`.
- **Fonte** → Inter (`@expo-google-fonts/inter`).
