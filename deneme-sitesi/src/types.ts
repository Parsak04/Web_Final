export interface SiralamaItem {
  sira: number;
  ogrenci: string;
  sinif: string;
  denemeAdi: string;
  tarih: string;
  toplamNet: number;
}

export interface OgrenciDenemeItem {
  denemeID: number;
  denemeAdi: string;
  yayinEvi: string;
  tarih: string;
  ders: string;
  dogru: number;
  yanlis: number;
  bos: number;
  net: number;
}