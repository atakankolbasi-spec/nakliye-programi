import { createClient } from '@supabase/supabase-js'
import { bellekCariler, type CariKimligi } from '../cari/bellek'
import { supabaseCariler } from '../cari/supabase'
import type { CariKaynagi } from '../cari/tipler'
import { bellekOturum } from './bellek'
import { supabaseOturum } from './supabase'
import type { OturumKaynagi } from './tipler'

export interface Ortam {
  oturum: OturumKaynagi
  /** Giriş yapmış firmanın cari kaynağı. */
  cariler(kim: CariKimligi): CariKaynagi
}

/** Ortama göre kaynaklar: Supabase ayarı varsa gerçek, yoksa (geliştirme ve test) bellek. */
export function ortamSec(): Ortam {
  const url = import.meta.env.VITE_SUPABASE_URL
  const anahtar = import.meta.env.VITE_SUPABASE_KEY
  if (url && anahtar) {
    const sb = createClient(url, anahtar)
    const cariler = supabaseCariler(sb)
    return { oturum: supabaseOturum(url, anahtar, sb), cariler: () => cariler }
  }
  // Yayın derlemesinde bellek moduna sessizce düşmek yerine açıkça dur.
  if (import.meta.env.PROD && import.meta.env.MODE !== 'e2e') throw new Error('Supabase ayarı eksik')
  return { oturum: bellekOturum(window.localStorage), cariler: (kim) => bellekCariler(window.localStorage, kim) }
}
