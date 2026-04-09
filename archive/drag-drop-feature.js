// 拖拽操作模式 - 把商品拖进冷静仓笼子

// 拖拽状态
let draggedItem = null;
let isDragging = false;

// 初始化拖拽功能
function initDragAndDrop() {
  // 创建拖拽区域的HTML结构
  createDropZone();

  // 创建可拖拽的商品列表
  createDraggableItems();

  // 绑定拖拽事件
  bindDragEvents();
}

// 创建放置区域（笼子）
function createDropZone() {
  const screen = document.querySelector('.screen');

  const dropZone = document.createElement('div');
  dropZone.id = 'dropZone';
  dropZone.className = 'drop-zone';
  dropZone.innerHTML = `
    <div class="cage-container">
      <div class="cage-top"></div>
      <div class="cage-body">
        <div class="cage-bars">
          <div class="bar"></div>
          <div class="bar"></div>
          <div class="bar"></div>
          <div class="bar"></div>
          <div class="bar"></div>
          <div class="bar"></div>
        </div>
        <div class="cage-door" id="cageDoor">
          <div class="door-bars"></div>
          <div class="door-lock">🔒</div>
        </div>
      </div>
      <div class="cage-label">
        <span class="cage-icon">🧊</span>
        <span>冷静仓</span>
      </div>
      <div class="drop-hint">把商品拖进笼子</div>
    </div>
  `;

  // 插入到视图切换区域
  const cooldownView = document.getElementById('cooldownView');
  cooldownView.insertBefore(dropZone, cooldownView.children[1]);
}

// 创建可拖拽的商品候选区
function createDraggableItems() {
  const screen = document.querySelector('.screen');

  const draggableArea = document.createElement('div');
  draggableArea.id = 'draggableArea';
  draggableArea.className = 'draggable-area';
  draggableArea.innerHTML = `
    <div class="section-title">
      <span>🛍️</span>
      <span> temptations（拖拽进冷静仓）</span>
    </div>
    <div class="temptation-list" id="temptationList">
      <!-- 动态生成诱惑商品 -->
    </div>
    <button class="btn btn-secondary" onclick="generateTemptations()" style="margin-top: 12px;">
      🔄 刷新商品
    </button>
  `;

  const cooldownView = document.getElementById('cooldownView');
  cooldownView.appendChild(draggableArea);

  // 生成初始商品
  generateTemptations();
}

// 生成诱惑商品
function generateTemptations() {
  const temptations = [
    { name: 'AirPods Pro 2', price: 1899, icon: '🎧', tag: '耳机' },
    { name: 'Nike Air Max', price: 899, icon: '👟', tag: '鞋子' },
    { name: 'SK-II 神仙水', price: 1540, icon: '💄', tag: '护肤' },
    { name: 'iPad Air 5', price: 4399, icon: '📱', tag: '平板' },
    { name: 'Switch OLED', price: 2599, icon: '🎮', tag: '游戏' },
    { name: '戴森吹风机', price: 2990, icon: '💨', tag: '家电' },
    { name: 'Lego 霍格沃茨', price: 3299, icon: '🧱', tag: '玩具' },
    { name: 'Coach 托特包', price: 2200, icon: '👜', tag: '包包' },
    { name: 'Kindle Oasis', price: 2399, icon: '📚', tag: '阅读' },
    { name: '雅萌美容仪', price: 3999, icon: '✨', tag: '美容' }
  ];

  // 随机选3-4个
  const shuffled = temptations.sort(() => 0.5 - Math.random());
  const selected = shuffled.slice(0, 4);

  const list = document.getElementById('temptationList');
  list.innerHTML = selected.map((item, index) => `
    <div class="temptation-card" draggable="true" data-index="${index}" data-name="${item.name}" data-price="${item.price}" data-icon="${item.icon}">
      <div class="temptation-icon">${item.icon}</div>
      <div class="temptation-info">
        <div class="temptation-name">${item.name}</div>
        <div class="temptation-price">¥${item.price}</div>
        <div class="temptation-tag">${item.tag}</div>
      </div>
      <div class="drag-handle">⋮⋮</div>
    </div>
  `).join('');

  // 重新绑定拖拽事件
  bindDragEvents();
}

// 绑定拖拽事件
function bindDragEvents() {
  const cards = document.querySelectorAll('.temptation-card');
  const dropZone = document.getElementById('dropZone');
  const cageDoor = document.getElementById('cageDoor');

  cards.forEach(card => {
    // 开始拖拽
    card.addEventListener('dragstart', (e) => {
      draggedItem = {
        name: card.dataset.name,
        price: parseFloat(card.dataset.price),
        icon: card.dataset.icon
      };
      isDragging = true;
      card.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';

      // 笼子门打开动画
      cageDoor.classList.add('open');
      dropZone.classList.add('ready');

      // 播放提示音（可选）
      // playSound('drag');
    });

    // 拖拽结束
    card.addEventListener('dragend', () => {
      isDragging = false;
      card.classList.remove('dragging');

      // 笼子门关闭
      setTimeout(() => {
        cageDoor.classList.remove('open');
        dropZone.classList.remove('ready');
      }, 300);

      draggedItem = null;
    });
  });

  // 放置区域事件
  if (dropZone) {
    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      dropZone.classList.add('drag-over');
    });

    dropZone.addEventListener('dragleave', () => {
      dropZone.classList.remove('drag-over');
    });

    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('drag-over');

      if (draggedItem) {
        handleDrop(draggedItem);
      }
    });
  }
}

