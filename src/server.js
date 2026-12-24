
const express = require('express');
const knex = require('knex');
const config = require('../knexfile').development;
const crypto = require('crypto');

const app = express();
const db = knex(config);
const PORT = 3000;

const sessions = new Map();

app.use(express.json());
app.use(express.static('public'));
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
function requireRole(...allowedRoles) {
    return async (req, res, next) => {
        try {
            const user = await db('users')
                .where({ id: req.userId })
                .first();

            if (!user || !allowedRoles.includes(user.role)) {
                return res.status(403).json({
                    error: 'Недостаточно прав'
                });
            }

            req.userRole = user.role;
            next();

        } catch (error) {
            console.error(error);
            res.status(500).json({
                error: 'Ошибка проверки прав'
            });
        }
    };
}
async function attachLegacyWords(userId) {
    const unassignedWords = await db('words')
        .leftJoin('user_words', 'words.id', 'user_words.word_id')
        .whereNull('user_words.id')
        .select('words.id');

    if (unassignedWords.length === 0) return;

    await db.transaction(async trx => {
        for (const item of unassignedWords) {
            await trx('user_words').insert({
                user_id: userId,
                word_id: item.id,
                added_at: new Date().toISOString(),
                status: 'dictionary'
            });
        }
    });
}

app.post('/api/logout', requireAuth, (req, res) => {
    const token = req.headers.authorization.slice(7);
    sessions.delete(token);

    res.json({
        message: 'Вы успешно вышли из аккаунта'
    });
});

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
        console.error(error);
        res.status(500).json({
            error: 'Ошибка загрузки слов'
        });
    }
});

app.post('/api/words', async (req, res) => {
    try {
        const { word, language_id, category_id } = req.body;

        if (!word || !language_id || !category_id) {
            return res.status(400).json({
                error: 'Заполните все поля'
            });
        }

        await db('words').insert({
            word: word.trim(),
            language_id: Number(language_id),
            category_id: Number(category_id)
        });

        res.status(201).json({
            message: 'Слово добавлено!'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'Ошибка добавления слова'
        });
    }
});

app.get('/api/my-words', requireAuth, async (req, res) => {
    try {
        await attachLegacyWords(req.userId);

        const words = await db('user_words')
            .join('words', 'user_words.word_id', 'words.id')
            .join('languages', 'words.language_id', 'languages.id')
            .where({
                'user_words.user_id': req.userId,
                'user_words.status': 'dictionary'
            })
            .select(
                'user_words.id as user_word_id',
                'words.id as word_id',
                'words.word',
                'words.transcription',
                'languages.name as language'
            );

        res.json(words);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'Ошибка загрузки личного словаря'
        });
    }
});


app.post('/api/my-words', requireAuth, async (req, res) => {
    try {
        const { word } = req.body;
        const translation = (req.body.translation || '').trim();
        const description = (req.body.description || '').trim();

        const languageId = Number(req.body.language_id);
        const categoryId = Number(req.body.category_id);

        if (!word || !word.trim() ||
            !Number.isInteger(languageId) ||
            !Number.isInteger(categoryId)) {
            return res.status(400).json({
                error: 'Проверьте заполнение полей'
            });
        }

        const result = await db.transaction(async trx => {
            let wordRecord = await trx('words')
                .where({
                    word: word.trim(),
                    language_id: languageId,
                    category_id: categoryId
                })
                .first();

            let wordId;

            if (wordRecord) {
                wordId = wordRecord.id;
            } else {
                const inserted = await trx('words').insert({
                    word: word.trim(),
                    language_id: languageId,
                    category_id: categoryId
                });

                wordId = Array.isArray(inserted)
                    ? inserted[0]
                    : inserted;
            }

            const existingUserWord = await trx('user_words')
                .where({
                    user_id: req.userId,
                    word_id: wordId
                })
                .first();

            if (existingUserWord) {
                await trx('user_words')
                    .where({ id: existingUserWord.id })
                    .update({ status: 'dictionary' });
            } else {
                await trx('user_words').insert({
                    user_id: req.userId,
                    word_id: wordId,
                    status: 'dictionary'
                });
            }

            if (translation) {
                const existingTranslation = await trx('translations')
                    .where({
                        word_id: wordId,
                        target_language_id: 3
                    })
                    .first();

                const translationData = {
                    translation,
                    description: description || null
                };

                if (existingTranslation) {
                    await trx('translations')
                        .where({ id: existingTranslation.id })
                        .update(translationData);
                } else {
                    await trx('translations').insert({
                        word_id: wordId,
                        target_language_id: 3,
                        ...translationData
                    });
                }
            }

            return {
                message: translation
                    ? 'Слово и перевод сохранены!'
                    : 'Слово добавлено в личный словарь!'
            };
        });

        res.status(201).json(result);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'Ошибка добавления слова'
        });
    }
});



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

