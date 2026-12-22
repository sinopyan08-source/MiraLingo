# Третья нормальная форма (3НФ)

На данном этапе устраняются транзитивные зависимости. Каждая сущность хранится в отдельной таблице, а связь между таблицами осуществляется с помощью первичных и внешних ключей.

## 1. Users (Пользователи)

| ID | Username | Email | Password Hash | Role |
|---|---|---|---|---|
| 1 | Иван | ivan@mail.com | hash_001 | user |
| 2 | Анна | anna@mail.com | hash_002 | user |
| 3 | Пётр | petr@mail.com | hash_003 | user |

## 2. Languages (Языки)

| ID | Name | Code |
|---|---|---|
| 1 | Английский | en |
| 2 | Немецкий | de |

## 3. Categories (Категории)

| ID | Name | Description |
|---|---|---|
| 1 | Еда | Продукты и напитки |
| 2 | Путешествия | Поездки и транспорт |
| 3 | Работа | Рабочая лексика |

## 4. Words (Слова)

| ID | Language ID | Category ID | Word |
|---|---|---|---|
| 1 | 1 | 1 | Apple |
| 2 | 1 | 1 | Bread |
| 3 | 1 | 2 | Airport |
| 4 | 1 | 2 | Ticket |
| 5 | 1 | 3 | Meeting |
| 6 | 1 | 3 | Office |
| 7 | 2 | 1 | Brot |
| 8 | 2 | 1 | Wasser |

## 5. Translations (Переводы)

| ID | Word ID | Target Language ID | Translation |
|---|---|---|---|
| 1 | 1 | 1 | Яблоко |
| 2 | 2 | 1 | Хлеб |
| 3 | 3 | 1 | Аэропорт |
| 4 | 4 | 1 | Билет |
| 5 | 5 | 1 | Встреча |
| 6 | 6 | 1 | Офис |
| 7 | 7 | 1 | Хлеб |
| 8 | 8 | 1 | Вода |

## 6. User Words (Слова пользователей)

| ID | User ID | Word ID | Status |
|---|---|---|---|
| 1 | 1 | 1 | dictionary |
| 2 | 1 | 2 | dictionary |
| 3 | 2 | 3 | dictionary |
| 4 | 2 | 4 | dictionary |
| 5 | 1 | 5 | dictionary |
| 6 | 1 | 6 | dictionary |
| 7 | 3 | 7 | dictionary |
| 8 | 3 | 8 | dictionary |

## 7. Repetitions (Повторения)

| ID | User Word ID | Result | Next Repeat At |
|---|---|---|---|
| 1 | 1 | correct | 2026-12-19 |
| 2 | 2 | incorrect | 2026-12-20 |

## 8. Subscription Plans (Тарифы)

| ID | Name | Duration Days | Price Display |
|---|---|---|---|
| 1 | Free | 0 | Бесплатно |
| 2 | Premium | 30 | Демо-тариф |

## 9. User Subscriptions (Подписки)

| ID | User ID | Plan ID | Status |
|---|---|---|---|
| 1 | 1 | 2 | active |
| 2 | 2 | 1 | active |
| 3 | 3 | 1 | active |

## Результат нормализации

В результате проектирования получена структура базы данных из девяти таблиц.

Таблицы разделены по назначению. Для организации связей используются первичные и внешние ключи.

Ограничения целостности будут реализованы при создании базы данных SQLite и миграций Knex.js.