// 处理放置
function handleDrop(item) {
  // 关上门
  const cageDoor = document.getElementById('cageDoor');
  cageDoor.classList.remove('open');
  cageDoor.classList.add('locked');

  // 笼子抖动动画
  const dropZone = document.getElementById('dropZone');
  dropZone.classList.add('cage-shake');

  // 显示封印动画
  showSealAnimation(item);

  // 延迟后添加到列表
  setTimeout(() => {
    addItemFromDrag(item);
    dropZone.classList.remove('cage-shake');
    cageDoor.classList.remove('locked');
  }, 1000);
}

// 封印动画
function showSealAnimation(item) {
  const seal = document.createElement('div');
  seal.className = 'seal-overlay';
  seal.innerHTML = `
    <div class="seal-circle">
      <div class="seal-icon">🔒</div>
      <div class="seal-text">封印成功</div>
      <div class="seal-item">${item.icon} ${item.name}</div>
      <div class="seal-price">¥${item.price}</div>
    </div>
  `;
  document.body.appendChild(seal);

  // 粒子效果
  createParticles(window.innerWidth / 2, window.innerHeight / 2);

  setTimeout(() => seal.remove(), 1500);
}

// 从拖拽添加商品
function addItemFromDrag(item) {
  const endDate = new Date();
  endDate.setDate(endDate.getDate() + 3); // 默认3天

  const newItem = {
    id: Date.now().toString(),
    name: item.name,
    price: item.price,
    icon: item.icon,
    status: 'cooling',
    endDate: endDate.toISOString(),
    cooldownDays: 3,
    answers: [1, 1, 1], // 默认回答
    fromDrag: true
  };

  items.push(newItem);
  save();
  render();
  updateStats();

  showNotification(`🔒 ${item.name} 已被封印进冷静仓！`, 'success');

  // 移除已拖拽的商品
  const draggedCard = document.querySelector('.temptation-card.dragging');
  if (draggedCard) {
    draggedCard.style.transform = 'scale(0)';
    setTimeout(() => draggedCard.remove(), 300);
  }
}

// 触摸设备支持（移动端拖拽）
function initTouchDrag() {
  let touchItem = null;
  let touchOffset = { x: 0, y: 0 };
  let clone = null;

  document.addEventListener('touchstart', (e) => {
    const card = e.target.closest('.temptation-card');
    if (!card) return;

    touchItem = card;
    const touch = e.touches[0];
    const rect = card.getBoundingClientRect();
    touchOffset = {
      x: touch.clientX - rect.left,
      y: touch.clientY - rect.top
    };

    // 创建拖拽克隆
    clone = card.cloneNode(true);
    clone.classList.add('drag-clone');
    clone.style.width = rect.width + 'px';
    clone.style.height = rect.height + 'px';
    document.body.appendChild(clone);

    updateClonePosition(touch.clientX, touch.clientY);

    // 打开笼子门
    const cageDoor = document.getElementById('cageDoor');
    if (cageDoor) cageDoor.classList.add('open');
  }, { passive: false });

  document.addEventListener('touchmove', (e) => {
    if (!touchItem || !clone) return;
    e.preventDefault();

    const touch = e.touches[0];
    updateClonePosition(touch.clientX, touch.clientY);

    // 检查是否在笼子区域
    const dropZone = document.getElementById('dropZone');
    if (dropZone) {
      const rect = dropZone.getBoundingClientRect();
      if (touch.clientX >= rect.left && touch.clientX <= rect.right &&
          touch.clientY >= rect.top && touch.clientY <= rect.bottom) {
        dropZone.classList.add('drag-over');
      } else {
        dropZone.classList.remove('drag-over');
      }
    }
  }, { passive: false });

  document.addEventListener('touchend', (e) => {
    if (!touchItem || !clone) return;

    const touch = e.changedTouches[0];
    const dropZone = document.getElementById('dropZone');

    if (dropZone) {
      const rect = dropZone.getBoundingClientRect();
      if (touch.clientX >= rect.left && touch.clientX <= rect.right &&
          touch.clientY >= rect.top && touch.clientY <= rect.bottom) {
        // 在笼子内释放
        const item = {
          name: touchItem.dataset.name,
          price: parseFloat(touchItem.dataset.price),
          icon: touchItem.dataset.icon
        };
        handleDrop(item);
      }

      dropZone.classList.remove('drag-over');
      const cageDoor = document.getElementById('cageDoor');
      if (cageDoor) cageDoor.classList.remove('open');
    }

    clone.remove();
    clone = null;
    touchItem = null;
  });
}

function updateClonePosition(x, y) {
  const clone = document.querySelector('.drag-clone');
  if (clone) {
    clone.style.left = (x - touchOffset.x) + 'px';
    clone.style.top = (y - touchOffset.y) + 'px';
  }
}

// 页面加载后初始化
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    initDragAndDrop();
    initTouchDrag();
  }, 500);
});
