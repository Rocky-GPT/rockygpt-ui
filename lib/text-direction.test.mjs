import assert from 'node:assert/strict';
import test from 'node:test';
import { textDirection } from './text-direction.ts';

test('Arabic, Hebrew, Farsi and Urdu are read from right to left', () => {
  assert.equal(textDirection('المكتبة مفتوحة اليوم حتى الساعة 9 PM.'), 'rtl');
  assert.equal(textDirection('הספרייה פתוחה היום עד 9 PM.'), 'rtl');
  assert.equal(textDirection('کتابخانه امروز تا ساعت 9 PM باز است.'), 'rtl');
  assert.equal(textDirection('لائبریری آج رات 9 PM تک کھلی ہے۔'), 'rtl');
});

test('every other language keeps its direction', () => {
  assert.equal(textDirection('The library is open until 9 PM today.'), undefined);
  assert.equal(textDirection('La biblioteca está abierta hasta las 9 PM.'), undefined);
  assert.equal(textDirection('도서관은 오늘 오후 9시까지 엽니다.'), undefined);
  assert.equal(textDirection(''), undefined);
});

test('an Arabic answer keeps its direction around English names, menus and links', () => {
  assert.equal(textDirection('Birch Tree Inn مفتوح اليوم حتى 9 PM.'), 'rtl');
  assert.equal(
    textDirection('قائمة العشاء اليوم:\n\n- Scrambled Eggs with Cheese\n- French Toast Sticks\n- Tater Tots'),
    'rtl'
  );
  assert.equal(
    textDirection('راجع [الصفحة](https://www.ramapo.edu/registrar/forms/a-very-long-address-of-a-page/).'),
    'rtl'
  );
});

test('an English answer may quote an Arabic word', () => {
  assert.equal(textDirection('You can say مرحبا (marhaba), which means hello.'), undefined);
  assert.equal(textDirection('Say it like this:\n\n- Hello in Arabic: مرحبا (marhaba)'), undefined);
});
