// Indonesian demo warung for the tour: replaces the Philippine demo store in the test page (demo data only).
// Prices are stored in hundredths, like pesos: Rp 3.500 → 350000.
module.exports = `(() => { const s = window.__store;
  for (const k of [...s.keys()]) if (/^(products|moves|customers|expiries|sales|expenses)\\//.test(k) || k === 'store/profile') s.delete(k);
  const now = '2026-11-24T08:00:00.000Z', rp = (n) => n * 100;
  const P = [
    ['Indomie Goreng 85g', 'Mi instan', 'bungkus', 3500, 3000, 10, 40],
    ['Indomie Soto Mie 70g', 'Mi instan', 'bungkus', 3200, 2750, 10, 24],
    ['Mie Sedaap Goreng 90g', 'Mi instan', 'bungkus', 3300, 2850, 10, 6],
    ['Kopi Kapal Api Special Mix 24g', 'Kopi & teh', 'sachet', 1500, 1250, 20, 60],
    ['Good Day Cappuccino 25g', 'Kopi & teh', 'sachet', 2000, 1700, 20, 48],
    ['Kopi ABC Susu 31g', 'Kopi & teh', 'sachet', 1500, 1250, 20, 8],
    ['Teh Botol Sosro 450ml', 'Minuman', 'botol', 5000, 4200, 6, 18],
    ['Teh Pucuk Harum 350ml', 'Minuman', 'botol', 4000, 3300, 6, 24],
    ['Aqua 600ml', 'Minuman', 'botol', 4000, 3200, 12, 36],
    ['Le Minerale 600ml', 'Minuman', 'botol', 3500, 2900, 12, 5],
    ['Pocari Sweat 350ml', 'Minuman', 'botol', 7500, 6500, 4, 12],
    ['Ultra Milk Coklat 250ml', 'Susu', 'kotak', 6500, 5600, 6, 18],
    ['Frisian Flag Kental Manis 370g', 'Susu', 'kaleng', 13000, 11500, 3, 6],
    ['Energen Cokelat 30g', 'Susu', 'sachet', 1500, 1200, 10, 30],
    ['Minyak Goreng Bimoli 1L', 'Sembako', 'botol', 21000, 19000, 3, 8],
    ['Gula Pasir Gulaku 1kg', 'Sembako', 'bungkus', 18500, 16800, 3, 2],
    ['Telur Ayam', 'Sembako', 'butir', 2200, 1900, 15, 60],
    ['Beras Premium 1kg', 'Sembako', 'kg', 15500, 14000, 5, 20],
    ['Kecap Manis Bango 135ml', 'Bumbu', 'botol', 6500, 5600, 4, 10],
    ['Saus Sambal ABC 9g', 'Bumbu', 'sachet', 500, 400, 20, 80],
    ['Royco Ayam 8g', 'Bumbu', 'sachet', 500, 400, 20, 50],
    ['Rinso Anti Noda 770g', 'Kebersihan', 'bungkus', 22000, 19500, 2, 6],
    ['Sunlight Jeruk Nipis 755ml', 'Kebersihan', 'bungkus', 15500, 13800, 2, 1],
    ['Lifebuoy Sabun Batang 75g', 'Perawatan diri', 'batang', 4500, 3800, 6, 18],
    ['Pepsodent 75g', 'Perawatan diri', 'tube', 9500, 8200, 3, 10],
    ['Sunsilk Sampo 10ml', 'Perawatan diri', 'sachet', 1000, 800, 24, 72],
    ['Chitato Sapi Panggang 68g', 'Camilan', 'bungkus', 11000, 9500, 4, 12],
    ['Beng-Beng 20g', 'Camilan', 'bungkus', 2500, 2100, 10, 30],
    ['SilverQueen 58g', 'Camilan', 'batang', 15000, 13000, 3, 4],
    ['Sari Roti Tawar Kupas', 'Roti', 'bungkus', 17000, 15000, 2, 4],
  ];
  P.forEach(([name, category, unit, price, cost, reorder, stock], i) => { const id = 'id' + String(i + 1).padStart(3, '0');
    s.set('products/' + id, { name, unit, price: rp(price), cost: rp(cost), reorder, category, barcodes: [], archived: false, createdAt: now });
    s.set('moves/open-' + id, { productId: id, kind: 'opening', qty: stock, cost: rp(cost), reason: 'Opening stock (demo)', at: now, by: null }); });
  s.set('store/profile', { name: 'Warung Bu Sri (demo)', country: 'ID', province: 'Jawa Barat', city: 'Kota Bandung', district: 'Coblong', barangay: 'Dago', createdAt: now });
  s.set('customers/c-ani', { name: 'Bu Ani (demo)', phone: null, limit: rp(200000), createdAt: now });
  s.set('customers/c-budi', { name: 'Pak Budi (demo)', phone: null, limit: rp(150000), createdAt: now });
  const d = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  [['id012', -4, 6], ['id030', -2, 2], ['id028', 3, 12], ['id013', 6, 3], ['id007', 9, 8]].forEach(([pid, days, qty], i) => s.set('expiries/exp-id-' + i, { productId: pid, date: d(days), qty, status: 'active', at: now, by: null, sample: true, note: 'demo' }));
  s.set('expenses/bill-pln', { kind: 'bill', name: 'Token listrik PLN', amount: rp(100000), due: d(1), paid: false, at: now, category: 'Electricity' });
})();`;
