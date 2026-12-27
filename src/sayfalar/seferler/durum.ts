import type { SeferDurumu } from '../../alan/tipler'
import { tr } from '../../metin/tr'

const renk: Record<SeferDurumu, string> = {
  planlandi: 'var(--mut)', yuklendi: 'var(--g)', yolda: 'var(--blu)', teslim_edildi: 'var(--grn)',
  fatura_bekliyor: 'var(--org)', kapandi: 'var(--vio)', iptal: 'var(--red)',
}
export const durumSirasi: SeferDurumu[] = ['planlandi', 'yuklendi', 'yolda', 'teslim_edildi', 'fatura_bekliyor', 'kapandi', 'iptal']

export function durumBilgisi(d: SeferDurumu): { ad: string; renk: string } {
  return { ad: tr.durum[d], renk: renk[d] }
}
