'use client';

import { useEffect, useRef, useState } from 'react';

const views = [
  ['Ringkasan', ''],
  ['Tagihan', '#/tagihan'],
  ['Kuitansi', '#/kuitansi'],
] as const;

function House({ x, y, blue = false }: { x: number; y: number; blue?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={blue ? '#2257d6' : '#88a9e6'} strokeLinejoin="round">
      <path fill="#f6faff" d="M-67 0 0-34 67 0 0 34Z" />
      <path fill="#dae8ff" d="M-67 0 0 34 67 0V5L0 39-67 5Z" />
      <path fill="#fff" d="M-36 0V-26L-18-52 0-14V18Z" />
      <path fill={blue ? '#a2c2ff' : '#e5efff'} d="M0 18V-14L36-32V0Z" />
      <path fill="#fff" d="M-40-26-18-56 22-76 0-46Z" />
      <path fill={blue ? '#356ded' : '#cddfff'} d="M-18-56 22-76 41-34 1-14Z" />
      <path fill="#fff" d="M-40-26-18-56 1-14 1-9-18-48-40-21Z" />
      <path fill={blue ? '#2257d6' : '#cddfff'} d="M-23 6V-14L-12-9V12Z" />
      <path fill="white" d="M8-10 16-14V-3L8 1ZM22-17 30-21V-10L22-6Z" />
      <path d="M-20-31l5 2v6l-5-2Z" fill="#bed5ff" />
      <path d="M-9-60 10-19M0-65 19-24M9-70 28-29M18-74 37-33" stroke="white" opacity=".35"/>
      <path d="M-23 6l-13 7 11 6 13-7" fill="#d6e5ff"/>
      <path d="M-51 0v-16" strokeWidth="2"/>
      <ellipse cx="-51" cy="-18" rx="6" ry="11" fill={blue ? '#87b2ff' : '#e1edff'}/>
      <path d="M4 21l40-20v-7L4 14Z" fill="white"/>
      <path d="M9 12v6m8-10v6m8-10v6m8-10v6" />
    </g>
  );
}


export function Neighborhood({ paid = false }: { paid?: boolean }) {
  const x = paid ? 147 : 179;
  return (
    <svg aria-hidden="true" className={paid ? 'estate east' : 'estate west'} viewBox="0 0 340 300" fill="none">
      <g transform={paid ? 'translate(340 0) scale(-1 1)' : undefined}>
        <path stroke="#c7daf9" d="M0 32 340 202M0 184 162 103M0 277 250 152M0 132 267 266V300M0 144 255 272V300"/>
        <path stroke="#6895ed" strokeWidth="1.6" strokeDasharray="4 5" d={paid ? 'M147 188 281 255V300' : 'M179 188 281 239V300'}/>
        <circle cx="281" cy="283" r="4" fill="white" stroke="#2257d6" strokeWidth="2"/>
        <House x={paid ? 32 : 12} y={paid ? 104 : 76}/>
        {paid ? <House x={12} y={207}/> : <House x={67} y={212}/>}
        <House x={x} y={155} blue/>
      </g>
      <g className="status-label" transform={`translate(${paid ? 340-x : x} 44)`}>
        <g className="status-full">
        <rect x="-54" y="-16" width="108" height="32" rx="10" fill="white" stroke="#cbdaf2"/>
        <text x="11" y="4" textAnchor="middle" fontSize="12" fontWeight="600" fill="#27354b">{paid ? 'Lunas' : 'Tunggakan'}</text>
        </g>
        <g className="status-mark">
        <circle cx="-36" r="9" fill={paid ? '#10734a' : '#b02419'}/>
        <path stroke="white" strokeWidth="1.8" strokeLinecap="round" d={paid ? 'M-40 0l3 3 5-6' : 'M-36-4v4m0 4v.1'}/>
        </g>
      </g>
    </svg>
  );
}

export function ReceiptFlow() {
  return (
    <svg viewBox="0 0 420 240" aria-hidden="true" fill="none" strokeLinejoin="round">
      <path d="M77 149l81 41 119-61" stroke="#6594ef" strokeWidth="2" strokeDasharray="5 5"/>
      <House x={77} y={135} blue/>
      <circle cx="168" cy="185" r="17" fill="#2257d6"/>
      <path d="M160 189l16-8-8-3m8 3-3 8" stroke="white" strokeWidth="2"/>
      <g transform="translate(222 24) rotate(7 70 92)">
        <path d="M0 0h142v184l-12-7-12 7-12-7-12 7-12-7-12 7-12-7-12 7-12-7-12 7-11-7-11 7Z" fill="white" stroke="#96b8fa" strokeWidth="2"/>
        <path d="M18 25h58M18 144h104" stroke="#2257d6" strokeWidth="7"/>
        <path d="M18 57h36m39 0h30M18 78h44m31 0h30M18 99h28m47 0h30" stroke="#afcbff" strokeWidth="5"/>
        <path d="M15 121h112" stroke="#7ba4f3" strokeDasharray="4 4"/>
        <circle cx="139" cy="28" r="25" fill="#10734a" stroke="white" strokeWidth="4"/>
        <path d="M128 28l8 8 14-16" stroke="white" strokeWidth="4"/>
      </g>
    </svg>
  );
}

