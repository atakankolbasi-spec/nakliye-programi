import { describe, expect, it } from 'vitest'
import { hataCevir } from './supabase'

describe('Supabase hatalarının çevirisi', () => {
  it('giriş ve kayıt hataları', () => {
    expect(hataCevir({ code: 'invalid_credentials', message: 'Invalid login credentials' }).kod).toBe('gecersiz_giris')
    expect(hataCevir({ message: 'Invalid login credentials' }).kod).toBe('gecersiz_giris')
    expect(hataCevir({ code: 'user_already_exists', message: 'User already registered' }).kod).toBe('eposta_kayitli')
    expect(hataCevir({ code: 'email_exists' }).kod).toBe('eposta_kayitli')
    expect(hataCevir({ code: 'weak_password' }).kod).toBe('zayif_sifre')
    expect(hataCevir({ code: 'email_not_confirmed' }).kod).toBe('eposta_onayi')
    expect(hataCevir({ code: 'email_address_invalid' }).kod).toBe('gecersiz_eposta')
    expect(hataCevir({ code: 'over_email_send_rate_limit' }).kod).toBe('cok_deneme')
    expect(hataCevir({ status: 429, message: 'Too many requests' }).kod).toBe('cok_deneme')
  })
  it('veritabanı işlevlerinin hata anahtarları', () => {
    for (const kod of ['giris_gerekli', 'zaten_uye', 'yetki_yok', 'davet_gecersiz', 'son_yonetici', 'gecersiz_ad'] as const) {
      expect(hataCevir({ code: 'P0001', message: kod }).kod).toBe(kod)
    }
  })
  it('yetki reddi ve bilinmeyen hata', () => {
    expect(hataCevir({ code: '42501', message: 'permission denied for table firmalar' }).kod).toBe('yetki_yok')
    expect(hataCevir({ message: 'fetch failed' }).kod).toBe('baglanti')
    expect(hataCevir(null).kod).toBe('baglanti')
    expect(hataCevir({ code: '23514', message: 'violates check constraint' }).kod).toBe('gecersiz_kayit')
  })
})
