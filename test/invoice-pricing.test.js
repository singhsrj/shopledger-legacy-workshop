'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');

test('invoice uses the HSN slab and GST split used for order pricing', () => {
  const order = {
    id: 42,
    items: [{ id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 100, qty: 1 }]
  };

  const billed = pricing.computeTotals(order.items, '');
  const printed = invoice.computeInvoiceFigures(order);

  assert.equal(billed.tax, 5);
  assert.equal(billed.cgst, 2.5);
  assert.equal(billed.sgst, 2.5);
  assert.equal(billed.total, 105);
  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.tax, billed.tax);
  assert.equal(printed.cgst, billed.cgst);
  assert.equal(printed.sgst, billed.sgst);
  assert.equal(printed.total, billed.total);
});

test('invoice uses the capped coupon and post-discount taxable base used for order pricing', () => {
  const order = {
    id: 43,
    coupon: 'SAVE10',
    items: [{ id: 2, name: 'Rice', sku: 'RICE-2', hsn: '1006', price: 2000, qty: 1 }]
  };

  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    { subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, total: billed.total },
    { subtotal: 2000, discount: 150, tax: 92.5, total: 1942.5 }
  );
  assert.deepEqual(
    { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax, total: printed.total },
    { subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, total: billed.total }
  );
  assert.equal(printed.rows[0].lineTax, billed.lines[0].tax);
});

test('invoice honors an explicit gstRate as a percentage, matching order pricing', () => {
  const items = [{ id: 3, name: 'Custom rate item', hsn: '1006', gstRate: 12, price: 50, qty: 2 }];
  const billed = pricing.computeTotals(items, '');
  const printed = invoice.computeInvoiceFigures({ items });

  assert.equal(billed.tax, 12);
  assert.equal(printed.tax, 12);
  assert.equal(billed.total, 112);
  assert.equal(printed.total, 112);
});

test('invoice rejects coupons below their minimum and ignores inactive coupons, matching order pricing', () => {
  const belowMinimum = invoice.computeInvoiceFigures({
    coupon: 'SAVE10',
    items: [{ price: 100, qty: 1 }]
  });
  const inactiveCoupon = invoice.computeInvoiceFigures({
    coupon: 'DIWALI20',
    items: [{ price: 1000, qty: 1 }]
  });

  assert.equal(belowMinimum.discount, 0);
  assert.equal(belowMinimum.total, 118);
  assert.equal(inactiveCoupon.discount, 0);
  assert.equal(inactiveCoupon.total, 1180);
});
