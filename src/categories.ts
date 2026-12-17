import { InstalledApp } from '../modules/cora-launcher';

/** Categorias automáticas da Biblioteca (por palavras no nome do pacote e no nome do app). */
export type Category = { key: string; title: string; icon: string; words: string[] };

export const CATEGORIES: Category[] = [
  { key: 'messages', title: 'Mensagens', icon: 'comments', words: ['whatsapp', 'telegram', 'messag', 'mensage', '.mms', 'sms', 'signal', 'messenger', 'discord'] },
  { key: 'social', title: 'Social', icon: 'users', words: ['facebook', 'instagram', 'twitter', 'tiktok', 'musically', 'snapchat', 'linkedin', 'reddit', 'threads', 'pinterest', 'bluesky', 'kwai'] },
  { key: 'media', title: 'Fotos e vídeo', icon: 'film', words: ['camera', 'câmera', 'photo', 'foto', 'gallery', 'galeria', 'youtube', 'netflix', 'video', 'vídeo', 'primevideo', 'disney', 'hbo', 'globoplay', 'twitch', 'capcut'] },
  { key: 'music', title: 'Música e áudio', icon: 'music', words: ['spotify', 'music', 'música', 'deezer', 'soundcloud', 'podcast', 'audio', 'radio'] },
  { key: 'work', title: 'Produtividade', icon: 'briefcase', words: ['docs', 'sheets', 'drive', 'office', 'word', 'excel', 'notion', 'calendar', 'agenda', 'mail', 'gmail', 'outlook', 'keep', 'notes', 'notas', 'slack', 'teams', 'zoom', 'meet', 'trello', 'claude', 'chatgpt', 'gemini'] },
  { key: 'money', title: 'Finanças e compras', icon: 'wallet', words: ['bank', 'banco', 'nubank', 'itau', 'bradesco', 'santander', 'caixa', 'inter', 'picpay', 'mercadopago', 'mercadolivre', 'mercadolibre', 'amazon', 'shopee', 'aliexpress', 'shein', 'magalu', 'wallet', 'pay'] },
  { key: 'travel', title: 'Viagem e comida', icon: 'location-dot', words: ['uber', '99app', 'taxis99', 'ifood', 'maps', 'mapas', 'waze', 'airbnb', 'booking', 'rappi', 'latam', 'gol', 'azul', 'moovit'] },
  { key: 'games', title: 'Jogos', icon: 'gamepad', words: ['game', 'games', 'jogo', 'supercell', 'roblox', 'minecraft', 'mojang', 'freefire', 'garena', 'king.', 'epicgames', 'ea.', 'rockstar', 'miniclip'] },
  { key: 'tools', title: 'Utilitários', icon: 'screwdriver-wrench', words: ['settings', 'configura', 'calculator', 'calculadora', 'clock', 'relógio', 'files', 'arquivos', 'contacts', 'contatos', 'dialer', 'phone', 'telefone', 'browser', 'chrome', 'firefox', 'weather', 'clima', 'vending', 'store', 'loja', 'flashlight', 'lanterna', 'recorder', 'gravador'] },
];

export const OTHER: Category = { key: 'other', title: 'Outros', icon: 'shapes', words: [] };

export function categorize(app: InstalledApp): Category {
  const hay = `${app.packageName} ${app.label}`.toLowerCase();
  return CATEGORIES.find((c) => c.words.some((w) => hay.includes(w))) ?? OTHER;
}

/** Agrupa os apps por categoria, na ordem fixa acima, sem categorias vazias. */
export function groupByCategory(apps: InstalledApp[]): { category: Category; apps: InstalledApp[] }[] {
  const map = new Map<string, InstalledApp[]>();
  for (const a of apps) {
    const c = categorize(a);
    map.set(c.key, [...(map.get(c.key) ?? []), a]);
  }
  return [...CATEGORIES, OTHER].filter((c) => map.has(c.key)).map((c) => ({ category: c, apps: map.get(c.key)! }));
}
