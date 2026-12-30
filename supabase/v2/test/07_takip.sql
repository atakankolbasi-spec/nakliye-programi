-- Otomatik T1/T2 takibi testleri: liste kendiliğinden kurulur, firmalar birbirini görmez, yetkisiz üye bildirim almaz.
\set p  a0000000-0000-0000-0000-00000000000f
\set a1 a0000000-0000-0000-0000-000000000001
\set a2 a0000000-0000-0000-0000-000000000002
\set a3 a0000000-0000-0000-0000-000000000003
\set b1 b0000000-0000-0000-0000-000000000001
select test.sahip();
update public.nt_space set last_success = now(), push_key = 'ACIK-ANAHTAR';
-- Önceki testlerden kalan gümrük kayıtları temizlenir; sürümler sıfırdan başlar.
delete from public.kayit_deposu where alan in ('mrn', 'v5');
delete from public.nt_watch;
select test.giris(:'p');
select id as fa from public.firmalar where kod = 'aras' \gset
select id as fb from public.firmalar where kod = 'batum' \gset
select public.platform_firma_guncelle(:'fa', p_durum => 'etkin');
select public.platform_firma_guncelle(:'fb', p_durum => 'etkin');
select test.giris(:'a1');
select public.uye_guncelle(:'a2', 'Ali Aras', 'personel', array['gumruk'], true, null, true);
select public.uye_guncelle(:'a3', 'Aslı Aras', 'personel', array['finans'], false, null, true);

-- 1. Üyelik bağı
select test.sahip();
select test.esit('mevcut üyeler bağlanır: yönetici açık', (select active::text from public.nt_members where person = :'a1' and company = :'fa'), 'true');
select test.esit('gümrük yetkili personel açık', (select active::text from public.nt_members where person = :'a2'), 'true');
select test.esit('gümrük yetkisi olmayan personel kapalı', (select active::text from public.nt_members where person = :'a3'), 'false');
select test.esit('hiçbir üye takip kaydını elle değiştiremez', (select bool_or(can_edit)::text from public.nt_members where company in (:'fa', :'fb')), 'false');
select test.esit('program sahibi takip üyesi değildir', (select count(*)::text from public.nt_members where person = :'p'), '0');

-- 2. Liste kendiliğinden kurulur
select test.giris(:'a1');
select public.depo_yaz('[
  {"alan":"mrn","kayit":"#tum","surum":0,"veri":[
    {"number":"26TR00000000000001","kind":"T1","trip":"general","events":[]},
    {"number":"26TR00000000000002","kind":"T2","archived":true},
    {"number":"26TR00000000000003","kind":"T1","proof":"teslim.pdf"},
    {"number":"26TR00000000000004","kind":"T1","auto":false},
    {"number":"26TR00000000000005","kind":"T1","example":true},
    {"number":"KISA","kind":"T1"},
    {"number":"26TR00000000000006","kind":"T9"}]},
  {"alan":"v5","kayit":"#tum","surum":0,"veri":{"rows":[
    {"type":"border","doc":"T1","mrn":"26 tr 0000 0000 0000 07"},
    {"type":"border","doc":"T1","mrn":"26TR00000000000001"},
    {"type":"load","doc":"T1","mrn":"26TR00000000000008"},
    {"type":"border","doc":"CMR","mrn":"26TR00000000000009"}]}}
]'::jsonb) ? 'surumler' as yazildi \gset
select test.esit('kayıt yazıldı', :'yazildi', 't');
select test.sahip();
select test.esit('açık belgeler takibe girer', (select string_agg(right(mrn, 2), ',' order by mrn) from public.nt_watch where company = :'fa' and active), '01,07');
select test.esit('arşivli, kanıtlı ve takibi kapatılan belge takip edilmez', (select count(*)::text from public.nt_watch where company = :'fa' and right(mrn, 2) in ('02', '03', '04')), '0');
select test.esit('örnek, geçersiz numara ve tanınmayan tür alınmaz', (select count(*)::text from public.nt_watch where company = :'fa' and right(mrn, 2) in ('05', '06', '08', '09')), '0');
select test.esit('sınır planındaki numara boşluksuz ve büyük harfle kaydedilir', (select mrn from public.nt_watch where company = :'fa' and right(mrn, 2) = '07'), '26TR00000000000007');
select test.esit('başka firmaya belge yazılmaz', (select count(*)::text from public.nt_watch where company = :'fb'), '0');

