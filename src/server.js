
const express = require('express');
const knex = require('knex');
const config = require('../knexfile').development;
const crypto = require('crypto');

const app = express();
const db = knex(config);
const PORT = 3000;

// Временные сессии пользователей
const sessions = new Map();

app.use(express.json());
app.use(express.static('public'));

// Проверка авторизации
function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ')
        ? authHeader.slice(7)
        : '';

    const userId = sessions.get(token);

    if (!userId) {
        return res.status(401).json({
            error: 'Сначала войдите в аккаунт'
        });
    }

    req.userId = userId;
    next();
}

// Регистрация
app.post('/api/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;

        if (!username || !email || !password) {
            return res.status(400).json({
                error: 'Заполните все поля'
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                error: 'Пароль должен содержать минимум 6 символов'
            });
        }

        const existingUser = await db('users')
            .where({ email })
            .first();

        if (existingUser) {
            return res.status(400).json({
                error: 'Такой email уже зарегистрирован'
            });
        }

        const passwordHash = crypto
            .createHash('sha256')
            .update(password)
            .digest('hex');

        await db('users').insert({
            username,
            email,
            password_hash: passwordHash,
            role: 'user'
        });

        res.status(201).json({
            message: 'Регистрация успешна!'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'Ошибка регистрации'
        });
    }
});

// Проверка подключения к базе
app.get('/api/test', async (req, res) => {
    try {
        await db.raw('SELECT 1');
        res.json({
            message: 'База данных подключена!'
        });
    } catch (error) {
        res.status(500).json({
            error: 'Ошибка подключения к базе данных'
        });
    }
});

// Получение слов
app.get('/api/words', async (req, res) => {
    try {
        const words = await db('words')
            .join('languages', 'words.language_id', 'languages.id')
            .select(
                'words.id',
                'words.word',
                'words.transcription',
                'languages.name as language'
            );

        res.json(words);
    } catch (error) {
        res.status(500).json({
            error: 'Ошибка загрузки слов'
        });
    }
});

// Добавление слова
app.post('/api/words', async (req, res) => {
    try {
        const { word, language_id, category_id } = req.body;

        if (!word || !language_id || !category_id) {
            return res.status(400).json({
                error: 'Заполните все поля'
            });
        }

        await db('words').insert({
            word,
            language_id,
            category_id
        });

        res.status(201).json({
            message: 'Слово добавлено!'
        });
    } catch (error) {
        res.status(500).json({
            error: 'Ошибка добавления слова'
        });
    }
});

// Получение языков
app.get('/api/languages', async (req, res) => {
    try {
        const languages = await db('languages');
        res.json(languages);
    } catch (error) {
        res.status(500).json({
            error: 'Ошибка загрузки языков'
        });
    }
});

// Получение категорий
app.get('/api/categories', async (req, res) => {
    try {
        const categories = await db('categories');
        res.json(categories);
    } catch (error) {
        res.status(500).json({
            error: 'Ошибка загрузки категорий'
        });
    }
});

// Добавление категорий
app.post('/api/categories', async (req, res) => {
    try {
        await db('categories').insert([
            { name: 'Еда', description: 'Слова о еде' },
            { name: 'Путешествия', description: 'Слова о путешествиях' },
            { name: 'Учёба', description: 'Слова об учёбе' }
        ]);

        res.json({
            message: 'Категории добавлены!'
        });
    } catch (error) {
        res.status(500).json({
            error: 'Ошибка добавления категорий'
        });
    }
});

// Вход
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                error: 'Введите email и пароль'
            });
        }

        const user = await db('users')
            .where({ email })
            .first();

        if (!user) {
            return res.status(401).json({
                error: 'Пользователь не найден'
            });
        }

        const passwordHash = crypto
            .createHash('sha256')
            .update(password)
            .digest('hex');

        if (passwordHash !== user.password_hash) {
            return res.status(401).json({
                error: 'Неверный пароль'
            });
        }

        const token = crypto.randomBytes(32).toString('hex');
        sessions.set(token, user.id);

        res.json({
            message: 'Вход выполнен!',
            username: user.username,
            role: user.role,
            token
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'Ошибка входа'
        });
    }
});

// Демонстрационное оформление Premium
app.post('/api/checkout', requireAuth, async (req, res) => {
    try {
        const planId = Number(req.body.plan_id);

        if (!Number.isInteger(planId)) {
            return res.status(400).json({
                error: 'Выберите тариф'
            });
        }

        const plan = await db('subscription_plans')
            .where({ id: planId })
            .first();

        if (!plan) {
            return res.status(404).json({
                error: 'Тариф не найден'
            });
        }

        const startedAt = new Date();
        const expiresAt = new Date(
            startedAt.getTime() +
            Number(plan.duration_days) * 24 * 60 * 60 * 1000
        );

        await db('user_subscriptions').insert({
            user_id: req.userId,
            plan_id: plan.id,
            started_at: startedAt.toISOString(),
            expires_at: expiresAt.toISOString(),
            status: 'active'
        });

        res.status(201).json({
            message: 'Premium успешно оформлен!',
            plan: plan.name,
            expires_at: expiresAt.toISOString()
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'Ошибка оформления подписки'
        });
    }
});

// Создание демонстрационных тарифов
async function seedSubscriptionPlans() {
    const plans = [
        {
            id: 1,
            name: 'Premium на 30 дней',
            description: 'Демонстрационная подписка на 30 дней',
            duration_days: 30,
            price_display: '199 ₽'
        },
        {
            id: 2,
            name: 'Premium на 90 дней',
            description: 'Демонстрационная подписка на 90 дней',
            duration_days: 90,
            price_display: '499 ₽'
        }
    ];

    for (const plan of plans) {
        const existing = await db('subscription_plans')
            .where({ id: plan.id })
            .first();

        if (!existing) {
            await db('subscription_plans').insert(plan);
        }
    }
}

// Запуск сервера
async function startServer() {
    try {
        await seedSubscriptionPlans();

        app.listen(PORT, () => {
            console.log(`Сервер запущен: http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Ошибка запуска сервера:', error);
    }
}

startServer();
