// app.js
// Данные кейсов и предметов (используются публичные изображения CS2)

const API_BASE = 'https://ghproxy.monkeyray.net/https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en';

// Кейсы, которые мы показываем (можно расширить)
const CASE_IDS = [
    'crate-4904', // Kilowatt Case
    'crate-4824', // Revolution Case
    'crate-4772', // Recoil Case
    'crate-4724', // Dreams & Nightmares Case
    'crate-4664', // Snakebite Case
];

// Шансы по редкости (реальные шансы CS2)
const RARITY_ODDS = {
    'milspec': 0.7992,
    'restricted': 0.1598,
    'classified': 0.032,
    'covert': 0.0064,
    'rare': 0.0026,
};

// Классы редкости для стилей
const RARITY_CLASS = {
    'milspec': 'rarity-milspec',
    'restricted': 'rarity-restricted',
    'classified': 'rarity-classified',
    'covert': 'rarity-covert',
    'rare': 'rarity-rare',
};

// Русские названия редкостей
const RARITY_NAMES = {
    'milspec': 'Армейское качество',
    'restricted': 'Запрещённое',
    'classified': 'Засекреченное',
    'covert': 'Тайное',
    'rare': '★ Редкий предмет',
};

// Состояние
let balance = 1000;
let casesData = [];
let currentCase = null;
let currentItems = [];
let isOpening = false;

// DOM элементы
const casesView = document.getElementById('casesView');
const rouletteView = document.getElementById('rouletteView');
const rouletteTrack = document.getElementById('rouletteTrack');
const currentCaseName = document.getElementById('currentCaseName');
const openCaseBtn = document.getElementById('openCaseBtn');
const backToCases = document.getElementById('backToCases');
const resultModal = document.getElementById('resultModal');
const resultImage = document.getElementById('resultImage');
const resultName = document.getElementById('resultName');
const resultRarity = document.getElementById('resultRarity');
const closeResultBtn = document.getElementById('closeResultBtn');
const balanceAmount = document.getElementById('balanceAmount');

// ==================== ЗАГРУЗКА ДАННЫХ ====================

async function loadCases() {
    try {
        // Загружаем все кейсы
        const response = await fetch(`${API_BASE}/crates.json`);
        const allCrates = await response.json();

        // Фильтруем нужные кейсы
        casesData = allCrates.filter(crate => CASE_IDS.includes(crate.id));

        if (casesData.length === 0) {
            // Если не нашли по ID, берём первые 5 кейсов типа Case
            casesData = allCrates.filter(c => c.type === 'Case').slice(0, 5);
        }

        renderCases();
    } catch (error) {
        console.error('Ошибка загрузки кейсов:', error);
        casesView.innerHTML = '<div class="loading">Ошибка загрузки. Проверьте интернет.</div>';
    }
}

// ==================== ОТОБРАЖЕНИЕ КЕЙСОВ ====================

function renderCases() {
    casesView.innerHTML = '';
    casesData.forEach(crate => {
        const card = document.createElement('div');
        card.className = 'case-card';
        card.innerHTML = `
            <img src="${crate.image}" alt="${crate.name}" onerror="this.src='https://via.placeholder.com/120?text=CS2'">
            <h3>${crate.name}</h3>
            <div class="case-price">${Math.floor(Math.random() * 500 + 100)} ₽</div>
        `;
        card.addEventListener('click', () => selectCase(crate));
        casesView.appendChild(card);
    });
}

// ==================== ВЫБОР КЕЙСА ====================

async function selectCase(crate) {
    currentCase = crate;
    currentCaseName.textContent = crate.name;

    // Загружаем предметы кейса
    try {
        // В CSGO-API предметы кейса лежат в поле contains
        const contains = crate.contains || [];

        // Если contains пуст, пробуем загрузить все скины и отфильтровать
        if (contains.length === 0) {
            const skinsRes = await fetch(`${API_BASE}/skins.json`);
            const allSkins = await skinsRes.json();
            // Берём случайные 20 скинов для демонстрации
            currentItems = allSkins.slice(0, 20).map(skin => ({
                name: skin.name,
                image: skin.image,
                rarity: skin.rarity?.id?.replace('rarity_', '') || 'milspec',
            }));
        } else {
            currentItems = contains.map(item => ({
                name: item.name,
                image: item.image,
                rarity: item.rarity?.id?.replace('rarity_', '') || 'milspec',
            }));
        }

        // Если всё ещё пусто, используем заглушки
        if (currentItems.length === 0) {
            currentItems = generateFallbackItems();
        }

        // Показываем рулетку
        casesView.style.display = 'none';
        rouletteView.classList.add('active');
        buildRoulette();
    } catch (error) {
        console.error('Ошибка загрузки предметов:', error);
        // Используем заглушки
        currentItems = generateFallbackItems();
        casesView.style.display = 'none';
        rouletteView.classList.add('active');
        buildRoulette();
    }
}

