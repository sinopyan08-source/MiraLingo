
function updateProfile() {
    const username = localStorage.getItem('username');
    const role = localStorage.getItem('userRole');

    const nameElement = document.getElementById('profileUsername');
    const roleElement = document.getElementById('profileRole');

    if (nameElement) nameElement.textContent = username || 'Не авторизован';

    if (roleElement) {
        const roles = {
            user: 'Пользователь',
            manager: 'Менеджер',
            admin: 'Администратор'
        };
        roleElement.textContent = roles[role] || '—';
    }
}

let allWords = [];
let subscriptionCart = [];
let reviewedCount = 0;

const subscriptionPlans = {
    1: { name: 'Premium на 30 дней', price: 199 },
    2: { name: 'Premium на 90 дней', price: 499 }
};

function getToken() {
    return localStorage.getItem('authToken');
}

function showMessage(message) {
    const element = document.getElementById('message');
    if (element) element.textContent = message;
}

async function register() {
    try {
        const username = document.getElementById('regUsername').value;
        const email = document.getElementById('regEmail').value;
        const password = document.getElementById('regPassword').value;

        const response = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password })
        });

        const data = await response.json();
        showMessage(data.message || data.error);
    } catch (error) {
        showMessage('Ошибка соединения с сервером');
    }
}

async function login() {
    try {
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;

        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(data.error || 'Ошибка входа');
            return;
        }

        localStorage.setItem('authToken', data.token);
        localStorage.setItem('userRole', data.role);
        localStorage.setItem('username', data.username);

        reviewedCount = 0;
        updateProfile();
        showMessage(data.message);

        await Promise.all([
            loadWords(),
            loadSubscription(),
            loadDueWords(),
            loadAdminUsers()
        ]);

    } catch (error) {
        showMessage('Ошибка соединения с сервером');
    }
}

async function loadWords() {
    const token = getToken();

    if (!token) {
        allWords = [];
        renderWords();
        return;
    }

    try {
        const response = await fetch('/api/my-words', {
            headers: { Authorization: `Bearer ${token}` }
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(data.error || 'Ошибка загрузки слов');
            return;
        }

        allWords = data;
        renderWords();
    } catch (error) {
        showMessage('Не удалось загрузить словарь');
    }
}

function renderWords() {
    const wordList = document.getElementById('wordList');
    if (!wordList) return;

    const search = document.getElementById('searchWord')
        ?.value.trim().toLowerCase() || '';

    const order = document.getElementById('sortWords')?.value || 'asc';

    const filteredWords = allWords.filter(item =>
        item.word.toLowerCase().includes(search)
    );

    filteredWords.sort((a, b) =>
        order === 'asc'
            ? a.word.localeCompare(b.word)
            : b.word.localeCompare(a.word)
    );

    wordList.innerHTML = '';

    filteredWords.forEach(item => {
        const li = document.createElement('li');
        li.textContent = `${item.word} — ${item.language}`;
        wordList.appendChild(li);
    });

    if (filteredWords.length === 0) {
        const li = document.createElement('li');
        li.textContent = 'Слова не найдены';
        wordList.appendChild(li);
    }
}

function searchWords() {
    renderWords();
}

function sortWordList() {
    renderWords();
}

async function addWord() {
    const word = document.getElementById('newWord').value.trim();
    const translation = document.getElementById('newTranslation').value.trim();
    const description = document.getElementById('newDescription').value.trim();

    const language_id = Number(document.getElementById('wordLanguage').value);
    const category_id = Number(document.getElementById('wordCategory').value);

    if (!word || !translation) {
        showMessage('Введи слово и его перевод!');
        return;
    }

    const token = getToken();

    if (!token) {
        showMessage('Сначала войдите в аккаунт!');
        return;
    }

    try {
        const response = await fetch('/api/my-words', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                word, translation, description, language_id, category_id
            })
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(data.error || 'Ошибка добавления');
            return;
        }

        document.getElementById('newWord').value = '';
        document.getElementById('newTranslation').value = '';
        document.getElementById('newDescription').value = '';

        showMessage(data.message);
        await loadWords();
        await loadDueWords();

    } catch (error) {
        showMessage('Ошибка соединения с сервером');
    }
}

