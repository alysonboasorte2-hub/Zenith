<p align="center"><img src="assets/promo/zenith-keyart-1920x1080.png" alt="Arte de Zenith: Sael, de capuz e cachecol turquesa, no deserto diante da Agulha ao pôr do sol."></p>

# Zenith

Um jogo de plataforma em pixel art da **Cachecol Games**. Escale uma cidade vertical e
distópica num planeta desconhecido, camada por camada, com Sael e o seu cachecol turquesa.

**[▶ Trailer de 1 minuto](assets/promo/zenith-trailer.mp4)**

## Como jogar

- **No Windows (recomendado):** baixe o instalador em
  [Releases → última versão](https://github.com/alysonboasorte2-hub/Zenith/releases/latest)
  (arquivo `Zenith-Instalador-x.y.z.exe`) e abra.
  O jogo se atualiza sozinho: quando sair uma versão nova, ele baixa em segundo plano
  e pergunta se você quer reiniciar.
- **Link para compartilhar (com prévia da arte no WhatsApp/Discord):** <https://alysonboasorte2-hub.github.io/Zenith/baixar/>, que já começa o download do instalador mais recente.
- **No navegador:** <https://alysonboasorte2-hub.github.io/Zenith/>

> Ao abrir o instalador, o Windows pode mostrar "O Windows protegeu o computador"
> (editor desconhecido). Isso acontece porque o instalador ainda não tem certificado de
> assinatura. Clique em **Mais informações → Executar assim mesmo**.

Controles: teclado ou controle (gamepad). Os comandos aparecem no menu do jogo.
O app abre em tela cheia no monitor principal. **F11** ou **Alt+Enter** alternam com a janela, e a escolha fica salva.

No app, clicar na versão do jogo (no menu) procura atualização na hora e mostra o que mudou. Quando a versão nova termina de baixar, o próprio jogo oferece "Reiniciar e atualizar". A ponte entre o jogo e o app fica em `app/preload.js` (`window.zenithApp`). O app abre em tela cheia por padrão; o Esc pausa o jogo sem sair da tela cheia.

## Como lançar uma versão nova

Tudo é automático a partir do arquivo do jogo:

1. Coloque o HTML novo do jogo em `jogo/index.html`, com a versão nova no código
   (`const VERSION='0.19'`).
2. Em `novidades.md`, escreva só as mudanças principais da versão, em 1 a 3 linhas curtas e
   sem spoiler da história. Elas viram as notas do Release.
3. Envie para a branch `main` (direto ou por pull request).
4. O GitHub Actions faz o resto, em uns 5 minutos:
   - **Lançar versão (Windows)** monta o instalador e cria o Release `v0.19.0`;
   - os jogos instalados encontram a atualização na próxima vez que forem abertos;
   - **Versão web (GitHub Pages)** atualiza o site.

Se a versão não mudou, nenhum Release novo é criado (o site atualiza mesmo assim).

Mudou só o app (ícone, instalador) e o jogo continua na mesma versão? Em `package.json`, coloque
`"zenithPatch": {"0.29": 1}` (versão do jogo → número extra). Isso gera o Release `v0.29.1`, e os jogos
instalados recebem a mudança.

O ícone (`assets/icon.png` e `assets/icon.ico`, 16 a 256 px) é a arte ilustrada do Sael com a Agulha.
Não rode `scripts/make-icon.py`: ele desenha o ícone antigo, de antes da 0.57, por cima do atual.

## Estrutura

| Pasta | O que tem |
| --- | --- |
| `jogo/` | O jogo inteiro, num único `index.html` (canvas 2D + Web Audio) |
| `web/fonts/` | Cópias locais das fontes, para o jogo funcionar sem internet |
| `app/` | O app de desktop (Electron): janela, microfone opcional, atualização automática |
| `assets/` | Ícone |
| `scripts/` | Lê a versão do jogo e monta a pasta `dist-web/` |
| `.github/` | Automação (instalador, site, segurança) |

Para rodar no seu computador (precisa do Node.js): `npm install` e depois `npm start`.

## Privacidade

O microfone é opcional e o jogo sempre pergunta antes. A câmera nunca é usada.
Os salvamentos ficam só no seu computador.

## Direitos autorais

© 2026 Cachecol Games. **Todos os direitos reservados.** O código está público apenas para
consulta; não é permitido copiar, modificar ou redistribuir. Veja [LICENSE](LICENSE).