app.get('/api/subscription', requireAuth, async (req, res) => {
    try {
        const subscription = await db('user_subscriptions')
            .join(
                'subscription_plans',
                'user_subscriptions.plan_id',
                'subscription_plans.id'
            )
            .where({
                'user_subscriptions.user_id': req.userId,
                'user_subscriptions.status': 'active'
            })
            .orderBy('user_subscriptions.started_at', 'desc')
            .first();

        if (!subscription ||
            new Date(subscription.expires_at) <= new Date()) {
            return res.json({ active: false });
        }

        res.json({
            active: true,
            plan: subscription.name,
            expires_at: subscription.expires_at
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'Ошибка проверки подписки'
        });
    }
});


app.get('/api/repetitions/due', requireAuth, async (req, res) => {
    try {
        await attachLegacyWords(req.userId);

        const words = await db('user_words')
            .join('words', 'user_words.word_id', 'words.id')
            .join('languages', 'words.language_id', 'languages.id')
            .where({
                'user_words.user_id': req.userId,
                'user_words.status': 'dictionary'
            })
            .select(
                'user_words.id as user_word_id',
                'words.id as word_id',
                'words.word',
                'words.transcription',
                'languages.name as language'
            );

        const now = new Date();
        const dueWords = [];

        for (const word of words) {
            const lastRepetition = await db('repetitions')
                .where({
                    user_word_id: word.user_word_id
                })
                .orderBy('repeated_at', 'desc')
                .first();

            if (
                !lastRepetition ||
                !lastRepetition.next_repeat_at ||
                new Date(lastRepetition.next_repeat_at) <= now
            ) {
                const translation = await db('translations')
                    .where({
                        word_id: word.word_id,
                        target_language_id: 3
                    })
                    .first();

                dueWords.push({
                    ...word,
                    translation: translation
                        ? translation.translation
                        : null,
                    description: translation
                        ? translation.description
                        : null
                });
            }
        }

        res.json(dueWords);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'Ошибка загрузки слов для повторения'
        });
    }
});


