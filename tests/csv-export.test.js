'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createCsv, escapeCsvValue, protectFormula } = require('../script.js');

test('escapes commas, quotes, and line breaks', () => {
  assert.equal(escapeCsvValue('Hello, "team"\nnext line'), '"Hello, ""team""\nnext line"');
});

test('preserves Unicode text and column order', () => {
  const csv = createCsv([{ name: 'Café 東京', id: '42', category: 'Financial' }]);
  assert.equal(
    csv,
    '\uFEFFSupplier Name,IFS Cloud Supplier ID,Supplier Category\r\nCafé 東京,42,Financial'
  );
});

test('protects values that spreadsheet apps could interpret as formulas', () => {
  ['=1+1', '+cmd', '-2+3', '@SUM(A1:A2)', '  =HYPERLINK("x")', '\n=1+1'].forEach((value) => {
    assert.equal(protectFormula(value), `'${value}`);
  });
  assert.equal(protectFormula('ordinary value'), 'ordinary value');
});

test('exports only the rows supplied to the CSV function', () => {
  const csv = createCsv([{ name: 'Visible', id: '1', category: 'Government' }]);
  assert.match(csv, /Visible/);
  assert.doesNotMatch(csv, /Hidden/);
});
