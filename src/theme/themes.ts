export type Wallpaper = {
  name: string;
  /** gradiente principal */
  colors: [string, string, string];
  /** manchas de luz (efeito "mesh") */
  blobs: { color: string; x: number; y: number; size: number }[];
};

export const wallpapers: Record<string, Wallpaper> = {
  meianoite: {
    name: 'Meia-noite',
    colors: ['#05060F', '#111735', '#1E1446'],
    blobs: [
      { color: '#4F6BFF', x: 0.85, y: 0.1, size: 0.85 },
      { color: '#9B5CFF', x: 0.1, y: 0.75, size: 0.8 },
    ],
  },
  jade: {
    name: 'Jade',
    colors: ['#03110E', '#0B3B32', '#0F5A4A'],
    blobs: [
      { color: '#2EE6A8', x: 0.15, y: 0.2, size: 0.8 },
      { color: '#1C8CFF', x: 0.9, y: 0.85, size: 0.7 },
    ],
  },
  ametista: {
    name: 'Ametista',
    colors: ['#12051F', '#3A0F52', '#5E1F6B'],
    blobs: [
      { color: '#FF5CC8', x: 0.85, y: 0.25, size: 0.8 },
      { color: '#6B5CFF', x: 0.15, y: 0.8, size: 0.85 },
    ],
  },
  aurora: {
    name: 'Aurora',
    colors: ['#0A0F2C', '#2B1B6B', '#0E3B5C'],
    blobs: [
      { color: '#7B5CFF', x: 0.1, y: 0.15, size: 0.9 },
      { color: '#18C5D8', x: 0.9, y: 0.7, size: 0.8 },
    ],
  },
  por_do_sol: {
    name: 'Pôr do sol',
    colors: ['#2A0F2E', '#8A2F5B', '#E8744F'],
    blobs: [
      { color: '#FFB347', x: 0.8, y: 0.85, size: 0.9 },
      { color: '#FF4F8B', x: 0.1, y: 0.2, size: 0.7 },
    ],
  },
  oceano: {
    name: 'Oceano',
    colors: ['#04141F', '#0B4A6F', '#17A2A2'],
    blobs: [
      { color: '#37D6C4', x: 0.15, y: 0.8, size: 0.8 },
      { color: '#2F7BFF', x: 0.85, y: 0.2, size: 0.8 },
    ],
  },
  grafite: {
    name: 'Grafite',
    colors: ['#0D0D10', '#1B1C22', '#2A2B33'],
    blobs: [{ color: '#5A5F7A', x: 0.8, y: 0.2, size: 0.8 }],
  },
  nuvem: {
    name: 'Nuvem',
    colors: ['#DCE8FF', '#EBDDFF', '#FFE3EE'],
    blobs: [
      { color: '#B8CCFF', x: 0.2, y: 0.2, size: 0.8 },
      { color: '#FFC6DD', x: 0.85, y: 0.8, size: 0.8 },
    ],
  },
};

export type Appearance = 'dark' | 'light';
