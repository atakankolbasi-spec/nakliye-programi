import { tr } from '../metin/tr'
import { OturumHatasi } from './tipler'

export const hataMetni = (e: unknown): string => (e instanceof OturumHatasi ? tr.hata[e.kod] : tr.hata.baglanti)
