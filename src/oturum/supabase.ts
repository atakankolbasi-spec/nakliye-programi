import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'
import {
  OturumHatasi,
  type Davet,
  type Firma,
  type FirmaDurumu,
  type HataKodu,
  type KayitBilgisi,
  type Oturum,
  type OturumKaynagi,
  type Rol,
  type Uye,
} from './tipler'
import { adGecerli, epostaGecerli, firmaBilgisiTemizle, sifreGecerli } from './yetki'

type HamHata = { message?: string; code?: string; status?: number } | null | undefined

const kimlikHatalari: Record<string, HataKodu> = {
  invalid_credentials: 'gecersiz_giris',
  user_already_exists: 'eposta_kayitli',
  email_exists: 'eposta_kayitli',
  weak_password: 'zayif_sifre',
  email_not_confirmed: 'eposta_onayi',
  email_address_invalid: 'gecersiz_eposta',
  over_email_send_rate_limit: 'cok_deneme',
  over_request_rate_limit: 'cok_deneme',
  '42501': 'yetki_yok',
  // Veritabanındaki alan sınırı (check) ya da boş bırakılamaz alan ihlali.
  '23514': 'gecersiz_kayit',
  '23502': 'gecersiz_kayit',
}
const mesajHatalari: [string, HataKodu][] = [
  ['Invalid login credentials', 'gecersiz_giris'],
  ['User already registered', 'eposta_kayitli'],
  ['Email not confirmed', 'eposta_onayi'],
]
/** Veritabanı işlevlerinin `raise exception` ile verdiği anahtarlar. */
const islevHatalari: HataKodu[] = ['giris_gerekli', 'zaten_uye', 'yetki_yok', 'davet_gecersiz', 'son_yonetici', 'gecersiz_ad', 'gecersiz_kayit']

/** Supabase'in (giriş ve veritabanı) hatasını ekranda gösterdiğimiz hata koduna çevirir. */
export function hataCevir(h: HamHata): OturumHatasi {
  const mesaj = h?.message ?? ''
  const kod =
    (h?.code && kimlikHatalari[h.code]) ||
    islevHatalari.find((k) => mesaj === k) ||
    mesajHatalari.find(([parca]) => mesaj.includes(parca))?.[1] ||
    (h?.status === 429 ? 'cok_deneme' : 'baglanti')
  return new OturumHatasi(kod)
}

interface UyelikSatiri {
  rol: Rol
  ad_soyad: string
  firmalar: { id: string; ad: string; durum: FirmaDurumu; deneme_bitis: string; adres: string; telefon: string } | null
}