app.post('/api/repetitions/review', requireAuth, async (req, res) => {
    try {
        const userWordId = Number(req.body.user_word_id);
        const result = req.body.result;

        if (
            !Number.isInteger(userWordId) ||
            userWordId < 1 ||
            !['known', 'unknown'].includes(result)
        ) {
            return res.status(400).json({
                error: 'Некорректный результат повторения'
            });
        }

        const userWord = await db('user_words')
            .where({
                id: userWordId,
                user_id: req.userId,
                status: 'dictionary'
            })
            .first();

        if (!userWord) {
            return res.status(404).json({
                error: 'Слово не найдено в вашем словаре'
            });
        }

        const history = await db('repetitions')
            .where({ user_word_id: userWordId })
            .orderBy('repeated_at', 'desc')
            .select('result');

        let streak = 0;

        for (const item of history) {
            if (item.result === 'known') {
                streak++;
            } else {
                break;
            }
        }

        const repeatedAt = new Date();
        let intervalText;
        let nextRepeatAt;

        if (result === 'known') {
            streak++;

            const intervals = [1, 3, 7, 14, 30];
            const days = intervals[
                Math.min(streak - 1, intervals.length - 1)
            ];

            nextRepeatAt = new Date(
                repeatedAt.getTime() + days * 24 * 60 * 60 * 1000
            );

            intervalText = `${days} дн.`;
        } else {
            nextRepeatAt = new Date(
                repeatedAt.getTime() + 10 * 60 * 1000
            );

            intervalText = '10 мин.';
        }

        await db('repetitions').insert({
            user_word_id: userWordId,
            repeated_at: repeatedAt.toISOString(),
            result,
            next_repeat_at: nextRepeatAt.toISOString()
        });

        res.status(201).json({
            message: 'Результат повторения сохранён!',
            next_repeat_at: nextRepeatAt.toISOString(),
            interval: intervalText
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'Ошибка сохранения повторения'
        });
    }
});
app.get('/api/premium-stats', requireAuth, async (req, res) => {
    try {
        const subscription = await db('user_subscriptions')
            .where({
                user_id: req.userId,
                status: 'active'
            })
            .where('expires_at', '>', new Date().toISOString())
            .first();

        if (!subscription) {
            return res.status(403).json({
                error: 'Статистика доступна только Premium-пользователям'
            });
        }

        const words = await db('user_words')
            .where({
                user_id: req.userId,
                status: 'dictionary'
            })
            .count({ total: '*' })
            .first();

        const repetitions = await db('repetitions')
            .join(
                'user_words',
                'repetitions.user_word_id',
                'user_words.id'
            )
            .where('user_words.user_id', req.userId)
            .count({ total: '*' })
            .first();

        const practiced = await db('repetitions')
            .join(
                'user_words',
                'repetitions.user_word_id',
                'user_words.id'
            )
            .where('user_words.user_id', req.userId)
            .countDistinct({
                total: 'repetitions.user_word_id'
            })
            .first();

        res.json({
            words: Number(words.total),
            repetitions: Number(repetitions.total),
            practiced: Number(practiced.total)
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'Ошибка загрузки статистики'
        });
    }
});
// Список пользователей для администратора и менеджера
app.get(
    '/api/admin/users',
    requireAuth,
    requireRole('admin', 'manager'),
    async (req, res) => {
        try {
            const users = await db('users')
                .select('id', 'username', 'role', 'created_at')
                .orderBy('id', 'asc');

            res.json(users);

        } catch (error) {
            console.error(error);
            res.status(500).json({
                error: 'Ошибка загрузки пользователей'
            });
        }
    }
);

// Изменение роли пользователя — только администратор
app.patch(
    '/api/admin/users/:id/role',
    requireAuth,
    requireRole('admin'),
    async (req, res) => {
        try {
            const userId = Number(req.params.id);
            const { role } = req.body;

            if (
                !Number.isInteger(userId) ||
                userId < 1 ||
                !['user', 'manager', 'admin'].includes(role)
            ) {
                return res.status(400).json({
                    error: 'Некорректные данные'
                });
            }

            if (userId === req.userId) {
                return res.status(400).json({
                    error: 'Нельзя менять собственную роль'
                });
            }

            const target = await db('users')
                .where({ id: userId })
                .first();

            if (!target) {
                return res.status(404).json({
                    error: 'Пользователь не найден'
                });
            }

            if (target.role === 'admin' && role !== 'admin') {
                const admins = await db('users')
                    .where({ role: 'admin' })
                    .count({ total: '*' })
                    .first();

                if (Number(admins.total) <= 1) {
                    return res.status(400).json({
                        error: 'Нельзя убрать последнего администратора'
                    });
                }
            }

            await db('users')
                .where({ id: userId })
                .update({ role });

            res.json({
                message: 'Роль пользователя изменена!'
            });

        } catch (error) {
            console.error(error);
            res.status(500).json({
                error: 'Ошибка изменения роли'
            });
        }
    }
);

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
