(function () {
  const BASKET_KEY = 'fc_food_basket_v1';
  const PROGRESS_KEY = 'fc_contribution_progress_v1';

  function checkAuthStatus() {
    const currentUser = localStorage.getItem('fc_current_user_v1');
    if (!currentUser) {
      // Redirect to login if not authenticated
      window.location.href = './index.html';
      return false;
    }
    return true;
  }

  function readBasket() {
    try { 
      return JSON.parse(localStorage.getItem(BASKET_KEY) || '[]'); 
    } catch (_) { 
      return []; 
    }
  }
  
  function saveBasket(items) {
    try { 
      localStorage.setItem(BASKET_KEY, JSON.stringify(items)); 
    } catch (_) {}
  }

  function updateProgress() {
    const today = new Date().toDateString();
    const progress = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
    
    if (!progress.date || progress.date !== today) {
      progress.date = today;
      progress.count = 0;
    }
    
    progress.count += 1;
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    
    // Update progress bar
    const progressFill = document.getElementById('contribution-progress');
    const progressText = document.getElementById('progress-text');
    if (progressFill && progressText) {
      const percentage = Math.min((progress.count / 25) * 100, 100);
      progressFill.style.width = `${percentage}%`;
      progressText.textContent = `${progress.count} items contributed today - ${Math.round(percentage)}% to daily goal`;
    }
  }

  function addToBasket(item) {
    const items = readBasket();
    items.push({ 
      name: item.name, 
      qty: item.qty, 
      addedAt: Date.now(),
      id: Date.now() + Math.random(),
      category: item.category || 'General'
    });
    saveBasket(items);
    updateBasketCounter();
    updateProgress();
    notify(`${item.name} added to your contributions - Redirecting to contribute page...`);
    saveQuickContributionEntry(item);
    
    // Update item counter on button
    updateItemCounter(item.name);
    
    // Auto-redirect to contribute page after adding item
    setTimeout(() => {
      window.location.href = './distribution.html';
    }, 1000);
  }

  function saveQuickContributionEntry(item) {
    try {
      const key = 'fc_contributions_v1';
      const existing = JSON.parse(localStorage.getItem(key) || '[]');
      const currentUser = localStorage.getItem('fc_current_user_v1') || 'You';
      const qtyNum = parseInt(item.qty) || 1;
      const pickupTime = new Date(Date.now() + 2 * 60 * 60 * 1000);
      const pickupTimeStr = pickupTime.toLocaleString();

      const entry = {
        contributorName: currentUser,
        mobile: '-',
        pickupTime: pickupTimeStr,
        items: [ { name: item.name, qty: qtyNum } ],
        notes: '',
        submittedAt: new Date().toISOString()
      };

      existing.unshift(entry);
      localStorage.setItem(key, JSON.stringify(existing));
    } catch (_) {}
  }

  function updateBasketCounter() {
    const items = readBasket();
    console.log('Updating basket counter, items:', items.length);
    
    let counter = document.getElementById('basket-counter');
    
    if (!counter && items.length > 0) {
      console.log('Creating new basket counter');
      counter = document.createElement('div');
      counter.id = 'basket-counter';
      counter.className = 'basket-counter';
      document.body.appendChild(counter);
    }
    
    if (counter) {
      const totalItems = items.reduce((sum, item) => sum + parseInt(item.qty) || 1, 0);
      counter.innerHTML = `
        <span>🛒</span>
        <span>${items.length} items</span>
        <button onclick="clearBasket()" style="background:none; border:none; color:white; cursor:pointer; margin-left:8px; padding:4px 8px; border-radius:50%;">×</button>
        <span style="margin-left: 8px; font-size: 12px; color: var(--fc-muted);">Click to view</span>
      `;
      
      // Navigate to cart page on click (except when clearing)
      counter.onclick = (e) => {
        console.log('Cart counter clicked');
        if (e.target.tagName === 'BUTTON') return; // ignore clear button
        window.location.href = './cart.html';
      };
    }
    
    if (items.length === 0 && counter) {
      console.log('Removing basket counter');
      counter.remove();
    }
  }

  function updateItemCounter(itemName) {
    const buttons = document.querySelectorAll('.item-add');
    buttons.forEach(btn => {
      if (btn.dataset.name === itemName) {
        const count = readBasket().filter(item => item.name === itemName).length;
        if (count > 0) {
          btn.innerHTML = `✓ Added (${count})`;
          btn.style.background = 'var(--fc-success)';
          btn.style.borderColor = 'var(--fc-success)';
          
          setTimeout(() => {
            btn.innerHTML = `Contribute Again`;
            btn.style.background = '';
            btn.style.borderColor = '';
          }, 2000);
        }
      }
    });
  }

  function showCartModal() {
    const items = readBasket();
    if (items.length === 0) {
      notify('Your basket is empty!', 'info');
      return;
    }

    // Remove existing modal if any
    const existingModal = document.getElementById('cart-modal');
    if (existingModal) {
      existingModal.remove();
    }

    // Group items by name and count quantities
    const itemCounts = items.reduce((acc, item) => {
      acc[item.name] = (acc[item.name] || 0) + (parseInt(item.qty) || 1);
      return acc;
    }, {});

    const itemsHtml = Object.entries(itemCounts)
      .map(([name, count]) => `
        <div class="cart-item">
          <div class="cart-item-name">${name}</div>
          <div class="cart-item-quantity">${count}x</div>
        </div>
      `)
      .join('');

    const modalHtml = `
      <div id="cart-modal" class="cart-modal-overlay">
        <div class="cart-modal">
          <div class="cart-modal-header">
            <h3>Your Contributions</h3>
            <button class="cart-modal-close" onclick="closeCartModal()">×</button>
          </div>
          
          <div class="cart-items">
            ${itemsHtml}
          </div>
          
          <form id="contribution-form" class="contribution-form">
            <h4>Contribution Details</h4>
            
            <div class="form-group">
              <label for="contributor-name">Your Name</label>
              <input type="text" id="contributor-name" name="contributorName" required placeholder="Enter your name">
            </div>
            
            <div class="form-group">
              <label for="contributor-contact">Contact Info</label>
              <input type="text" id="contributor-contact" name="contributorContact" required placeholder="Phone number or email">
            </div>
            
            <div class="form-group">
              <label for="pickup-location">Pickup Location</label>
              <input type="text" id="pickup-location" name="pickupLocation" required placeholder="Where can people pick up?">
            </div>
            
            <div class="form-group">
              <label for="pickup-time">Available Until</label>
              <input type="datetime-local" id="pickup-time" name="pickupTime" required>
            </div>
            
            <div class="form-group">
              <label for="contribution-notes">Notes (Optional)</label>
              <textarea id="contribution-notes" name="notes" placeholder="Any special instructions or dietary info"></textarea>
            </div>
            
            <div class="cart-modal-actions">
              <button type="button" class="btn btn--ghost" onclick="closeCartModal()">Cancel</button>
              <button type="submit" class="btn">Contribute Items</button>
            </div>
          </form>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHtml);

    // Set default pickup time to 2 hours from now
    const pickupTimeInput = document.getElementById('pickup-time');
    const now = new Date();
    now.setHours(now.getHours() + 2);
    pickupTimeInput.value = now.toISOString().slice(0, 16);

    // Handle form submission
    const form = document.getElementById('contribution-form');
    form.addEventListener('submit', handleContributionSubmit);
  }

  function closeCartModal() {
    const modal = document.getElementById('cart-modal');
    if (modal) {
      modal.remove();
    }
  }

  function handleContributionSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const items = readBasket();
    
    if (items.length === 0) {
      notify('No items to contribute!', 'error');
      return;
    }

    // Group items by name
    const itemCounts = items.reduce((acc, item) => {
      acc[item.name] = (acc[item.name] || 0) + (parseInt(item.qty) || 1);
      return acc;
    }, {});

    // Create contributed items for each unique item
    const contributedItems = Object.entries(itemCounts).map(([name, count]) => ({
      id: Date.now() + Math.random(),
      mealType: 'Food Item', // Generic type for contributed items
      quantity: count,
      preparedAt: new Date().toISOString(),
      location: formData.get('pickupLocation'),
      notes: formData.get('notes') || `Contributed ${count}x ${name}`,
      contributorName: formData.get('contributorName'),
      contributorContact: formData.get('contributorContact'),
      status: 'available',
      claimedAt: null,
      availableUntil: formData.get('pickupTime')
    }));

    // Save to contributed items
    const CONTRIBUTED_ITEMS_KEY = 'fc_contributed_items_v1';
    const existingItems = JSON.parse(localStorage.getItem(CONTRIBUTED_ITEMS_KEY) || '[]');
    existingItems.unshift(...contributedItems);
    localStorage.setItem(CONTRIBUTED_ITEMS_KEY, JSON.stringify(existingItems));

    // Clear basket
    localStorage.removeItem(BASKET_KEY);
    updateBasketCounter();

    // Close modal
    closeCartModal();

    // Show success message
    notify('Thank you for your contribution! Items are now available for others.', 'success', 5000);
  }

  function showBasketSummary() {
    console.log('showBasketSummary called');
    const items = readBasket();
    console.log('Basket items:', items);
    
    if (items.length === 0) {
      notify('Your basket is empty!', 'info');
      return;
    }
    
    const itemCounts = items.reduce((acc, item) => {
      acc[item.name] = (acc[item.name] || 0) + 1;
      return acc;
    }, {});
    
    const summary = Object.entries(itemCounts)
      .map(([name, count]) => `${count}x ${name}`)
      .join('\n');
    
    console.log('Showing basket summary:', summary);
    notify(`Your contributions:\n${summary}`, 'info', 4000);
  }

  function clearBasket() {
    if (confirm('Clear all your contributions?')) {
      localStorage.removeItem(BASKET_KEY);
      updateBasketCounter();
      
      // Reset all buttons
      document.querySelectorAll('.item-add').forEach(btn => {
        btn.innerHTML = 'Contribute Now';
        btn.style.background = '';
        btn.style.borderColor = '';
      });
      
      notify('All contributions cleared');
    }
  }

  function notify(message, type = 'success', duration = 3000) {
    // Remove existing toast
    const existingToast = document.getElementById('toast');
    if (existingToast) {
      existingToast.remove();
    }
    
    const toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    toast.style.background = type === 'error' ? 'var(--fc-danger)' : 
                           type === 'info' ? 'var(--fc-primary)' : 
                           'var(--fc-success)';
    toast.style.whiteSpace = 'pre-line';
    toast.textContent = message;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  function initCategoryFilters() {
    const categories = [
      'All Items',
      'Grains & Staples', 
      'Protein Sources',
      'Vegetables',
      'Fruits',
      'Dairy & Eggs',
      'Bread & Bakery',
      'Cooking Essentials',
      'Other Items'
    ];
    
    const filterContainer = document.createElement('div');
    filterContainer.className = 'category-filters';
    filterContainer.style.display = 'flex';
    filterContainer.style.gap = '8px';
    filterContainer.style.marginBottom = '20px';
    filterContainer.style.flexWrap = 'wrap';
    filterContainer.style.justifyContent = 'center';
    
    categories.forEach(category => {
      const button = document.createElement('button');
      button.textContent = category;
      button.className = 'btn btn--ghost';
      button.style.fontSize = '12px';
      button.style.padding = '6px 12px';
      button.addEventListener('click', () => filterItems(category));
      if (category === 'All Items') {
        button.style.background = 'var(--fc-primary)';
        button.style.color = 'white';
      }
      filterContainer.appendChild(button);
    });
    
    const catalogHeader = document.querySelector('.catalog__header');
    if (catalogHeader) {
      catalogHeader.appendChild(filterContainer);
    }
  }

  function filterItems(category) {
    const items = document.querySelectorAll('.item-card');
    const filterButtons = document.querySelectorAll('.category-filters .btn');
    
    // Update button styles
    filterButtons.forEach(btn => {
      if (btn.textContent === category) {
        btn.style.background = 'var(--fc-primary)';
        btn.style.color = 'white';
      } else {
        btn.style.background = '';
        btn.style.color = '';
      }
    });
    
    items.forEach(item => {
      if (category === 'All Items') {
        item.style.display = 'block';
      } else {
        const itemCategory = getItemCategory(item.dataset.item);
        item.style.display = itemCategory === category ? 'block' : 'none';
      }
    });
  }

  function getItemCategory(item) {
    const categories = {
      'Grains & Staples': ['Rice', 'Wheat Flour', 'Pasta', 'Cereal'],
      'Protein Sources': ['Beans', 'Lentils', 'Chicken', 'Canned Food', 'Eggs'],
      'Vegetables': ['Vegetables', 'Potatoes', 'Onions', 'Tomatoes'],
      'Fruits': ['Fruit', 'Bananas', 'Apples', 'Oranges'],
      'Dairy & Eggs': ['Milk', 'Cheese'],
      'Bread & Bakery': ['Bread', 'Tortillas'],
      'Cooking Essentials': ['Cooking Oil', 'Salt', 'Sugar', 'Spices'],
      'Other Items': ['Baby Food', 'Hygiene', 'Water']
    };
    
    for (const [category, items] of Object.entries(categories)) {
      if (items.includes(item)) return category;
    }
    return 'Other Items';
  }

  function init() {
    // Check authentication first
    if (!checkAuthStatus()) return;
    
    document.querySelectorAll('.item-add').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const qty = btn.dataset.qty || btn.dataset.quantity || '1';
        addToBasket({ 
          name: btn.dataset.name, 
          qty 
        });
      });
    });

    // Initialize category filters
    initCategoryFilters();
    
    // Update UI on load
    updateBasketCounter();
    updateProgress();
    
    // Update item counts for already added items
    const basket = readBasket();
    basket.forEach(item => {
      updateItemCounter(item.name);
    });
  }

  // Make functions available globally
  window.clearBasket = clearBasket;
  window.showBasketSummary = showBasketSummary;
  window.closeCartModal = closeCartModal;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { 
    init(); 
  }
})();
// home.js - Enhanced LeftOverFoodDistribution Logic

const goal = 100;
let totalContributed = 0;
let basket = {};

document.addEventListener('DOMContentLoaded', () => {
  updateProgress();
  setupCategoryFilters();
  setupQuantityControls();
  setupAddButtons();
  createBasketCounter();
});

function updateProgress() {
  const fill = document.getElementById('contribution-progress');
  const text = document.getElementById('progress-text');
  const percent = Math.min((totalContributed / goal) * 100, 100);
  fill.style.width = `${percent}%`;
  text.textContent = `${totalContributed} items contributed today - ${Math.round(percent)}% to daily goal`;
}

function showToast(msg) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

function createBasketCounter() {
  const counter = document.createElement('button');
  counter.className = 'basket-counter';
  counter.innerHTML = `<span id="basket-count">0</span> Items`;
  counter.onclick = () => { window.location.href = './cart.html'; };
  document.body.appendChild(counter);
}

function updateBasketCounter() {
  const count = Object.values(basket).reduce((a,b) => a+b, 0);
  const el = document.getElementById('basket-count');
  if (el) el.textContent = count;
}

function setupCategoryFilters() {
  document.querySelectorAll('[data-category]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-category]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const cat = btn.dataset.category;
      document.querySelectorAll('.item-card').forEach(card => {
        const cardCat = card.dataset.category;
        card.style.display = (cat === 'All Items' || cardCat === cat) ? 'flex' : 'none';
      });
    });
  });
}

function setupQuantityControls() {
  document.querySelectorAll('.quantity-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const display = btn.parentElement.querySelector('.quantity-display');
      let val = parseInt(display.textContent);
      if (btn.classList.contains('increase')) val++;
      if (btn.classList.contains('decrease') && val > 1) val--;
      display.textContent = val;
    });
  });
}

function setupAddButtons() {
  document.querySelectorAll('.item-add').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.item-card');
      const qty = parseInt(card.querySelector('.quantity-display').textContent);
      const name = btn.dataset.name;
      basket[name] = (basket[name] || 0) + qty;
      totalContributed += qty;
      showToast(`Added ${qty} × ${name}`);
      updateProgress();
      updateBasketCounter();
    });
  });
}