export function Hero() {
  const demo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
  const [view, setView] = useState(0);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const frame = useRef<HTMLIFrameElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const stopGuard = useRef<(() => void) | null>(null);
  useEffect(() => {
    const remember = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || target === frame.current) return;
      lastFocus.current = target === document.body ? null : target;
    };
    document.addEventListener('focusin', remember);
    return () => {
      document.removeEventListener('focusin', remember);
      stopGuard.current?.();
    };
  }, []);
  function select(index: number) {
    frame.current?.contentWindow?.location.replace('/dashboard/' + views[index][1]);
  }
  function syncView() {
    const win = frame.current?.contentWindow;
    if (!win) return;
    // Keep focus on the landing control the visitor used instead of letting
    // the embedded dashboard take it when its heading renders.
    stopGuard.current?.();
    const guard = () => {
      const active = win.document.activeElement;
      if (active?.id !== 'judul') return;
      const restore = lastFocus.current;
      if (restore?.isConnected) restore.focus({ preventScroll: true });
      else (active as HTMLElement | null)?.blur();
    };
    win.document.addEventListener('focusin', guard);
    stopGuard.current = () => win.document.removeEventListener('focusin', guard);
    guard();
    if (win.location.pathname !== '/dashboard/') {
      win.location.replace('/dashboard/');
      window.scrollTo(0, 0);
      return;
    }
    const sync = () => setView(views.findIndex(([, hash]) => hash === win.location.hash.split('/').slice(0, 2).join('/')));
    sync();
    win.addEventListener('hashchange', sync);
  }
  return (
    <section className="hero-depan" aria-labelledby="headline">
      <div className="hero-scene">
        <Neighborhood/><Neighborhood paid/>
        <div className="hero-copy">
          <h1 id="headline">Iuran satu RT,<br/> <span>jelas per rumah.</span></h1>
          <p>Pantau tagihan tiap rumah, catat pembayaran, dan terbitkan kuitansi dari satu dashboard.</p>
          <div className="hero-actions">
            <a className="btn primary lg" href={demo ? '/dashboard/' : '/login/'}>{demo ? 'Coba demo' : 'Masuk'}
              <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M2 10h15m-6-6 6 6-6 6"/></svg>
            </a>
            <a className="btn lg" href={demo ? '#manfaat' : '#denah'} onClick={() => demo && select(1)}>Lihat tagihan</a>
          </div>
          <small>{demo ? 'Tanpa daftar · Data rekaan' : 'Contoh di halaman ini memakai data rekaan'}</small>
        </div>
      </div>
      <div id="manfaat" className="hero-colophon">
        <div className="device">
          {demo ? <>
            <div className="demo-bar">
              <span className="demo-title">RT Billing <span>/ Demo</span></span>
              <div role="group" aria-label="Tampilan demo" className="switcher">
                {views.map(([label], i) => <button type="button" key={label} aria-pressed={i===view} onClick={() => select(i)}>{label}</button>)}
              </div>
              <a className="open-demo" href={'/dashboard/' + (views[view]?.[1] ?? '')}>Buka demo
                <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 13 13 3M4 3h9v9"/></svg>
              </a>
            </div>
            <a className="skip-demo" href="#denah">Lewati dashboard interaktif</a>
            <div className="demo-window">
              {mounted && <iframe ref={frame} onLoad={syncView} title="Dashboard interaktif RT Billing" src="/dashboard/" />}
            </div>
          </> : <a className="product-image" href="/login/" aria-label="Ringkasan demo dengan data rekaan. Masuk ke RT Billing">
            <picture><source media="(max-width: 767px)" srcSet="/preview/dashboard-mobile.webp" width="780" height="1240"/>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/preview/dashboard-desktop.webp" alt="" width={2560} height={1520} fetchPriority="high" decoding="async" style={{ color: 'transparent' }} />
            </picture>
          </a>}
        </div>
      </div>
    </section>
  );
}
