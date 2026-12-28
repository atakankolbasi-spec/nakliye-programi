const yollar = {
  // Sol menünün dolu, altın simgeleri (dolgu rengi Kabuk'taki "altin" geçişinden gelir).
  mEv: <path className="dolu" d="M12 2.5 1.8 11.2h2.7V21h5.7v-6h3.6v6h5.7v-9.8h2.7z" />,
  mTir: <g className="dolu"><path d="M1.5 5.5H14v11H1.5zM15 8.5h4.3l3.2 4v4H15z" /><circle cx="6" cy="18" r="2.3" stroke="#0b0c0f" /><circle cx="18.5" cy="18" r="2.3" stroke="#0b0c0f" /></g>,
  mKisiler: <g className="dolu"><circle cx="8.5" cy="8" r="3.6" /><circle cx="17" cy="9" r="2.9" /><path d="M1.3 20.5c.5-4.7 3.4-6.8 7.2-6.8s6.7 2.1 7.2 6.8z" /><path d="M17.3 20.5c-.1-2.3-.8-4.2-2.1-5.5 3.9-.6 6.9 1.300 7.600 5.500z" /></g>,
  mKamyon: <g className="dolu"><path fillRule="evenodd" d="M5.5 3h13A1.5 1.5 0 0 1 20 4.500V18H4V4.500A1.500 1.500 0 0 1 5.500 3zM6.500 6v5.500h11V6zM6 13.500v2h3v-2zM15 13.500v2h3v-2z" /><path d="M4.500 19h4v2.500h-4zM15.500 19h4v2.500h-4z" /></g>,
  mSofor: <g className="dolu"><circle cx="12" cy="8" r="4.2" /><path d="M3.3 21.5c.7-5.2 4.3-7.7 8.7-7.7s8 2.500 8.700 7.700z" /></g>,
  mGrafik: <path className="dolu" d="M3 13h4v8H3zM10 8h4v13h-4zM17 3h4v18h-4z" />,
  home: <path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  box: <><path d="M21 8l-9-5-9 5v8l9 5 9-5z" /><path d="M3 8l9 5 9-5M12 13v8" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.5 3.2-5.5 6.5-5.5s5.900 2 6.500 5.500M16 4.800a3.500 3.500 0 0 1 0 6.400M18.500 14.800c1.700.800 2.700 2.600 3 5.200" /></>,
  truck: <><path d="M2 6h11v10H2zM13 9h5l3 3.500V16h-8z" /><circle cx="6.500" cy="17.500" r="1.800" /><circle cx="17" cy="17.500" r="1.800" /></>,
  id: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2" /><path d="M5.500 16c.6-1.700 2-2.500 3.500-2.500s2.900.8 3.500 2.500M15 10h3.500M15 14h3.500" /></>,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />,
  plus: <path d="M12 5v14M5 12h14" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.500-3.500" /></>,
  up: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  down: <path d="M3 7l6 6 4-4 8 8M15 17h6v-6" />,
  eye: <><path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  edit: <path d="M4 20h4l10-10-4-4L4 16zM14 6l4 4" />,
  trash: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  undo: <path d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12h-2" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  tarti: <><path d="M6.5 9h11l2.5 11h-16z" /><circle cx="12" cy="6" r="3" /></>,
  yazdir: <><path d="M7 8V3h10v5M7 17H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-3" /><path d="M7 14h10v7H7z" /></>,
  check: <path d="M5 12.500l4.500 4.500L19 7" />,
  clock: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7.500V12l3 2" /></>,
  wrench: <path d="M14.500 6.500a4 4 0 0 0-5.200 5.200L4 17v3h3l5.300-5.300a4 4 0 0 0 5.200-5.200l-2.500 2.500-2-2z" />,
  wallet: <><rect x="3" y="6" width="18" height="14" rx="2.500" /><path d="M3 10h18M16 15h2" /></>,
}
export type SimgeAdi = keyof typeof yollar

export function Simge({ ad }: { ad: SimgeAdi }) {
  return (
    <svg className="simge" viewBox="0 0 24 24" aria-hidden="true">
      {yollar[ad]}
    </svg>
  )
}
