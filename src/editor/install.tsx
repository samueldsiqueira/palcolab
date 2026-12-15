import { useEffect, useState } from 'react';
import { btnCls } from './ui';

// Evento do Chrome/Edge/Samsung que permite abrir o diálogo nativo de instalação.
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// O evento pode chegar antes de o React montar, então fica guardado aqui no módulo.
let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallPromptEvent; notify(); });
  window.addEventListener('appinstalled', () => { deferred = null; notify(); });
}

const standalone = () =>
  typeof window !== 'undefined' &&
  (matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

type Guide = { title: string; steps: string[] };

// Sem diálogo nativo, o caminho depende do aparelho e do navegador.
function guide(): Guide {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const inApp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|; wv\)/.test(ua);
  if (inApp) return { title: 'Abra no navegador do aparelho', steps: ['Este link abriu dentro de outro app, que não permite instalar.', 'Toque no menu (⋯ ou ⋮) e escolha "Abrir no navegador", ou copie o endereço.', ios ? 'Abra o endereço no Safari e toque em Instalar app de novo.' : 'Abra o endereço no Chrome e toque em Instalar app de novo.'] };
  if (ios && /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)) return { title: 'No iPhone e iPad, use o Safari', steps: ['Só o Safari instala apps da web no iOS.', 'Copie o endereço desta página e abra no Safari.', 'No Safari: botão Compartilhar, depois "Adicionar à Tela de Início".'] };
  if (ios) return { title: 'Instalar no iPhone ou iPad', steps: ['Toque no botão Compartilhar (quadrado com seta para cima).', 'Role a lista e toque em "Adicionar à Tela de Início".', 'Confirme em "Adicionar". O ícone do PalcoLab aparece na tela inicial.'] };
  if (/Android/.test(ua)) return { title: 'Instalar no Android', steps: ['Toque no menu do navegador (⋮).', 'Escolha "Instalar app" ou "Adicionar à tela inicial".', 'Confirme em "Instalar". Em aba anônima a opção não aparece.'] };
  return { title: 'Instalar no computador', steps: ['No Chrome ou Edge: ícone de instalar no fim da barra de endereço, ou menu, "Transmitir, salvar e compartilhar", "Instalar página como app".', 'No Safari (Mac): menu Arquivo, "Adicionar ao Dock".', 'O Firefox de computador não instala apps da web.'] };
}

// Botão "Instalar app": abre o diálogo nativo quando o navegador oferece; senão, mostra o passo a passo.
// Some quando o app já roda instalado.
export function InstallButton({ className = btnCls, onDone }: { className?: string; onDone?: () => void }) {
  const [, tick] = useState(0);
  const [help, setHelp] = useState<Guide | null>(null);

  useEffect(() => {
    const fn = () => tick((n) => n + 1);
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }, []);

  if (standalone()) return null;

  const install = async () => {
    if (!deferred) { setHelp(guide()); return; }
    const ev = deferred;
    await ev.prompt();
    const { outcome } = await ev.userChoice;
    // O evento só vale uma vez.
    deferred = null;
    notify();
    if (outcome === 'accepted') onDone?.();
  };

  return (
    <>
      <button className={className} onClick={install}>Instalar app</button>
      {help && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-4" onClick={() => { setHelp(null); onDone?.(); }}>
          <div className="w-full max-w-sm rounded-lg border border-slate-600 bg-slate-800 p-4 text-left shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-sm font-semibold text-slate-100">{help.title}</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-snug text-slate-300">
              {help.steps.map((s) => <li key={s}>{s}</li>)}
            </ol>
            <p className="mt-3 text-[11px] text-slate-500">Depois de instalado, o PalcoLab abre em tela cheia e funciona sem internet.</p>
            <button className={`${btnCls} mt-3 w-full`} onClick={() => { setHelp(null); onDone?.(); }}>Entendi</button>
          </div>
        </div>
      )}
    </>
  );
}