function addPlanToCart(planId) {
    const plan = subscriptionPlans[planId];
    if (!plan) return;

    subscriptionCart = [{ ...plan, id: planId }];
    renderSubscriptionCart();
    showMessage('Тариф добавлен в корзину!');
}

function renderSubscriptionCart() {
    const cartList = document.getElementById('cartList');
    const cartTotal = document.getElementById('cartTotal');

    if (!cartList || !cartTotal) return;

    cartList.innerHTML = '';

    subscriptionCart.forEach(plan => {
        const li = document.createElement('li');
        li.textContent = `${plan.name} — ${plan.price} ₽`;
        cartList.appendChild(li);
    });

    const total = subscriptionCart.reduce((sum, plan) => sum + plan.price, 0);
    cartTotal.textContent = `Итого: ${total} ₽`;
}

async function checkout() {
    if (subscriptionCart.length === 0) {
        showMessage('Сначала добавь тариф в корзину!');
        return;
    }

    const token = getToken();

    if (!token) {
        showMessage('Сначала войдите в аккаунт!');
        return;
    }

    try {
        const response = await fetch('/api/checkout', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ plan_id: subscriptionCart[0].id })
        });

        const data = await response.json();
        showMessage(data.message || data.error);

        if (response.ok) {
            subscriptionCart = [];
            renderSubscriptionCart();
            await loadSubscription();
        }
    } catch (error) {
        showMessage('Ошибка соединения с сервером');
    }
}

async function loadSubscription() {
    const info = document.getElementById('subscriptionInfo');
    const profileSub = document.getElementById('profileSubscription');
    const token = getToken();

    if (!token) {
        if (info) info.textContent = 'Войдите в аккаунт, чтобы увидеть подписку.';
        if (profileSub) profileSub.textContent = 'Не активна';
        return;
    }

    try {
        const response = await fetch('/api/subscription', {
            headers: { Authorization: `Bearer ${token}` }
        });

        const data = await response.json();

        if (!response.ok) {
            if (info) info.textContent = data.error || 'Ошибка проверки подписки';
            if (profileSub) profileSub.textContent = 'Не удалось проверить';
            return;
        }

        if (data.active) {
            const date = new Date(data.expires_at).toLocaleDateString('ru-RU');
            if (info) info.textContent = `${data.plan}. Действует до ${date}`;
            if (profileSub) profileSub.textContent = 'Premium активна';
        } else {
            if (info) info.textContent = 'У вас пока нет активной Premium-подписки.';
            if (profileSub) profileSub.textContent = 'Обычный аккаунт';
        }
    } catch (error) {
        if (info) info.textContent = 'Не удалось проверить подписку.';
        if (profileSub) profileSub.textContent = 'Не удалось проверить';
    }
}

