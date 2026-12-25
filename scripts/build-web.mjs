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

// Prévia do link (WhatsApp, Discord, redes): a arte promocional aparece quando o site é compartilhado.
const SITE = 'https://alysonboasorte2-hub.github.io/Zenith/';
const og = [
  '<meta name="description" content="Zenith: escale a Agulha, uma cidade-torre num planeta desconhecido, camada por camada. Plataforma 2D em pixel art da Cachecol Games.">',
  '<meta property="og:type" content="website">',
  '<meta property="og:site_name" content="Cachecol Games">',
  '<meta property="og:title" content="Zenith">',
  '<meta property="og:description" content="Quanto mais alto, menos resta de você. Plataforma 2D de escalada em pixel art. Jogue no navegador ou baixe para Windows.">',
  `<meta property="og:url" content="${SITE}">`,
  `<meta property="og:image" content="${SITE}og/previa-v060.jpg">`,
  '<meta property="og:image:width" content="1200">',
  '<meta property="og:image:height" content="630">',
  '<meta property="og:image:alt" content="Arte de Zenith: Sael, de capuz e cachecol turquesa, no deserto diante da Agulha ao pôr do sol.">',
  '<meta name="twitter:card" content="summary_large_image">',
  '<meta name="twitter:title" content="Zenith">',
  `<meta name="twitter:image" content="${SITE}og/previa-v060.jpg">`,
].join('\n');
if (!/rel="icon"/.test(html)) html = html.replace(/<\/title>/, '</title>\n<link rel="icon" href="icon.ico" sizes="16x16 24x24 32x32 48x48 64x64">\n<link rel="icon" type="image/png" sizes="512x512" href="icon.png">\n<link rel="apple-touch-icon" href="icon-toque.png">');
if (!html.includes('og:image')) html = html.replace(/<\/title>/, '</title>\n' + og);

if (/fonts\.googleapis\.com/.test(html)) {
  console.warn('Aviso: ainda há referência a fonts.googleapis.com no jogo (fonte nova?).');
}

rmSync('dist-web', { recursive: true, force: true });
mkdirSync('dist-web', { recursive: true });
writeFileSync('dist-web/index.html', html);
cpSync('web/fonts', 'dist-web/fonts', { recursive: true });
cpSync('assets/icon.png', 'dist-web/icon.png');
cpSync('assets/icon.ico', 'dist-web/icon.ico');
cpSync('assets/icon-toque.png', 'dist-web/icon-toque.png');
cpSync('web/og', 'dist-web/og', { recursive: true });
cpSync('web/baixar', 'dist-web/baixar', { recursive: true }); // página de download com prévia (link para WhatsApp etc.)
// Licença do instalador: o NSIS só lê acentos certo com UTF-8 com BOM (sem BOM vira "conteÃºdo").
writeFileSync('assets/licenca.txt', '\uFEFF' + readFileSync('LICENSE', 'utf8').replace(/\r?\n/g, '\r\n'));
console.log('dist-web/ pronto.');
