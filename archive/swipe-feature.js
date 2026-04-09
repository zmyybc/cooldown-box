// 滑动操作模式 - 像Tinder一样滑动商品卡片
// 左滑：放弃  右滑：存入冷静仓

let currentCard = null;
let startX = 0;
let currentX = 0;
let isDragging = false;

// 初始化滑动功能
function initSwipeMode() {
  createSwipeContainer();
  loadSwipeItems();
  bindSwipeEvents();
}

// 创建滑动容器
function createSwipeContainer() {
  const screen = document.querySelector('.screen');

  const swipeSection = document.createElement('div');
  swipeSection.id = 'swipeSection';
  swipeSection.className = 'swipe-section';
  swipeSection.innerHTML = `
    <div class="section-title">
      <span>👆</span>
      <span>滑动卡片，决定命运</span>
    </div>

    <div class="swipe-container">
      <div class="card-stack" id="cardStack">
        <!-- 卡片会在这里动态生成 -->
      </div>

      <!-- 滑动指示器 -->
      <div class="swipe-hints">
        <div class="swipe-hint left" id="hintLeft">
          <span class="hint-icon">❌</span>
          <span class="hint-text">放弃</span>
        </div>
        <div class="swipe-hint right" id="hintRight">
          <span class="hint-icon">🧊</span>
          <span class="hint-text">存入冷静仓</span>
        </div>
      </div>

      <!-- 底部快捷按钮（替代方案） -->
      <div class="quick-actions">
        <button class="action-btn skip" onclick="swipeCurrentCard('left')">
          <span>❌</span>
          <small>放弃</small>
        </button>
        <button class="action-btn save" onclick="swipeCurrentCard('right')">
          <span>🧊</span>
          <small>存入</small>
        </button>
      </div>
    </div>

    <!-- 今日已处理计数 -->
    <div class="today-stats" id="todayStats">
      <span>今日已冷静 </span>
      <span class="today-count" id="todayCount">0</span>
      <span> 件商品</span>
    </div>
  `;

  // 插入到统计卡片后面
  const statsSection = document.querySelector('.stats');
  if (statsSection) {
    statsSection.after(swipeSection);
  }
}

// 加载滑动商品
function loadSwipeItems() {
  const items = getTemptationItems();
  const stack = document.getElementById('cardStack');

  // 清空现有卡片
  stack.innerHTML = '';

  // 创建卡片（最多显示3张，堆叠效果）
  items.slice(0, 3).forEach((item, index) => {
    const card = createCard(item, index);
    stack.appendChild(card);
  });

  // 更新当前卡片引用
  updateCurrentCard();
}

// 获取诱惑商品列表
function getTemptationItems() {
  // 从localStorage获取未处理的商品，或生成新的
  let stored = JSON.parse(localStorage.getItem('swipeItems') || '[]');

  if (stored.length === 0) {
    stored = generateNewItems();
    localStorage.setItem('swipeItems', JSON.stringify(stored));
  }

  return stored;
}

// 生成新商品
function generateNewItems() {
  const templates = [
    { name: 'AirPods Pro 2', price: 1899, icon: '🎧', tag: '数码', desire: 4 },
    { name: 'Nike Air Max', price: 899, icon: '👟', tag: '穿搭', desire: 3 },
    { name: 'SK-II 神仙水', price: 1540, icon: '💄', tag: '护肤', desire: 4 },
    { name: 'iPad Air 5', price: 4399, icon: '📱', tag: '数码', desire: 5 },
    { name: 'Switch OLED', price: 2599, icon: '🎮', tag: '游戏', desire: 4 },
    { name: '戴森吹风机', price: 2990, icon: '💨', tag: '家电', desire: 3 },
    { name: 'Lego 霍格沃茨', price: 3299, icon: '🧱', tag: '玩具', desire: 3 },
    { name: 'Coach 托特包', price: 2200, icon: '👜', tag: '包包', desire: 4 },
    { name: 'Kindle Oasis', price: 2399, icon: '📚', tag: '阅读', desire: 2 },
    { name: '雅萌美容仪', price: 3999, icon: '✨', tag: '美容', desire: 4 },
    { name: 'MacBook Air', price: 8999, icon: '💻', tag: '数码', desire: 5 },
    { name: '索尼降噪耳机', price: 2299, icon: '🎧', tag: '数码', desire: 4 }
  ];

  // 随机排序并添加id
  return templates
    .sort(() => 0.5 - Math.random())
    .slice(0, 8)
    .map((item, i) => ({ ...item, id: Date.now() + i }));
}