async function logout() {
    const token = getToken();

    try {
        if (token) {
            await fetch('/api/logout', {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` }
            });
        }
    } catch (error) {
        console.log('Ошибка выхода');
    }

    localStorage.removeItem('authToken');
    localStorage.removeItem('userRole');
    localStorage.removeItem('username');

    allWords = [];
    subscriptionCart = [];
    reviewedCount = 0;

    updateProfile();
    renderWords();
    renderSubscriptionCart();

    const info = document.getElementById('subscriptionInfo');
    if (info) info.textContent = 'Войдите в аккаунт, чтобы увидеть подписку.';

    const profileSub = document.getElementById('profileSubscription');
    if (profileSub) profileSub.textContent = 'Не активна';

    const dueList = document.getElementById('dueWordList');
    if (dueList) dueList.innerHTML = '';

    const repeatMessage = document.getElementById('repeatMessage');
    if (repeatMessage) repeatMessage.textContent = '';

    const stats = document.getElementById('premiumStats');
    if (stats) stats.textContent = 'Войдите в аккаунт Premium, чтобы увидеть статистику.';

    const adminPanel = document.getElementById('adminPanel');
    if (adminPanel) adminPanel.style.display = 'none';

    updateReviewProgress(0);
    showMessage('Вы вышли из аккаунта.');
}

function updateReviewProgress(remaining) {
    let progress = document.getElementById('reviewProgress');

    if (!progress) {
        const list = document.getElementById('dueWordList');
        if (!list) return;

        progress = document.createElement('p');
        progress.id = 'reviewProgress';
        list.parentNode.insertBefore(progress, list);
    }

    if (remaining === 0) {
        progress.textContent = '';
        return;
    }

    const total = reviewedCount + remaining;
    progress.textContent = `Прогресс занятия: ${reviewedCount} из ${total}`;
}

async function loadDueWords() {
    const list = document.getElementById('dueWordList');
    const message = document.getElementById('repeatMessage');

    if (!list) return;

    list.innerHTML = '';

    if (message) message.textContent = 'Загружаю слова...';

    const token = getToken();

    if (!token) {
        if (message) message.textContent = 'Сначала войдите в аккаунт.';
        updateReviewProgress(0);
        return;
    }

    try {
        const response = await fetch('/api/repetitions/due', {
            headers: { Authorization: `Bearer ${token}` }
        });

        const data = await response.json();

        if (!response.ok) {
            if (message) message.textContent = data.error || 'Ошибка загрузки повторений';
            return;
        }

        if (!Array.isArray(data)) {
            if (message) message.textContent = 'Неверный формат данных сервера.';
            return;
        }

        renderDueWords(data);
        updateReviewProgress(data.length);

        if (message) {
            message.textContent = data.length
                ? `Слов для повторения: ${data.length}`
                : 'Пока нет слов для повторения.';
        }

    } catch (error) {
        if (message) message.textContent = 'Ошибка соединения с сервером.';
    }
}

function renderDueWords(words) {
    const list = document.getElementById('dueWordList');
    if (!list) return;

    list.innerHTML = '';

    if (words.length === 0) return;

    words.forEach(item => {
        const card = document.createElement('li');

        const wordTitle = document.createElement('h3');
        wordTitle.textContent = item.word;

        const language = document.createElement('p');
        language.textContent = item.language;

        const showButton = document.createElement('button');
        showButton.textContent = 'Показать перевод';

        const answer = document.createElement('div');
        answer.hidden = true;

        const translation = document.createElement('p');
        translation.textContent = item.translation
            ? `Перевод: ${item.translation}`
            : 'Перевод пока не добавлен.';

        answer.appendChild(translation);

        if (item.description) {
            const description = document.createElement('p');
            description.textContent = item.description;
            answer.appendChild(description);
        }

        showButton.addEventListener('click', () => {
            answer.hidden = !answer.hidden;
            showButton.textContent = answer.hidden ? 'Показать перевод' : 'Скрыть перевод';
        });

        const knownButton = document.createElement('button');
        knownButton.textContent = 'Знаю';
        knownButton.addEventListener('click', () => reviewWord(item.user_word_id, 'known'));

        const unknownButton = document.createElement('button');
        unknownButton.textContent = 'Не знаю';
        unknownButton.addEventListener('click', () => reviewWord(item.user_word_id, 'unknown'));

        card.appendChild(wordTitle);
        card.appendChild(language);
        card.appendChild(showButton);
        card.appendChild(answer);
        card.appendChild(document.createElement('br'));
        card.appendChild(knownButton);
        card.appendChild(unknownButton);

        list.appendChild(card);
    });
}

async function reviewWord(userWordId, result) {
    const token = getToken();

    if (!token) {
        showMessage('Сначала войдите в аккаунт!');
        return;
    }

    try {
        const response = await fetch('/api/repetitions/review', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                user_word_id: userWordId,
                result
            })
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(data.error || 'Ошибка сохранения результата');
            return;
        }

        reviewedCount++;

        showMessage(result === 'known'
            ? 'Отлично! Следующее повторение через ' + data.interval
            : 'Ничего страшного! Повторим ещё раз через ' + data.interval);

        await loadDueWords();

    } catch (error) {
        showMessage('Не удалось сохранить результат');
    }
}

async function loadPremiumStats() {
    const stats = document.getElementById('premiumStats');
    const token = getToken();

    if (!stats) return;

    if (!token) {
        stats.textContent = 'Войдите в аккаунт.';
        return;
    }

    stats.textContent = 'Проверка Premium...';

    try {
        const subResponse = await fetch('/api/subscription', {
            headers: { Authorization: `Bearer ${token}` }
        });

        const subscription = await subResponse.json();

        if (!subResponse.ok || !subscription.active) {
            stats.textContent = 'Статистика доступна только пользователям Premium.';
            return;
        }

        const response = await fetch('/api/premium-stats', {
            headers: { Authorization: `Bearer ${token}` }
        });

        const data = await response.json();

        if (!response.ok) {
            stats.textContent = data.error || 'Ошибка загрузки статистики';
            return;
        }

        stats.textContent =
            `Слов в словаре: ${data.words} | ` +
            `Повторений: ${data.repetitions} | ` +
            `Отработано слов: ${data.practiced}`;

    } catch (error) {
        stats.textContent = 'Ошибка соединения с сервером.';
    }
}

async function loadAdminUsers() {
    const panel = document.getElementById('adminPanel');
    const list = document.getElementById('adminUsersList');
    const message = document.getElementById('adminMessage');

    if (!panel || !list || !message) return;

    const token = getToken();
    const role = localStorage.getItem('userRole');

    if (!token || !['admin', 'manager'].includes(role)) {
        panel.style.display = 'none';
        return;
    }

    panel.style.display = 'block';
    message.textContent = 'Загрузка пользователей...';

    try {
        const response = await fetch('/api/admin/users', {
            headers: { Authorization: `Bearer ${token}` }
        });

        const text = await response.text();

        let users;
        try {
            users = JSON.parse(text);
        } catch {
            throw new Error('Сервер вернул неправильный ответ: ' + text);
        }

        if (!response.ok) {
            throw new Error(users.error || `Ошибка HTTP ${response.status}`);
        }

        if (!Array.isArray(users)) {
            throw new Error('Сервер вернул не список пользователей');
        }

        list.innerHTML = '';

        users.forEach(user => {
            const li = document.createElement('li');
            li.textContent = `${user.username} — ID: ${user.id} — Роль: ${user.role}`;

            if (role === 'admin') {
                const select = document.createElement('select');

                ['user', 'manager', 'admin'].forEach(value => {
                    const option = document.createElement('option');
                    option.value = value;
                    option.textContent = value;
                    option.selected = value === user.role;
                    select.appendChild(option);
                });

                const button = document.createElement('button');
                button.textContent = 'Изменить роль';
                button.onclick = () => changeUserRole(user.id, select.value);

                li.appendChild(select);
                li.appendChild(button);
            }

            list.appendChild(li);
        });

        message.textContent = `Пользователей: ${users.length}`;

    } catch (error) {
        message.textContent = 'Ошибка: ' + error.message;
    }
}

async function changeUserRole(userId, role) {
    const token = getToken();
    const message = document.getElementById('adminMessage');

    if (!token || !message) return;

    try {
        const response = await fetch(`/api/admin/users/${userId}/role`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ role })
        });

        const data = await response.json();
        message.textContent = data.message || data.error;

        if (response.ok) await loadAdminUsers();

    } catch (error) {
        message.textContent = 'Ошибка соединения с сервером';
    }
}

async function initializeApp() {
    renderSubscriptionCart();
    updateProfile();

    const adminPanel = document.getElementById('adminPanel');
    if (adminPanel) adminPanel.style.display = 'none';

    if (getToken()) {
        await Promise.all([
            loadWords(),
            loadSubscription(),
            loadDueWords(),
            loadAdminUsers()
        ]);
    } else {
        renderWords();
        updateReviewProgress(0);
        await loadSubscription();
    }
}

initializeApp();
