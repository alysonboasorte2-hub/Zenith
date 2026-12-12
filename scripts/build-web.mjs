// Monta a versão "pronta" do jogo em dist-web/:
// copia jogo/index.html e troca as fontes do Google por cópias locais,
// para o jogo funcionar sem internet (no app instalado) e no GitHub Pages.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';

const src = readFileSync('jogo/index.html', 'utf8');
let html = src
  .replace(/<link[^>]*rel="preconnect"[^>]*fonts\.googleapis\.com[^>]*>\s*/g, '')
  .replace(/<link[^>]*href="https:\/\/fonts\.googleapis\.com\/css2[^"]*"[^>]*>/g,
           '<link href="fonts/fonts.css" rel="stylesheet">');

// O jogador não vê a legenda de protótipo no topo da página (pedido da Alyson, 12/12).
html = html.replace(/\s*<p>\s*Protótipo\b[\s\S]*?<\/p>(?=\s*<\/header>)/, '');

if (/fonts\.googleapis\.com/.test(html)) {
  console.warn('Aviso: ainda há referência a fonts.googleapis.com no jogo (fonte nova?).');
}

rmSync('dist-web', { recursive: true, force: true });
mkdirSync('dist-web', { recursive: true });
writeFileSync('dist-web/index.html', html);
cpSync('web/fonts', 'dist-web/fonts', { recursive: true });
cpSync('assets/icon.png', 'dist-web/icon.png');
console.log('dist-web/ pronto.');
