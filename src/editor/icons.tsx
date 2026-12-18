import type { ReactNode } from 'react';

// Ícones da barra de ferramentas: SVG próprio em grade de 24, traço na cor do texto.
function Svg({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export const ICONS = {
  select: <Svg><path d="M5 3.5l13 7.2-5.6 1.5 3.3 6.2-2.4 1.3-3.3-6.2L6 17.6z" /></Svg>,
  pan: (
    <Svg>
      <path d="M8 12V6.5a1.5 1.5 0 013 0V11" />
      <path d="M11 10.5V5a1.5 1.5 0 013 0v5.5" />
      <path d="M14 10.5V6.5a1.5 1.5 0 013 0v6.5a7 7 0 01-7 7h-.6a6 6 0 01-4.6-2.2L3.6 15a1.5 1.5 0 012.3-1.9L8 15" />
    </Svg>
  ),
  measure: (
    <Svg>
      <rect x="2.5" y="8.5" width="19" height="7" rx="1" />
      <path d="M6 8.5v3M9.5 8.5v2M13 8.5v3M16.5 8.5v2" />
    </Svg>
  ),
  calibrate: (
    <Svg>
      <rect x="3" y="3" width="18" height="12" rx="1.5" />
      <path d="M3 11l5-4 4 3 3-2 6 5" />
      <path d="M4 20h16M4 18v4M20 18v4" />
    </Svg>
  ),
  polygon: (
    <Svg>
      <path d="M12 3.5l8 5.5-3 10H7L4 9z" />
      <circle cx="12" cy="3.5" r="1.4" fill="currentColor" />
      <circle cx="20" cy="9" r="1.4" fill="currentColor" />
      <circle cx="17" cy="19" r="1.4" fill="currentColor" />
      <circle cx="7" cy="19" r="1.4" fill="currentColor" />
      <circle cx="4" cy="9" r="1.4" fill="currentColor" />
    </Svg>
  ),
  erase: (
    <Svg>
      <path d="M3.5 15.5L13 6l5 5-9.5 9.5H6z" />
      <path d="M8.5 10.5l5 5M11 20.5h9" />
    </Svg>
  ),
  text: <Svg><path d="M5 6V4h14v2M12 4v16M9 20h6" /></Svg>,
  multi: (
    <Svg>
      <rect x="3" y="3" width="8" height="8" rx="1" />
      <rect x="13" y="13" width="8" height="8" rx="1" />
      <path d="M17 4v6M14 7h6" />
    </Svg>
  ),
  duplicate: (
    <Svg>
      <rect x="8" y="8" width="12" height="12" rx="1.5" />
      <path d="M16 8V5.5A1.5 1.5 0 0014.5 4h-9A1.5 1.5 0 004 5.5v9A1.5 1.5 0 005.5 16H8" />
    </Svg>
  ),
  rotate: (
    <Svg>
      <path d="M20 12a8 8 0 11-2.3-5.6" />
      <path d="M20 4v4.5h-4.5" />
    </Svg>
  ),
  remove: (
    <Svg>
      <path d="M4 7h16M10 11v6M14 11v6" />
      <path d="M6 7l1 13h10l1-13M9 7V4h6v3" />
    </Svg>
  ),
  fit: <Svg><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /><rect x="8.5" y="8.5" width="7" height="7" rx="1" /></Svg>,
  snap: (
    <Svg>
      <path d="M6 4v7a6 6 0 0012 0V4" />
      <path d="M6 4h3.5v7a2.5 2.5 0 005 0V4H18" />
      <path d="M6 7.5h3.5M14.5 7.5H18" />
    </Svg>
  ),
  // Alinhar: linha de referência + duas barras. "Fundo" é o lado de cima da planta.
  left: <Svg><path d="M4 3v18" /><rect x="7" y="6" width="12" height="4" rx="1" /><rect x="7" y="14" width="7" height="4" rx="1" /></Svg>,
  centerX: <Svg><path d="M12 3v18" /><rect x="5" y="6" width="14" height="4" rx="1" /><rect x="8" y="14" width="8" height="4" rx="1" /></Svg>,
  right: <Svg><path d="M20 3v18" /><rect x="5" y="6" width="12" height="4" rx="1" /><rect x="10" y="14" width="7" height="4" rx="1" /></Svg>,
  top: <Svg><path d="M3 4h18" /><rect x="6" y="7" width="4" height="12" rx="1" /><rect x="14" y="7" width="4" height="7" rx="1" /></Svg>,
  centerY: <Svg><path d="M3 12h18" /><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="8" width="4" height="8" rx="1" /></Svg>,
  bottom: <Svg><path d="M3 20h18" /><rect x="6" y="5" width="4" height="12" rx="1" /><rect x="14" y="10" width="4" height="7" rx="1" /></Svg>,
  spreadX: <Svg><path d="M3 4v16M21 4v16" /><rect x="6.5" y="8" width="3.5" height="8" rx="1" /><rect x="14" y="8" width="3.5" height="8" rx="1" /></Svg>,
  spreadY: <Svg><path d="M4 3h16M4 21h16" /><rect x="8" y="6.5" width="8" height="3.5" rx="1" /><rect x="8" y="14" width="8" height="3.5" rx="1" /></Svg>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;
