(function () {
  const BASKET_KEY = 'fc_food_basket_v1';

  function readBasket() {
    try { return JSON.parse(localStorage.getItem(BASKET_KEY) || '[]'); }
    catch { return []; }
  }

  function groupItems(items) {
    const map = new Map();
    for (const it of items) {
      const key = it.name;
      const qty = parseInt(it.qty) || 1;
      map.set(key, (map.get(key) || 0) + qty);
    }
    return Array.from(map.entries()).map(([name, qty]) => ({ name, qty }));
  }

  function render() {
    const all = readBasket();
    const grouped = groupItems(all);

    const list = document.getElementById('cart-list');
    const empty = document.getElementById('cart-empty');
    const footer = document.getElementById('cart-footer');
    const total = document.getElementById('cart-total');

    if (grouped.length === 0) {
      list.innerHTML = '';
      empty.style.display = 'block';
      footer.style.display = 'none';
      return;
    }

    empty.style.display = 'none';
    footer.style.display = 'flex';

    list.innerHTML = grouped.map(({ name, qty }) => `
      <div class="cart-item" style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(212,163,23,0.25);padding:10px 4px;">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="width:28px;height:28px;border-radius:6px;background:var(--fc-primary);display:inline-flex;align-items:center;justify-content:center;color:#2b1105;font-weight:700;">${qty}</span>
          <span class="cart-item-name">${name}</span>
        </div>
      </div>
    `).join('');

    const totalQty = grouped.reduce((s, i) => s + i.qty, 0);
    total.textContent = `${totalQty} item${totalQty === 1 ? '' : 's'} total`;
  }

  function clearCart() {
    if (!confirm('Clear all items from your cart?')) return;
    localStorage.removeItem(BASKET_KEY);
    render();
  }

  function init() {
    document.getElementById('clear-cart').addEventListener('click', clearCart);
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();