-- 3. Kapatma, yeniden açma, silme
select test.giris(:'a1');
select public.depo_yaz('[{"alan":"mrn","kayit":"#tum","surum":1,"veri":[
  {"number":"26TR00000000000001","kind":"T1","auto":false},
  {"number":"26TR00000000000004","kind":"T1"}]}]'::jsonb) ? 'surumler' as yazildi \gset
select test.esit('kayıt yazıldı', :'yazildi', 't');
select test.sahip();
select test.esit('takibi kapatılan durur, açılan başlar', (select string_agg(right(mrn, 2) || active::text, ',' order by mrn) from public.nt_watch where company = :'fa'), '01false,04true,07true');
select test.giris(:'a1');
select public.depo_yaz('[{"alan":"v5","kayit":"#tum","surum":1,"veri":null}]'::jsonb) ? 'surumler' as yazildi \gset
select test.esit('kayıt yazıldı', :'yazildi', 't');
select test.sahip();
select test.esit('kaydı silinen belgenin takibi durur', (select active::text from public.nt_watch where company = :'fa' and right(mrn, 2) = '07'), 'false');
select test.giris(:'a1');
select public.depo_yaz('[{"alan":"mrn","kayit":"#tum","surum":2,"veri":[{"number":"26TR00000000000001","kind":"T1"},{"number":"26TR00000000000004","kind":"T1"}]}]'::jsonb) ? 'surumler' as yazildi \gset
select test.esit('kayıt yazıldı', :'yazildi', 't');

-- 4. Firmalar birbirini görmez
select test.giris(:'b1');
select public.depo_yaz('[{"alan":"mrn","kayit":"#tum","surum":0,"veri":[{"number":"26TR00000000000001","kind":"T1"}]}]'::jsonb) ? 'surumler' as yazildi \gset
select test.esit('kayıt yazıldı', :'yazildi', 't');
select test.esit('aynı numarayı iki firma ayrı ayrı takip eder', (select count(*)::text from public.nt_watch), '1');
select test.esit('firma yalnızca kendi belgesini görür', (select company::text from public.nt_watch), :'fb');
select test.giris(:'a1');
select test.esit('yönetici kendi firmasının belgelerini görür', (select count(*)::text from public.nt_watch), '3');
update public.nt_watch set active = false;
select test.esit('elle değiştirme denemesi hiçbir satırı etkilemez', (select count(*)::text from public.nt_watch where active), '2');
select test.hata_bekle('üye takip kaydını elle ekleyemez', format($$insert into public.nt_watch (company, branch, kind, mrn) values (%L, %L, 'T1', '26TR00000000000099')$$, :'fa', :'fa'));
select test.giris(:'a3');
select test.esit('gümrük yetkisi olmayan personel belge görmez', (select count(*)::text from public.nt_watch), '0');
select test.hata_bekle('gümrük yetkisi olmayan personel durumu soramaz', 'select public.takip_durum()', 'yetki_yok');
select test.anonim();
select test.hata_bekle('girişsiz: belge okunamaz', 'select count(*) from public.nt_watch', 'permission denied');
select test.hata_bekle('girişsiz: durum sorulamaz', 'select public.takip_durum()', 'permission denied');
select test.giris(:'p');
select test.hata_bekle('program sahibi firma belgesi sormaz', 'select public.takip_durum()', 'yetki_yok');