/** Gerçek oturum: Supabase Auth + veritabanındaki firma/üye/davet kuralları. */
export function supabaseOturum(url: string, anahtar: string, sb: SupabaseClient = createClient(url, anahtar)): OturumKaynagi {
  const at = (kod: HataKodu): never => {
    throw new OturumHatasi(kod)
  }
  const rpc = async <T>(ad: string, girdi?: Record<string, unknown>): Promise<T> => {
    const { data, error } = await sb.rpc(ad, girdi)
    if (error) throw hataCevir(error)
    return data as T
  }
  const oturumKur = async (k: User): Promise<Oturum> => {
    const { data, error } = await sb
      .from('firma_uyeleri')
      .select('rol, ad_soyad, firmalar(id, ad, durum, deneme_bitis, adres, telefon)')
      .eq('kullanici_id', k.id)
      .maybeSingle()
    if (error) throw hataCevir(error)
    const u = data as unknown as UyelikSatiri | null
    const f = u?.firmalar
    const firma: Firma | null = f ? { id: f.id, ad: f.ad, durum: f.durum, denemeBitis: f.deneme_bitis, adres: f.adres, telefon: f.telefon } : null
    const adSoyad = u?.ad_soyad ?? (typeof k.user_metadata?.ad_soyad === 'string' ? k.user_metadata.ad_soyad : '')
    return { kullanici: { id: k.id, eposta: k.email ?? '', adSoyad }, firma, rol: firma && u ? u.rol : null }
  }
  const kullanici = async (): Promise<User> => {
    const { data } = await sb.auth.getSession()
    return data.session?.user ?? at('giris_gerekli')
  }
  const mevcut = async () => {
    const { data } = await sb.auth.getSession()
    return data.session ? oturumKur(data.session.user) : null
  }
  const davetBilgisi = async (kod: string) => {
    const satirlar = await rpc<{ firma_adi: string; rol: Rol }[] | null>('davet_bilgisi', { p_kod: kod })
    const s = satirlar?.[0]
    return s ? { firmaAdi: s.firma_adi, rol: s.rol } : null
  }

  return {
    mevcut,
    davetBilgisi,
    async kayit(g: KayitBilgisi) {
      if (!epostaGecerli(g.eposta)) at('gecersiz_eposta')
      if (!sifreGecerli(g.sifre)) at('zayif_sifre')
      if (!adGecerli(g.adSoyad) || (g.firmaAdi !== undefined && !adGecerli(g.firmaAdi))) at('gecersiz_ad')
      // Geçersiz davetle boşuna hesap açılmasın.
      if (g.davetKodu && !(await davetBilgisi(g.davetKodu))) at('davet_gecersiz')
      const { data, error } = await sb.auth.signUp({
        email: g.eposta.trim(),
        password: g.sifre,
        options: { data: { ad_soyad: g.adSoyad.trim() } },
      })
      if (error) throw hataCevir(error)
      // E-posta onayı açıkken kayıtlı adres için Supabase kimliksiz sahte kullanıcı döndürür.
      if (data.user && data.user.identities?.length === 0) at('eposta_kayitli')
      if (!data.session || !data.user) at('eposta_onayi')
      if (g.davetKodu) await rpc('davet_kabul', { p_kod: g.davetKodu, p_ad_soyad: g.adSoyad })
      else if (g.firmaAdi !== undefined) await rpc('firma_olustur', { p_firma_adi: g.firmaAdi, p_ad_soyad: g.adSoyad })
      return oturumKur(data.user as User)
    },
    async giris(eposta, sifre) {
      const { data, error } = await sb.auth.signInWithPassword({ email: eposta.trim(), password: sifre })
      if (error || !data.user) throw hataCevir(error)
      return oturumKur(data.user)
    },
    async cikis() {
      await sb.auth.signOut({ scope: 'local' })
    },
    async sifreSifirlamaIste(eposta) {
      const adres = typeof window === 'undefined' ? undefined : `${window.location.origin}/sifre-yenile`
      const { error } = await sb.auth.resetPasswordForEmail(eposta.trim(), { redirectTo: adres })
      if (error) throw hataCevir(error)
    },
    async sifreDegistir(yeni) {
      await kullanici()
      if (!sifreGecerli(yeni)) at('zayif_sifre')
      const { error } = await sb.auth.updateUser({ password: yeni })
      if (error) throw hataCevir(error)
    },
    async firmaKur(firmaAdi, adSoyad) {
      const k = await kullanici()
      await rpc('firma_olustur', { p_firma_adi: firmaAdi, p_ad_soyad: adSoyad })
      return oturumKur(k)
    },
    async firmaBilgisiGuncelle(adres, telefon) {
      const k = await kullanici()
      const temiz = firmaBilgisiTemizle(adres, telefon) ?? at('gecersiz_kayit')
      // Kural gereği değişmeyen satır hata vermez, boş döner; bunu "yetki yok" sayarız.
      const { data, error } = await sb.from('firmalar').update(temiz).not('id', 'is', null).select('id')
      if (error) throw hataCevir(error)
      if ((data ?? []).length !== 1) at('yetki_yok')
      return oturumKur(k)
    },
    async uyeler(): Promise<Uye[]> {
      await kullanici()
      const { data, error } = await sb.from('firma_uyeleri').select('kullanici_id, ad_soyad, eposta, rol').order('katildi')
      if (error) throw hataCevir(error)
      return (data ?? []).map((s) => ({ kullaniciId: s.kullanici_id, adSoyad: s.ad_soyad, eposta: s.eposta, rol: s.rol as Rol }))
    },
    async rolDegistir(kullaniciId, rol) {
      await rpc('uye_rol_degistir', { p_kullanici: kullaniciId, p_rol: rol })
    },
    async uyeCikar(kullaniciId) {
      await rpc('uye_cikar', { p_kullanici: kullaniciId })
    },
    async davetler(): Promise<Davet[]> {
      await kullanici()
      const { data, error } = await sb
        .from('davetler')
        .select('kod, rol, son_gecerlilik')
        .eq('iptal', false)
        .is('kullanildi', null)
        .gt('son_gecerlilik', new Date().toISOString())
        .order('olusturuldu')
      if (error) throw hataCevir(error)
      return (data ?? []).map((s) => ({ kod: s.kod, rol: s.rol as Rol, sonGecerlilik: s.son_gecerlilik }))
    },
    async davetOlustur(rol) {
      const satirlar = await rpc<{ kod: string; rol: Rol; son_gecerlilik: string }[]>('davet_olustur', { p_rol: rol })
      const s = satirlar?.[0] ?? at('baglanti')
      return { kod: s.kod, rol: s.rol, sonGecerlilik: s.son_gecerlilik }
    },
    async davetIptal(kod) {
      await rpc('davet_iptal', { p_kod: kod })
    },
    async davetKabul(kod, adSoyad) {
      const k = await kullanici()
      await rpc('davet_kabul', { p_kod: kod, p_ad_soyad: adSoyad })
      return oturumKur(k)
    },
  }
}
