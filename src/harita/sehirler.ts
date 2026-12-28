/** Şehir merkezleri: [enlem, boylam]. 81 il, sık kullanılan ilçe ve sınır kapıları, yurtdışı şehirler. */
export const ILLER: Record<string, [number, number]> = {
  Adana: [37.0, 35.32], Adıyaman: [37.76, 38.28], Afyonkarahisar: [38.76, 30.54], Ağrı: [39.72, 43.05], Aksaray: [38.37, 34.03],
  Amasya: [40.65, 35.83], Ankara: [39.93, 32.85], Antalya: [36.9, 30.7], Ardahan: [41.11, 42.7], Artvin: [41.18, 41.82],
  Aydın: [37.85, 27.84], Balıkesir: [39.65, 27.88], Bartın: [41.63, 32.34], Batman: [37.88, 41.13], Bayburt: [40.26, 40.22],
  Bilecik: [40.14, 29.98], Bingöl: [38.88, 40.5], Bitlis: [38.4, 42.11], Bolu: [40.73, 31.61], Burdur: [37.72, 30.29],
  Bursa: [40.19, 29.06], Çanakkale: [40.15, 26.41], Çankırı: [40.6, 33.62], Çorum: [40.55, 34.95], Denizli: [37.77, 29.09],
  Diyarbakır: [37.91, 40.24], Düzce: [40.84, 31.16], Edirne: [41.68, 26.56], Elazığ: [38.67, 39.22], Erzincan: [39.75, 39.49],
  Erzurum: [39.9, 41.27], Eskişehir: [39.78, 30.52], Gaziantep: [37.07, 37.38], Giresun: [40.91, 38.39], Gümüşhane: [40.46, 39.48],
  Hakkari: [37.57, 43.74], Hatay: [36.2, 36.16], Iğdır: [39.92, 44.04], Isparta: [37.76, 30.55], İstanbul: [41.01, 28.98],
  İzmir: [38.42, 27.14], Kahramanmaraş: [37.58, 36.93], Karabük: [41.2, 32.62], Karaman: [37.18, 33.22], Kars: [40.6, 43.1],
  Kastamonu: [41.38, 33.78], Kayseri: [38.72, 35.49], Kırıkkale: [39.85, 33.51], Kırklareli: [41.73, 27.22], Kırşehir: [39.15, 34.16],
  Kilis: [36.72, 37.12], Kocaeli: [40.77, 29.92], Konya: [37.87, 32.48], Kütahya: [39.42, 29.98], Malatya: [38.35, 38.31],
  Manisa: [38.61, 27.43], Mardin: [37.31, 40.74], Mersin: [36.8, 34.64], Muğla: [37.22, 28.36], Muş: [38.73, 41.49],
  Nevşehir: [38.62, 34.71], Niğde: [37.97, 34.68], Ordu: [40.98, 37.88], Osmaniye: [37.07, 36.25], Rize: [41.02, 40.52],
  Sakarya: [40.76, 30.4], Samsun: [41.29, 36.33], Siirt: [37.93, 41.94], Sinop: [42.03, 35.15], Sivas: [39.75, 37.02],
  Şanlıurfa: [37.16, 38.79], Şırnak: [37.52, 42.46], Tekirdağ: [40.98, 27.51], Tokat: [40.31, 36.55], Trabzon: [41.0, 39.72],
  Tunceli: [39.11, 39.55], Uşak: [38.68, 29.41], Van: [38.49, 43.38], Yalova: [40.65, 29.27], Yozgat: [39.82, 34.81],
  Zonguldak: [41.45, 31.79],
}

export const DIGER_YERLER: Record<string, [number, number]> = {
  // İlçeler, eski adlar, sınır kapıları
  İzmit: [40.77, 29.92], Gebze: [40.8, 29.43], Adapazarı: [40.76, 30.4], Antakya: [36.2, 36.16], İskenderun: [36.59, 36.17],
  Urfa: [37.16, 38.79], Maraş: [37.58, 36.93], Antep: [37.07, 37.38], Afyon: [38.76, 30.54], Tarsus: [36.92, 34.89],
  Çorlu: [41.16, 27.8], Bandırma: [40.35, 27.97], Alanya: [36.54, 32.0], İnegöl: [40.08, 29.51], Kapıkule: [41.72, 26.36],
  Habur: [37.14, 42.37], Sarp: [41.52, 41.55], Gürbulak: [39.42, 44.38], Hamzabeyli: [41.98, 26.6], İpsala: [40.92, 26.38],
  // Yurtdışı
  Münih: [48.14, 11.58], Berlin: [52.52, 13.4], Hamburg: [53.55, 9.99], Köln: [50.94, 6.96], Frankfurt: [50.11, 8.68],
  Stuttgart: [48.78, 9.18], Viyana: [48.21, 16.37], Budapeşte: [47.5, 19.04], Belgrad: [44.79, 20.45], Sofya: [42.7, 23.32],
  Bükreş: [44.43, 26.1], Zagreb: [45.81, 15.98], Lübliyana: [46.06, 14.51], Milano: [45.46, 9.19], Roma: [41.9, 12.5],
  Trieste: [45.65, 13.78], Paris: [48.86, 2.35], Lyon: [45.76, 4.84], Rotterdam: [51.92, 4.48], Amsterdam: [52.37, 4.9],
  Brüksel: [50.85, 4.35], Prag: [50.08, 14.44], Varşova: [52.23, 21.01], Bratislava: [48.15, 17.11], Atina: [37.98, 23.73],
  Selanik: [40.64, 22.94], Üsküp: [42.0, 21.43], Tiran: [41.33, 19.82], Kiev: [50.45, 30.52], Odessa: [46.48, 30.73],
  Kişinev: [47.01, 28.86], Tiflis: [41.72, 44.79], Batum: [41.65, 41.64], Bakü: [40.41, 49.87], Erivan: [40.18, 44.51],
  Tebriz: [38.08, 46.29], Tahran: [35.69, 51.39], Erbil: [36.19, 44.01], Bağdat: [33.31, 44.36], Halep: [36.2, 37.16],
  Şam: [33.51, 36.29], Beyrut: [33.89, 35.5], Lefkoşa: [35.18, 33.36],
}
