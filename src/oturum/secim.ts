import { createClient } from '@supabase/supabase-js'
import { bellekCariler, type CariKimligi } from '../cari/bellek'
import { supabaseCariler } from '../cari/supabase'
import type { CariKaynagi } from '../cari/tipler'
import { bellekAraclar, bellekSuruculer } from '../filo/bellek'
import { supabaseAraclar, supabaseSuruculer } from '../filo/supabase'
import type { AracKaynagi, FiloKimligi, SurucuKaynagi } from '../filo/tipler'
import { bellekOturum } from './bellek'
import { supabaseOturum } from './supabase'
import type { OturumKaynagi } from './tipler'

export interface Ortam {
  oturum: OturumKaynagi
  /** Giriş yapmış firmanın cari kaynağı. */
  cariler(kim: CariKimligi): CariKaynagi
  /** Giriş yapmış firmanın araç ve sürücü kaynakları. */
  araclar(kim: FiloKimligi): AracKaynagi
  suruculer(kim: FiloKimligi): SurucuKaynagi
}

/** Ortama göre kaynaklar: Supabase ayarı varsa gerçek, yoksa (geliştirme ve test) bellek. */
export function ortamSec(): Ortam {
  const url = import.meta.env.VITE_SUPABASE_URL
  const anahtar = import.meta.env.VITE_SUPABASE_KEY
  if (url && anahtar) {
    const sb = createClient(url, anahtar)
    const cariler = supabaseCariler(sb)
    const araclar = supabaseAraclar(sb)
    return {
      oturum: supabaseOturum(url, anahtar, sb), cariler: () => cariler, araclar: () => araclar,
      suruculer: (kim) => supabaseSuruculer(sb, kim.kimlikGorur),
    }
  }
  // Yayın derlemesinde bellek moduna sessizce düşmek yerine açıkça dur.
  if (import.meta.env.PROD && import.meta.env.MODE !== 'e2e') throw new Error('Supabase ayarı eksik')
  const depo = window.localStorage
  return {
    oturum: bellekOturum(depo), cariler: (kim) => bellekCariler(depo, kim),
    araclar: (kim) => bellekAraclar(depo, kim), suruculer: (kim) => bellekSuruculer(depo, kim),
  }
}