function generateFallbackItems() {
    const names = [
        'AK-47 | Redline', 'AWP | Asiimov', 'M4A4 | Howl', 'Karambit | Doppler',
        'Butterfly Knife | Fade', 'Desert Eagle | Blaze', 'Glock-18 | Fade',
        'USP-S | Kill Confirmed', 'P250 | Whiteout', 'MP9 | Hot Rod'
    ];
    const rarities = ['milspec', 'restricted', 'classified', 'covert', 'rare'];
    return names.map((name, i) => ({
        name,
        image: `https://via.placeholder.com/90?text=${encodeURIComponent(name.slice(0, 8))}`,
        rarity: rarities[i % rarities.length],
    }));
}

// ==================== ПОСТРОЕНИЕ РУЛЕТКИ ====================

function buildRoulette() {
    // Создаём 80 карточек для рулетки
    const totalCards = 80;
    const cards = [];

    for (let i = 0; i < totalCards; i++) {
        const item = getRandomItemByOdds();
        cards.push(item);
    }

    // Сохраняем выигрышный предмет (позиция 60)
    const winIndex = 60;
    const winningItem = getRandomItemByOdds();
    cards[winIndex] = winningItem;

    // Сохраняем для определения выигрыша
    currentItems = cards;
    currentWinIndex = winIndex;
    currentWinningItem = winningItem;

    // Рендерим карточки
    rouletteTrack.innerHTML = '';
    cards.forEach((item, idx) => {
        const div = document.createElement('div');
        div.className = `roulette-item ${RARITY_CLASS[item.rarity] || 'rarity-milspec'}`;
        div.innerHTML = `
            <img src="${item.image}" alt="${item.name}" onerror="this.src='https://via.placeholder.com/90?text=CS2'">
            <div class="name">${item.name}</div>
        `;
        rouletteTrack.appendChild(div);
    });

    // Сброс позиции
    rouletteTrack.style.transform = 'translateX(0)';
}

// ==================== ВЫБОР ПРЕДМЕТА ПО ШАНСАМ ====================

function getRandomItemByOdds() {
    // Сначала выбираем редкость по шансам
    const rand = Math.random();
    let cumulative = 0;
    let selectedRarity = 'milspec';

    for (const [rarity, odds] of Object.entries(RARITY_ODDS)) {
        cumulative += odds;
        if (rand < cumulative) {
            selectedRarity = rarity;
            break;
        }
    }

    // Фильтруем предметы по редкости
    let filtered = currentItems.filter(item => item.rarity === selectedRarity);

    // Если нет предметов этой редкости, берём любой
    if (filtered.length === 0) {
        filtered = currentItems;
    }

    return filtered[Math.floor(Math.random() * filtered.length)];
}

// ==================== АНИМАЦИЯ ОТКРЫТИЯ ====================

function openCase() {
    if (isOpening) return;
    if (balance < 100) {
        alert('Недостаточно средств! (демо)');
        return;
    }

    isOpening = true;
    balance -= 100;
    balanceAmount.textContent = balance;

    // Перестраиваем рулетку с новым выигрышем
    buildRoulette();

    // Вычисляем позицию для остановки
    const cardWidth = 140 + 10; // ширина + gap
    const winIndex = currentWinIndex;
    // Центрируем выигрышную карточку
    const targetX = -(winIndex * cardWidth) + (rouletteTrack.parentElement.clientWidth / 2) - (cardWidth / 2);

    // Анимация
    rouletteTrack.style.transition = 'transform 4s cubic-bezier(0.15, 0.85, 0.3, 1)';
    rouletteTrack.style.transform = `translateX(${targetX}px)`;

    // По завершении показываем результат
    setTimeout(() => {
        isOpening = false;
        showResult(currentWinningItem);
    }, 4200);
}

// ==================== ПОКАЗ РЕЗУЛЬТАТА ====================

function showResult(item) {
    resultImage.src = item.image;
    resultImage.onerror = function() {
        this.src = 'https://via.placeholder.com/180?text=CS2';
    };
    resultName.textContent = item.name;
    resultRarity.textContent = RARITY_NAMES[item.rarity] || 'Неизвестно';
    resultRarity.style.color = getRarityColor(item.rarity);
    resultModal.classList.add('active');
}

function getRarityColor(rarity) {
    const colors = {
        'milspec': '#4b69ff',
        'restricted': '#8847ff',
        'classified': '#d32ce6',
        'covert': '#eb4b4b',
        'rare': '#ffd700',
    };
    return colors[rarity] || '#fff';
}

// ==================== ОБРАБОТЧИКИ ====================

backToCases.addEventListener('click', () => {
    rouletteView.classList.remove('active');
    casesView.style.display = 'grid';
});

openCaseBtn.addEventListener('click', openCase);

closeResultBtn.addEventListener('click', () => {
    resultModal.classList.remove('active');
});

// Закрытие модального окна по клику вне карточки
resultModal.addEventListener('click', (e) => {
    if (e.target === resultModal) {
        resultModal.classList.remove('active');
    }
});

// ==================== ЗАПУСК ====================

loadCases();