// 创建卡片
function createCard(item, index) {
  const card = document.createElement('div');
  card.className = 'swipe-card';
  card.dataset.id = item.id;
  card.dataset.name = item.name;
  card.dataset.price = item.price;
  card.dataset.icon = item.icon;
  card.style.zIndex = 10 - index;
  card.style.transform = `scale(${1 - index * 0.05}) translateY(${index * 10}px)`;
  card.style.opacity = 1 - index * 0.2;

  // 购买欲指示条
  const desireBars = Array(5).fill(0).map((_, i) =>
    `<div class="desire-bar ${i < item.desire ? 'active' : ''}"></div>`
  ).join('');

  card.innerHTML = `
    <div class="card-image">${item.icon}</div>
    <div class="card-content">
      <div class="card-tag">${item.tag}</div>
      <h3 class="card-title">${item.name}</h3>
      <div class="card-price">¥${item.price.toLocaleString()}</div>
      <div class="card-desire">
        <span class="desire-label">购买欲</span>
        <div class="desire-bars">${desireBars}</div>
      </div>
    </div>
    <div class="card-status left">❌ 放弃</div>
    <div class="card-status right">🧊 存入冷静仓</div>
  `;

  return card;
}

// 更新当前卡片
function updateCurrentCard() {
  const cards = document.querySelectorAll('.swipe-card');
  currentCard = cards[0];

  if (!currentCard && document.querySelectorAll('.swipe-card').length === 0) {
    // 没有卡片了，生成新的
    localStorage.removeItem('swipeItems');
    setTimeout(loadSwipeItems, 500);
  }
}

// 绑定滑动事件
function bindSwipeEvents() {
  const container = document.getElementById('swipeSection');
  if (!container) return;

  // 触摸/鼠标事件
  container.addEventListener('touchstart', handleStart, { passive: true });
  container.addEventListener('touchmove', handleMove, { passive: true });
  container.addEventListener('touchend', handleEnd);

  container.addEventListener('mousedown', handleStart);
  container.addEventListener('mousemove', handleMove);
  container.addEventListener('mouseup', handleEnd);
  container.addEventListener('mouseleave', handleEnd);
}

function handleStart(e) {
  if (!currentCard) return;

  isDragging = true;
  startX = e.type.includes('mouse') ? e.clientX : e.touches[0].clientX;
  currentCard.style.transition = 'none';
}

function handleMove(e) {
  if (!isDragging || !currentCard) return;

  const x = e.type.includes('mouse') ? e.clientX : e.touches[0].clientX;
  const deltaX = x - startX;
  currentX = deltaX;

  // 旋转和移动
  const rotate = deltaX * 0.05;
  currentCard.style.transform = `translateX(${deltaX}px) rotate(${rotate}deg)`;

  // 显示提示
  const threshold = 80;
  const hintLeft = document.getElementById('hintLeft');
  const hintRight = document.getElementById('hintRight');

  if (deltaX < -threshold) {
    hintLeft.classList.add('active');
    hintRight.classList.remove('active');
    currentCard.classList.add('swiping-left');
    currentCard.classList.remove('swiping-right');
  } else if (deltaX > threshold) {
    hintRight.classList.add('active');
    hintLeft.classList.remove('active');
    currentCard.classList.add('swiping-right');
    currentCard.classList.remove('swiping-left');
  } else {
    hintLeft.classList.remove('active');
    hintRight.classList.remove('active');
    currentCard.classList.remove('swiping-left', 'swiping-right');
  }
}

