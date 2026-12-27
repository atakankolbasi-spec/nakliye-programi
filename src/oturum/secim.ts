import { bellekOturum } from './bellek'
import { supabaseOturum } from './supabase'
import type { OturumKaynagi } from './tipler'

/** Ortama göre oturum kaynağı: Supabase ayarı varsa gerçek, yoksa (geliştirme ve test) bellek. */
export function oturumKaynagiSec(): OturumKaynagi {
  const url = import.meta.env.VITE_SUPABASE_URL
  const anahtar = import.meta.env.VITE_SUPABASE_KEY
  if (url && anahtar) return supabaseOturum(url, anahtar)
  // Yayın derlemesinde bellek moduna sessizce düşmek yerine açıkça dur.
  if (import.meta.env.PROD && import.meta.env.MODE !== 'e2e') throw new Error('Supabase ayarı eksik')
  return bellekOturum(window.localStorage)
}
