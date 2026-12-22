# Структура базы данных MiraLingo

База данных состоит из 9 таблиц.

## 1. users — пользователи

| Поле | Тип | Ограничение |
|---|---|---|
| id | INTEGER | PK |
| username | TEXT | NOT NULL |
| email | TEXT | UNIQUE, NOT NULL |
| password_hash | TEXT | NOT NULL |
| role | TEXT | NOT NULL |
| created_at | DATETIME | NOT NULL |

## 2. languages — языки

| Поле | Тип | Ограничение |
|---|---|---|
| id | INTEGER | PK |
| name | TEXT | NOT NULL |
| code | TEXT | UNIQUE, NOT NULL |

## 3. categories — категории

| Поле | Тип | Ограничение |
|---|---|---|
| id | INTEGER | PK |
| name | TEXT | UNIQUE, NOT NULL |
| description | TEXT | |

## 4. words — слова

| Поле | Тип | Ограничение |
|---|---|---|
| id | INTEGER | PK |
| language_id | INTEGER | FK → languages.id |
| category_id | INTEGER | FK → categories.id |
| word | TEXT | NOT NULL |
| transcription | TEXT | |
| created_at | DATETIME | NOT NULL |

## 5. translations — переводы

| Поле | Тип | Ограничение |
|---|---|---|
| id | INTEGER | PK |
| word_id | INTEGER | FK → words.id |
| target_language_id | INTEGER | FK → languages.id |
| translation | TEXT | NOT NULL |
| description | TEXT | |

Дополнительное ограничение: UNIQUE(word_id, target_language_id).

## 6. user_words — слова пользователей

| Поле | Тип | Ограничение |
|---|---|---|
| id | INTEGER | PK |
| user_id | INTEGER | FK → users.id |
| word_id | INTEGER | FK → words.id |
| added_at | DATETIME | NOT NULL |
| status | TEXT | NOT NULL |

Ограничения:
- UNIQUE(user_id, word_id).
- status принимает только cart или dictionary.

## 7. repetitions — повторения

| Поле | Тип | Ограничение |
|---|---|---|
| id | INTEGER | PK |
| user_word_id | INTEGER | FK → user_words.id |
| repeated_at | DATETIME | NOT NULL |
| result | TEXT | NOT NULL |
| next_repeat_at | DATETIME | |

## 8. subscription_plans — тарифы

| Поле | Тип | Ограничение |
|---|---|---|
| id | INTEGER | PK |
| name | TEXT | UNIQUE, NOT NULL |
| description | TEXT | |
| duration_days | INTEGER | NOT NULL |
| price_display | TEXT | NOT NULL |

## 9. user_subscriptions — подписки пользователей

| Поле | Тип | Ограничение |
|---|---|---|
| id | INTEGER | PK |
| user_id | INTEGER | FK → users.id |
| plan_id | INTEGER | FK → subscription_plans.id |
| started_at | DATETIME | NOT NULL |
| expires_at | DATETIME | |
| status | TEXT | NOT NULL |

## Связи между таблицами

- users 1:M user_words
- words 1:M user_words
- languages 1:M words
- categories 1:M words
- words 1:M translations
- languages 1:M translations
- user_words 1:M repetitions
- users 1:M user_subscriptions
- subscription_plans 1:M user_subscriptions

## Начальные данные языков

| ID | Name | Code |
|---|---|---|
| 1 | Английский | en |
| 2 | Немецкий | de |
| 3 | Русский | ru |

## Дополнительные правила

1. Каждое слово относится к одному языку и одной категории.
2. Одно слово может иметь переводы на разные языки.
3. Пользователь не может дважды добавить одно и то же слово.
4. Слово может находиться в корзине или личном словаре.
5. Premium активен только при действующей подписке со статусом active и неистёкшим сроком действия.
6. При переносе слова из корзины в словарь данные должны обновляться безопасно, без создания дубликатов.