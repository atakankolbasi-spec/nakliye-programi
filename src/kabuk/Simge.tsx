const yollar = {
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
