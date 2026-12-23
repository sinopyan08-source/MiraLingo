async function register() {
    const username = document.getElementById('regUsername').value;
    const email = document.getElementById('regEmail').value;
    const password = document.getElementById('regPassword').value;

    const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
    });

    const data = await response.json();
    document.getElementById('message').textContent =
        data.message || data.error;
}

async function login() {
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (response.ok) {
        localStorage.setItem('authToken', data.token);
    }

    document.getElementById('message').textContent =
        data.message || data.error;
}
async function loadWords() {
    const response = await fetch('/api/words');
    const words = await response.json();

    const wordList = document.getElementById('wordList');
    wordList.innerHTML = '';

    words.forEach(item => {
        const li = document.createElement('li');
        li.textContent = `${item.word} — ${item.language}`;
        wordList.appendChild(li);
    });
}

loadWords();
async function addWord() {
    const word = document.getElementById('newWord').value;
    const language_id = Number(document.getElementById('wordLanguage').value);
    const category_id = Number(document.getElementById('wordCategory').value);

    if (!word.trim()) {
        document.getElementById('message').textContent = 'Введи слово!';
        return;
    }

    const response = await fetch('/api/words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word, language_id, category_id })
    });

    const data = await response.json();

    if (response.ok) {
        document.getElementById('newWord').value = '';
        document.getElementById('message').textContent = 'Слово добавлено!';
        loadWords();
    } else {
        document.getElementById('message').textContent = data.error || 'Ошибка добавления';
    }
}
async function searchWords() {
    const search = document.getElementById('searchWord').value.toLowerCase();
    const response = await fetch('/api/words');
    const words = await response.json();

    const wordList = document.getElementById('wordList');
    wordList.innerHTML = '';

    words
        .filter(item => item.word.toLowerCase().includes(search))
        .forEach(item => {
            const li = document.createElement('li');
            li.textContent = `${item.word} — ${item.language}`;
            wordList.appendChild(li);
        });
}
async function sortWordList() {
    const order = document.getElementById('sortWords').value;

    const response = await fetch('/api/words');
    const words = await response.json();

    words.sort((a, b) => {
        return order === 'asc'
            ? a.word.localeCompare(b.word)
            : b.word.localeCompare(a.word);
    });

    const wordList = document.getElementById('wordList');
    wordList.innerHTML = '';

    words.forEach(item => {
        const li = document.createElement('li');
        li.textContent = `${item.word} — ${item.language}`;
        wordList.appendChild(li);
    });
}
let subscriptionCart = [];

const subscriptionPlans = {
    1: { name: 'Premium на 30 дней', price: 199 },
    2: { name: 'Premium на 90 дней', price: 499 }
};

function addPlanToCart(planId) {
    const plan = subscriptionPlans[planId];

    if (!plan) return;

    subscriptionCart = [{ ...plan, id: planId }];

    renderSubscriptionCart();

    document.getElementById('message').textContent =
        'Тариф добавлен в корзину!';
}

function renderSubscriptionCart() {
    const cartList = document.getElementById('cartList');
    const cartTotal = document.getElementById('cartTotal');

    cartList.innerHTML = '';

    subscriptionCart.forEach(plan => {
        const li = document.createElement('li');
        li.textContent = `${plan.name} — ${plan.price} ₽`;
        cartList.appendChild(li);
    });

    const total = subscriptionCart.reduce(
        (sum, plan) => sum + plan.price, 0
    );

    cartTotal.textContent = `Итого: ${total} ₽`;
}

async function checkout() {
    if (subscriptionCart.length === 0) {
        document.getElementById('message').textContent =
            'Сначала добавь тариф в корзину!';
        return;
    }

    const planId = subscriptionCart[0].id;
    const token = localStorage.getItem('authToken');

    if (!token) {
        document.getElementById('message').textContent =
            'Сначала войди в аккаунт!';
        return;
    }

    try {
        const response = await fetch('/api/checkout', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ plan_id: planId })
        });

        const data = await response.json();

        document.getElementById('message').textContent =
            data.message || data.error;

        if (response.ok) {
            subscriptionCart = [];
            renderSubscriptionCart();
        }
    } catch (error) {
        document.getElementById('message').textContent =
            'Ошибка соединения с сервером';
    }
}