-- 5. Değişiklik ve bildirim yalnızca yetkili üyeye gider
select test.giris(:'a2');
insert into public.nt_devices (endpoint) values ('https://fcm.googleapis.com/fcm/send/ali-telefon-0001');
select test.giris(:'b1');
insert into public.nt_devices (endpoint) values ('https://fcm.googleapis.com/fcm/send/baran-telefon-0001');
select test.giris(:'a3');
select test.hata_bekle('yetkisiz personel telefon kaydedemez', $$insert into public.nt_devices (endpoint) values ('https://fcm.googleapis.com/fcm/send/asli-telefon-0001')$$);
select test.sahip();
set role service_role;
update public.nt_watch set due = now() - interval '1 minute';
select count(*) as secilen from public.nt_pick() \gset
select test.esit('sıradaki belgeler sorguya alınır', :'secilen', '3');
select public.nt_save(w.id, w.lease, 'ok', '[{"utc":"2026-12-29T08:00Z","state":"HAREKET İZNİ VERİLDİ","country":"TÜRKİYE"}]'::jsonb) from public.nt_watch w where w.company = :'fa' and right(w.mrn, 2) = '01';
update public.nt_watch set due = now() - interval '1 minute' where company = :'fa' and right(mrn, 2) = '01';
select public.nt_save(w.id, w.lease, 'ok', '[{"utc":"2026-12-29T08:00Z","state":"HAREKET İZNİ VERİLDİ","country":"TÜRKİYE"},{"utc":"2026-12-30T08:00Z","state":"VARIŞ BİLDİRİLDİ","country":"ROMANYA"}]'::jsonb) from public.nt_pick() w;
reset role;
select test.esit('durum değişince tek değişiklik kaydı oluşur', (select count(*)::text from public.nt_changes), '1');
select test.esit('bildirim yalnızca o firmanın yetkili üyesinin telefonuna gider', (select string_agg(right(d.endpoint, 16), ',') from public.nt_delivery q join public.nt_devices d on d.id = q.device), 'ali-telefon-0001');
select id as degisiklik from public.nt_changes \gset
select test.giris(:'b1');
select test.esit('başka firma değişikliği görmez', (select count(*)::text from public.nt_changes), '0');
select test.giris(:'a2');
select test.esit('yetkili personel değişikliği görür', (select movement->>'state' from public.nt_changes), 'VARIŞ BİLDİRİLDİ');

-- 6. Durum, okudum işareti
select test.esit('durum: firma kimliği', public.takip_durum()->>'firma', :'fa');
select test.esit('durum: bildirim anahtarı', public.takip_durum()->>'anahtar', 'ACIK-ANAHTAR');
select test.esit('durum: arka plan son çalışma zamanı gelir', (public.takip_durum()->>'son_basari' is not null)::text, 'true');
select test.esit('durum: okudum işareti sıfırdan başlar', public.takip_durum()->>'okundu', '0');
select test.esit('okudum işareti ilerler', public.takip_durum(:'degisiklik')->>'okundu', :'degisiklik');
select test.esit('okudum işareti geri alınmaz', public.takip_durum(0)->>'okundu', :'degisiklik');
select test.hata_bekle('eksi işaret kabul edilmez', 'select public.takip_durum(-1)', 'gecersiz_kayit');
select test.giris(:'a1');
select test.esit('okudum işareti kişiye özeldir', public.takip_durum()->>'okundu', '0');
select test.esit('yönetici düzenleyebilir', public.takip_durum()->>'duzenler', 'true');
select test.hata_bekle('okudum tablosuna doğrudan erişilemez', 'select count(*) from public.takip_okundu', 'permission denied');

-- 7. Yetki kalkınca bağ kapanır
select public.uye_guncelle(:'a2', 'Ali Aras', 'personel', array['siparisler', 'musteriler'], true, null, true);
select test.giris(:'a2');
select test.esit('gümrük yetkisi alınan personel belge görmez', (select count(*)::text from public.nt_watch), '0');
select test.sahip();
set role service_role;
update public.nt_delivery set due = now() - interval '1 minute', result = null, lease = null;
select count(*) as gonderilecek from public.nt_send_pick() \gset
reset role;
select test.esit('yetkisi alınan üyeye bildirim gönderilmez', :'gonderilecek', '0');

-- 8. Durdurulan firmanın belgesi sorgulanmaz
select test.giris(:'p');
select public.platform_firma_guncelle(:'fa', p_durum => 'durduruldu');
select test.sahip();
set role service_role;
update public.nt_watch set due = now() - interval '1 minute', lease = null;
select string_agg(distinct company::text, ',') as sirketler from public.nt_pick() \gset
reset role;
select test.esit('durdurulan firmanın belgesi sorguya alınmaz', :'sirketler', :'fb');
select test.giris(:'p');
select public.platform_firma_guncelle(:'fa', p_durum => 'etkin');
select test.giris(:'a1');
select public.uye_guncelle(:'a2', 'Ali Aras', 'personel', array['siparisler', 'musteriler'], true, null, true);

-- 9. Silinen firmanın belgeleri sorgulanmaz
select test.sahip();
begin;
delete from public.firmalar where id = :'fb';
select test.esit('silinen firmanın belgesi takipten çıkar', (select bool_or(active)::text from public.nt_watch where company = :'fb'), 'false');
rollback;