function handleEnd(e) {
  if (!isDragging || !currentCard) return;

  isDragging = false;
  const threshold = 100;

  if (currentX < -threshold) {
    // 左滑 - 放弃
    completeSwipe('left');
  } else if (currentX > threshold) {
    // 右滑 - 存入
    completeSwipe('right');
  } else {
    // 回弹
    currentCard.style.transition = 'transform 0.3s ease';
    currentCard.style.transform = '';
    currentCard.classList.remove('swiping-left', 'swiping-right');
  }

  currentX = 0;
  document.getElementById('hintLeft').classList.remove('active');
  document.getElementById('hintRight').classList.remove('active');
}

// 完成滑动
function completeSwipe(direction) {
  if (!currentCard) return;

  const card = currentCard;
  const item = {
    name: card.dataset.name,
    price: parseFloat(card.dataset.price),
    icon: card.dataset.icon
  };

  // 滑出动画
  card.style.transition = 'transform 0.4s ease';
  const outX = direction === 'left' ? -window.innerWidth : window.innerWidth;
  card.style.transform = `translateX(${outX}px) rotate(${outX * 0.05}deg)`;
  card.style.opacity = '0';

  // 处理结果
  setTimeout(() => {
    card.remove();

    if (direction === 'right') {
      // 存入冷静仓
      addToCooldown(item);
      showNotification(`🔒 ${item.name} 已存入冷静仓！`, 'success');
      updateTodayCount();
    } else {
      // 放弃
      showNotification(`💨 放弃了 ${item.name}`);
    }

    // 从列表移除
    removeItemFromList(card.dataset.id);

    // 加载下一张
    updateCurrentCard();
    repositionCards();
  }, 400);
}

// 按钮控制滑动
function swipeCurrentCard(direction) {
  if (!currentCard) return;
  completeSwipe(direction);
}

// 重新定位剩余卡片
function repositionCards() {
  const cards = document.querySelectorAll('.swipe-card');
  cards.forEach((card, index) => {
    card.style.transition = 'all 0.3s ease';
    card.style.zIndex = 10 - index;
    card.style.transform = `scale(${1 - index * 0.05}) translateY(${index * 10}px)`;
    card.style.opacity = 1 - index * 0.2;
  });
}

// 添加到冷静仓
function addToCooldown(item) {
  const endDate = new Date();
  endDate.setDate(endDate.getDate() + 3);

  const newItem = {
    id: Date.now().toString(),
    name: item.name,
    price: item.price,
    icon: item.icon,
    status: 'cooling',
    endDate: endDate.toISOString(),
    cooldownDays: 3,
    answers: [1, 1, 1],
    fromSwipe: true
  };

  // 获取现有items
  let items = JSON.parse(localStorage.getItem('cooldownItems') || '[]');
  items.push(newItem);
  localStorage.setItem('cooldownItems', JSON.stringify(items));

  // 刷新显示
  if (typeof render === 'function') render();
  if (typeof updateStats === 'function') updateStats();

  // 庆祝动画
  createParticles(window.innerWidth / 2, window.innerHeight / 2);
}

// 从列表移除
function removeItemFromList(id) {
  let stored = JSON.parse(localStorage.getItem('swipeItems') || '[]');
  stored = stored.filter(item => item.id != id);

  if (stored.length === 0) {
    stored = generateNewItems();
  }

  localStorage.setItem('swipeItems', JSON.stringify(stored));
}

// 更新今日计数
function updateTodayCount() {
  const today = new Date().toDateString();
  const key = `swipeCount_${today}`;
  let count = parseInt(localStorage.getItem(key) || '0');
  count++;
  localStorage.setItem(key, count);

  const countEl = document.getElementById('todayCount');
  if (countEl) {
    countEl.textContent = count;
    countEl.classList.add('bounce');
    setTimeout(() => countEl.classList.remove('bounce'), 500);
  }
}

// 初始化今日计数
function initTodayCount() {
  const today = new Date().toDateString();
  const key = `swipeCount_${today}`;
  const count = localStorage.getItem(key) || '0';

  const countEl = document.getElementById('todayCount');
  if (countEl) countEl.textContent = count;
}

// 在init中调用
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    initSwipeMode();
    initTodayCount();
  }, 600);
});
