import assert from 'node:assert/strict';
import test from 'node:test';
import { languageOf } from './text-language.ts';

const SENTENCES = {
  en: 'The library is open until 9 PM today.',
  es: 'La biblioteca está abierta hasta las 9 PM. Puedes llamar al (201) 684-7570.',
  pt: 'A biblioteca está aberta até as 9 PM. Você pode ligar para (201) 684-7570.',
  fr: "La bibliothèque est ouverte jusqu'à 21 h. Vous pouvez appeler le (201) 684-7570.",
  it: 'La biblioteca è aperta fino alle 21. Puoi chiamare il (201) 684-7570.',
  de: 'Die Bibliothek ist heute bis 21 Uhr offen. Du kannst (201) 684-7570 anrufen.',
  pl: 'Biblioteka jest dziś otwarta do 21. Możesz zadzwonić pod numer (201) 684-7570 lub napisać.',
  ht: 'Bibliyotèk la louvri jiska 9 PM. Ou ka rele nan (201) 684-7570.',
  tl: 'Bukas ang aklatan hanggang 9 PM. Maaari kang tumawag sa (201) 684-7570.',
  sq: 'Biblioteka është e hapur deri në orën 9 PM. Mund të telefononi në (201) 684-7570.',
  tr: 'Kütüphane bugün saat 21:00 için açık ve bir numara var: (201) 684-7570.',
  vi: 'Thư viện mở cửa đến 9 PM. Bạn có thể gọi cho (201) 684-7570.',
  ar: 'المكتبة مفتوحة اليوم حتى الساعة 9 PM.',
  fa: 'کتابخانه امروز تا ساعت 9 PM باز است.',
  ur: 'لائبریری آج رات 9 PM تک کھلی ہے۔',
  he: 'הספרייה פתוחה היום עד 9 PM.',
  ko: '도서관은 오늘 오후 9시까지 엽니다.',
  ja: '図書館は今日、午後9時まで開いています。',
  zh: '图书馆今天开放到晚上9点。',
  ru: 'Библиотека сегодня открыта до 9 PM.',
  uk: 'Бібліотека сьогодні відкрита до 9 PM.',
  el: 'Η βιβλιοθήκη είναι ανοιχτή μέχρι τις 9 PM.',
  hi: 'पुस्तकालय आज रात 9 PM तक खुला है।',
  gu: 'પુસ્તકાલય આજે રાત્રે 9 PM સુધી ખુલ્લું છે.',
  bn: 'লাইব্রেরি আজ রাত ৯টা পর্যন্ত খোলা।',
};

test('every language is told from the others', () => {
  for (const [language, sentence] of Object.entries(SENTENCES)) {
    assert.equal(languageOf(sentence), language, sentence);
  }
});

test('names and quoted words of another language change nothing', () => {
  assert.equal(languageOf('您可以联系 Financial Aid Office (E-210)。'), 'zh');
  assert.equal(languageOf('راجع مكتب Student Accounts في الغرفة D-127.'), 'ar');
  assert.equal(languageOf('You can say مرحبا (marhaba), which means hello.'), 'en');
  assert.equal(languageOf('El Birch Tree Inn está en el Student Center.'), 'es');
});

test('a text that is too short to tell stays without a language', () => {
  for (const text of ['', '9 PM', 'Tater Tots', '(201) 684-7570', 'No.']) {
    assert.equal(languageOf(text), undefined, text);
  }
});
