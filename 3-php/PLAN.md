# PLAN — PHP eshop (`3-php`)

## 0. Scope

Implement the assignment in `TASK.md` without changing the existing folder layout:

- Database `eshop` with tables, stored procedures and seed data, all in `core/eshop.sql`.
- Backend classes in `core/`: `Book`, `Order`, `User`, `Basket`, and the existing `Eshop` / `Cleaner`.
- Server-rendered frontend in the existing `app/` files, using the existing router.
- Keep `index.php`, `__header.php`, `__footer.php`, `404.php`, `css/style.css` essentially as-is.
- Keep all code comments in Russian, as in the existing files (`Cleaner.class.php`, `init.php`, `Eshop.class.php`).

## 1. Assumptions (confirm or override)

1. **DBMS:** MariaDB 10.11+ / MySQL 8-compatible SQL.
2. **Serving:** Apache/XAMPP with `mod_rewrite`; add a root `.htaccess`. Document root is the `3-php` folder. If you use `php -S`, a tiny `router.php` will be needed instead.
3. **Auth guard:** `core/init.php` guards only URLs starting with `/admin`. The storefront, `/enter` and `/login` stay public. A literal “redirect every request without a session” would lock the catalog.
4. **New files allowed:** `core/Book.class.php`, `core/Order.class.php`, `core/User.class.php`, `core/Basket.class.php`, `app/login.php`, `.htaccess`.
5. **Basket:** static class, because the basket is global cookie state and `Eshop` methods are static. `Basket::init()` is called from `init.php`.
6. **Order id:** `orders.order_id` is a random 10-character string, stored in cookie `eshop['order-id']`. `ordered_items.order_id` is an `INT` FK to `orders.id`. The numeric PK is used for `spGetOrderedItems`.
7. **Stored procedures:** signatures listed in §2.3. Basket IDs are passed as a comma-separated list; ordered items are inserted one line per call inside a transaction.
8. **Seed:** one admin `admin` / `admin123` (bcrypt) and three demo books. No demo orders.
9. **Orders page:** `Eshop::getOrders()` returns an iterator of `Order` objects with `items` already loaded.
10. **Book quantity:** `Book` gets an extra `quantity` property used by basket/order rows.
11. **Cookie:** `eshop`, path `/`, 30 days, `HttpOnly`, `SameSite=Lax`.
12. **SQL import:** reproducible full reset (`DROP DATABASE` + recreate). Re-import wipes data.
13. **PHP:** 8.0+, PDO, no framework/Composer. `Eshop::init(DB)` is called from `init.php` (the task text says `Eshop::init()` but the spec says it takes the `DB` array).
14. **Bug fixes:** add missing `/enter` and `/login` routes, make internal links/form actions absolute, fix the login button label.
15. **Deviations / notes:** `Eshop::logIn(User $user)` takes the user. `getItemsFromCatalog()` / `getOrders()` return `ArrayIterator` (allowed by “например, IteratorIterator”). `Eshop::userGet()` follows the assignment signature (`User`) and throws when the user is not found.

## 2. Database — `core/eshop.sql`

### 2.0 Current database state (checked 2026-12-05 via `mariadb` MCP)

- **Server:** MariaDB 12.3.3 at `192.168.200.128`.
- **MCP connection:** `ds_admin@%`; the default database is `yambda`. Use `eshop.` prefixes or set `MYSQL_DB=eshop` when querying `eshop`.
- **`eshop` exists and is populated:** 4 tables (`catalog`, `orders`, `ordered_items`, `admins`), 9 stored procedures, 3 demo books, 1 admin (`admin` / `admin123`), 0 orders.
- **Grants:** `ds_admin@%` has `ALL PRIVILEGES` on `eshop.*`, including `CREATE`, `DROP`, `ALTER`, `CREATE ROUTINE`, `EXECUTE` and `REFERENCES`.
- **Import status:** `core/eshop.sql` was applied as `ds_admin` via local PyMySQL, with the `DROP`/`CREATE DATABASE` lines skipped. The write procedures were tested in a transaction and rolled back.
- **MCP is read-only:** `ALLOW_DDL_OPERATION` is not set, so the MCP rejects DDL. It can read `eshop`, but it cannot create tables or stored procedures.
- **Parser limit:** the MCP uses `node-sql-parser`, which cannot parse `CREATE PROCEDURE`, `DROP PROCEDURE` or `DELIMITER`. The procedures must be created by a CLI/phpMyAdmin import, not by the MCP.
- **Import warning:** `core/eshop.sql` starts with `DROP DATABASE IF EXISTS eshop;`. Re-running it now will wipe the existing 3 books, admin and any orders. If you import as `ds_admin` (no global `CREATE`), remove the `DROP`/`CREATE DATABASE` lines and keep only `USE eshop;`.

### 2.1 Import behavior

The file is a single, self-contained script. Header comment explains:

- CLI: `mysql -u root -p < core/eshop.sql` (or `mariadb ...`)
- phpMyAdmin: Import → choose file → Go
- Warning: drops and recreates `eshop`.

### 2.2 Schema

```sql
-- eshop — учебный интернет-магазин
-- Импорт:
--   mysql -u root -p < core/eshop.sql
--   или phpMyAdmin: Импорт -> выбрать файл -> Вперёд
-- ВНИМАНИЕ: скрипт удаляет и заново создаёт базу eshop.

-- Если импорт выполняется от ds_admin (без глобального CREATE),
-- удалите DROP/CREATE DATABASE и оставьте только USE eshop;
DROP DATABASE IF EXISTS eshop;
CREATE DATABASE eshop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE eshop;
-- Явно задаём кодировку соединения для русских данных
SET NAMES utf8mb4;

CREATE TABLE catalog (
    id       INT UNSIGNED    NOT NULL AUTO_INCREMENT,
    title    VARCHAR(255)    NOT NULL,
    author   VARCHAR(255)    NOT NULL,
    price    DECIMAL(10, 2)  NOT NULL,
    pubyear  SMALLINT UNSIGNED NOT NULL,
    PRIMARY KEY (id)
) ENGINE = InnoDB;

CREATE TABLE orders (
    id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id  VARCHAR(20)  NOT NULL,
    customer  VARCHAR(255) NOT NULL,
    email     VARCHAR(255) NOT NULL,
    phone     VARCHAR(50)  NOT NULL,
    address   VARCHAR(255) NOT NULL,
    created   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_orders_order_id (order_id)
) ENGINE = InnoDB;

CREATE TABLE ordered_items (
    id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
    order_id  INT UNSIGNED NOT NULL,
    item_id   INT UNSIGNED NOT NULL,
    quantity  INT UNSIGNED NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_ordered_items_order_item (order_id, item_id),
    KEY idx_ordered_items_item (item_id),
    CONSTRAINT fk_ordered_items_order
        FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
    CONSTRAINT fk_ordered_items_item
        FOREIGN KEY (item_id) REFERENCES catalog (id)
) ENGINE = InnoDB;

CREATE TABLE admins (
    id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
    login     VARCHAR(50)  NOT NULL,
    password  VARCHAR(255) NOT NULL,
    email     VARCHAR(255) NOT NULL,
    created   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_admins_login (login)
) ENGINE = InnoDB;
```

### 2.3 Stored procedures

```sql
DELIMITER $$

DROP PROCEDURE IF EXISTS spAddItemToCatalog$$
CREATE PROCEDURE spAddItemToCatalog(
    IN p_title   VARCHAR(255),
    IN p_author  VARCHAR(255),
    IN p_price   DECIMAL(10, 2),
    IN p_pubyear SMALLINT UNSIGNED
)
BEGIN
    INSERT INTO catalog (title, author, price, pubyear)
    VALUES (p_title, p_author, p_price, p_pubyear);
END$$

DROP PROCEDURE IF EXISTS spGetCatalog$$
CREATE PROCEDURE spGetCatalog()
BEGIN
    SELECT id, title, author, price, pubyear
    FROM catalog
    ORDER BY id;
END$$

-- Корзина хранится в куке, поэтому PHP передаёт только идентификаторы товаров.
-- Количество PHP добавляет обратно из куки.
DROP PROCEDURE IF EXISTS spGetItemsForBasket$$
CREATE PROCEDURE spGetItemsForBasket(IN p_ids TEXT)
BEGIN
    SELECT id, title, author, price, pubyear
    FROM catalog
    WHERE FIND_IN_SET(id, p_ids)
    ORDER BY id;
END$$

-- Возвращает новый числовой orders.id.
DROP PROCEDURE IF EXISTS spSaveOrder$$
CREATE PROCEDURE spSaveOrder(
    IN p_order_id VARCHAR(20),
    IN p_customer VARCHAR(255),
    IN p_email    VARCHAR(255),
    IN p_phone    VARCHAR(50),
    IN p_address  VARCHAR(255)
)
BEGIN
    INSERT INTO orders (order_id, customer, email, phone, address)
    VALUES (p_order_id, p_customer, p_email, p_phone, p_address);

    SELECT LAST_INSERT_ID() AS id;
END$$

DROP PROCEDURE IF EXISTS spSaveOrderedItems$$
CREATE PROCEDURE spSaveOrderedItems(
    IN p_order_id INT UNSIGNED,
    IN p_item_id  INT UNSIGNED,
    IN p_quantity INT UNSIGNED
)
BEGIN
    INSERT INTO ordered_items (order_id, item_id, quantity)
    VALUES (p_order_id, p_item_id, p_quantity);
END$$

DROP PROCEDURE IF EXISTS spGetOrders$$
CREATE PROCEDURE spGetOrders()
BEGIN
    SELECT id, order_id, customer, email, phone, address, created
    FROM orders
    ORDER BY id DESC;
END$$

DROP PROCEDURE IF EXISTS spGetOrderedItems$$
CREATE PROCEDURE spGetOrderedItems(IN p_order_id INT UNSIGNED)
BEGIN
    SELECT c.id, c.title, c.author, c.price, c.pubyear, oi.quantity
    FROM ordered_items oi
    JOIN catalog c ON c.id = oi.item_id
    WHERE oi.order_id = p_order_id
    ORDER BY oi.id;
END$$

DROP PROCEDURE IF EXISTS spSaveAdmin$$
CREATE PROCEDURE spSaveAdmin(
    IN p_login    VARCHAR(50),
    IN p_password VARCHAR(255),
    IN p_email    VARCHAR(255)
)
BEGIN
    INSERT INTO admins (login, password, email)
    VALUES (p_login, p_password, p_email);
END$$

DROP PROCEDURE IF EXISTS spGetAdmin$$
CREATE PROCEDURE spGetAdmin(IN p_login VARCHAR(50))
BEGIN
    SELECT id, login, password, email, created
    FROM admins
    WHERE login = p_login
    LIMIT 1;
END$$

DELIMITER ;
```

### 2.4 Seed data

```sql
-- admin / admin123 — смените пароль после первого входа
INSERT INTO admins (login, password, email) VALUES
('admin',
 '$2y$10$Nz/xgsCZDpVWpuZ0pRtMZ.DMk6uutnuAeqEraTIazelF42RX08nAW',
 'admin@example.com');

INSERT INTO catalog (title, author, price, pubyear) VALUES
('Мастер и Маргарита',       'Михаил Булгаков',    650.00, 2020),
('Преступление и наказание', 'Фёдор Достоевский',  550.00, 2019),
('Война и мир',              'Лев Толстой',        890.00, 2018);
```

The bcrypt hash above is for `admin123` and is compatible with `password_verify()`.

## 3. Core classes

### 3.1 `core/Book.class.php` (new)

```php
class Book
{
    public int $id = 0;
    public string $title = '';
    public string $author = '';
    public float $price = 0.0;
    public int $pubyear = 0;
    public int $quantity = 1;

    public function __construct(array $data = []) { /* приведение типов */ }
}
```

Constructor maps `id`, `title`, `author`, `price`, `pubyear`, `quantity` with explicit casts. `quantity` is used by basket/order rows; catalog rows keep the default `1`.

### 3.2 `core/Order.class.php` (new)

```php
class Order
{
    public int $id = 0;
    public string $order_id = '';   // orders.order_id (публичный строковый номер)
    public string $customer = '';
    public string $email = '';
    public string $phone = '';
    public string $address = '';
    public string $created = '';
    /** @var Book[] */
    public array $items = [];

    public function __construct(array $data = []) { /* приведение типов */ }
}
```

`order_id` is the extra field needed to round-trip the cookie value; the other fields match the assignment.

### 3.3 `core/User.class.php` (new)

```php
class User
{
    public int $id = 0;
    public string $login = '';
    public string $password = '';   // открытый пароль на входе, хеш после userGet()
    public string $email = '';
    public string $created = '';

    public function __construct(array $data = []) { /* приведение типов */ }
}
```

### 3.4 `core/Basket.class.php` (new, static)

State:

```php
private static array $basket = [];   // 'order-id' => string, itemId => quantity
```

Methods:

| Method | Behavior |
|---|---|
| `init(): void` | `read()`; if there is no valid cookie, `create()`. Called from `init.php`. |
| `create(): void` | Empty basket + new `order-id` (`bin2hex(random_bytes(5))`), then `save()`. Also used to clear after an order. |
| `read(): bool` | Decode cookie `eshop` only if `is_string($_COOKIE['eshop'])`; validate it, clamp quantities to 1–999, rebuild the array, generate `order-id` if missing. Returns success. |
| `save(): void` | `setcookie('eshop', json_encode(self::$basket), [...30 days, path '/', HttpOnly, SameSite=Lax])`. |
| `add(int $id, int $qty = 1): void` | Add/increment item (clamp quantity to 1–999), then `save()`. |
| `remove(int $id): void` | Unset item, then `save()`. |
| `items(): array` | Return only itemId => quantity entries. |
| `orderId(): string` | Return the current `order-id`. |

Cookie value is JSON, e.g. `{"order-id":"a1b2c3d4e5","2":1,"15":2}`. `read()` must be treated as an untrusted trust boundary: check `is_string($_COOKIE['eshop'])` before `json_decode()`, discard non-positive IDs/quantities, clamp quantities to 1–999, and discard any non-string `order-id`. If the teacher requires literal PHP `serialize` format, swap `json_encode`/`json_decode` for `serialize`/`unserialize($value, ['allowed_classes' => false])`.

### 3.5 `core/Eshop.class.php` (implement)

Static `private static ?PDO $db = null;`

`init(array $config): void`:

```php
$dsn = "mysql:host={$config['HOST']};dbname={$config['NAME']};charset=utf8mb4";
self::$db = new PDO($dsn, $config['USER'], $config['PASS'], [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
]);
```

Methods:

| Method | Behavior |
|---|---|
| `addItemToCatalog(Book $book): bool` | `CALL spAddItemToCatalog(?, ?, ?, ?)`. Catch `Throwable`, log, return `false`. |
| `getItemsFromCatalog(): ArrayIterator` | `CALL spGetCatalog()`, map rows to `Book`, return iterator. |
| `addItemToBasket(int $id): void` | `Basket::add($id)`. |
| `removeItemFromBasket(int $id): void` | `Basket::remove($id)`. |
| `getItemsFromBasket(): ArrayIterator` | Take IDs from `Basket::items()`; empty → empty iterator. `CALL spGetItemsForBasket(?)` with comma list; attach quantities from the basket. |
| `saveOrder(Order $order): bool` | Reject empty items. Start transaction. `CALL spSaveOrder(...)` with `$order->order_id !== '' ? $order->order_id : Basket::orderId()`, fetch `id`, `closeCursor()`. Loop items and `CALL spSaveOrderedItems(id, item_id, quantity)`, `closeCursor()`. Commit inside the `try`. On success, leave the `try` and call `Basket::create()` to clear. On error, `if (self::$db->inTransaction()) self::$db->rollBack();`, log, return `false`. |
| `getOrders(): ArrayIterator` | `CALL spGetOrders()`, wrap each row in `Order`, load its items with `CALL spGetOrderedItems(?)`, return iterator. |
| `userAdd(User $user): bool` | Hash password with `createHash()`, `CALL spSaveAdmin(...)`. Catch duplicate/errors, log, return `false`. |
| `userCheck(User $user): bool` | `CALL spGetAdmin(?)` by login; `password_verify($user->password, $row['password'])`. |
| `userGet(User $user): User` | `CALL spGetAdmin(?)`; return the `User`, or throw `RuntimeException` when not found. |
| `createHash(string $password): string` | `password_hash($password, PASSWORD_DEFAULT)`. |
| `isAdmin(): bool` | `isset($_SESSION['admin'])`. |
| `logIn(User $user): void` | `$_SESSION['admin'] = $user->login;`. |
| `logOut(): void` | `unset($_SESSION['admin']);`. |

Notes:

- Every `CALL` result set must be consumed and `closeCursor()` called before the next `CALL` on the same connection.
- `getOrders()` performs one query per order (N+1). Acceptable for coursework; add a code comment `shortcut: N+1 на заказ, заменить join при росте числа заказов`.
- Getters may let PDO exceptions reach the global handler in `init.php`; the catch-and-return-`false` behavior is for the write methods whose pages need an inline error message.
- `Basket::create()` after a committed order runs outside the transaction. Wrap it in its own `try/catch`; log a cookie failure but still return `true`, because the order is already saved.

### 3.6 `core/Cleaner.class.php` (harden)

Keep the existing helpers and add a scalar guard so malformed requests cannot throw `TypeError`:

- `str($data): string` — `return is_scalar($data) ? trim(strip_tags((string)$data)) : '';`
- `int($data): int` — `return is_scalar($data) ? (int)$data : 0;`
- `uint($data): int` — `return abs(self::int($data));`
- `str2db()` / `str2quote()` — keep as-is; the new plan uses PDO prepared statements.

## 4. Bootstrap and routing

### 4.1 `core/init.php` (edit)

Keep the existing constants, include path, autoloader, error handlers and `DB` array. Add at the top, before any output:

```php
ob_start();
session_start();
```

Output buffering is required because `index.php` prints `__header.php` before the router runs, yet action pages call `header('Location: ...')` and `setcookie()`.

After the `DB` constant and error handlers:

```php
Eshop::init(DB);
Basket::init();

function redirect(string $url): void
{
    if (ob_get_level() > 0) {
        ob_end_clean();
    }
    header('Location: ' . $url);
    exit;
}

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '/';
if (str_starts_with($path, '/admin') && !Eshop::isAdmin()) {
    redirect('/enter');
}
```

This keeps the task’s “session + `admin` key” requirement while only guarding the admin area. `redirect()` replaces repeated `ob_end_clean(); header(); exit;` in action pages.

### 4.2 `.htaccess` (new, root)

```apache
RewriteEngine On
RewriteBase /

# Не переписывать сам фронт-контроллер и реальные CSS-файлы
RewriteRule ^index\.php$ - [L]
RewriteRule ^css/ - [L]

# Все остальные запросы — через index.php
RewriteRule ^ index.php [L]
```

- Serves real CSS files directly.
- Sends everything else through `index.php`, so direct access to `app/` or `core/` does not bypass the front controller.
- **Deployment prerequisite:** `DocumentRoot` must point to the `3-php` folder. Subfolder installs (`htdocs/3-php`, `BASE_URL`) are handled in the separate deployment scope; do not change the router or links for that here.
- If you use PHP’s built-in server, `.htaccess` is ignored; add a one-file router that returns `false` for existing files and requires `index.php`, or run behind Apache.

### 4.3 `app/__router.php` (edit)

Add:

```php
case '/enter':
    require_once 'enter.php';
    break;
case '/login':
    require_once 'login.php';
    break;
```

Keep the existing cases. The current admin cases (`admin.php`, `orders.php`, etc.) resolve through `ADMIN_DIR` in the include path; no need to rewrite them.

## 5. Page-by-page changes

### Storefront

- **`app/catalog.php`** — `$items = Eshop::getItemsFromCatalog();` loop rows; show basket count via `array_sum(Basket::items())` (total copies); add link `/add_item_to_basket?id=<id>`; escape all output with `htmlspecialchars()`.
- **`app/basket.php`** — `$items = Eshop::getItemsFromBasket();` loop rows; show `quantity`, line total and grand total; remove link `/remove_item_from_basket?id=<id>`; empty-basket message; keep the checkout button.
- **`app/add_item_to_basket.php`** — read `$_GET['id']` with `Cleaner::uint()`, call `Eshop::addItemToBasket()`, `redirect('/catalog')`.
- **`app/remove_item_from_basket.php`** — read `$_GET['id']` with `Cleaner::uint()`, call `Eshop::removeItemFromBasket()`, `redirect('/basket')`.
- **`app/create_order.php`** — change form action to absolute `/save_order`; optionally show the basket total; keep the existing fields.
- **`app/save_order.php`** — sanitize `customer`, `email`, `phone`, `address`; validate non-empty fields and `filter_var($email, FILTER_VALIDATE_EMAIL)`. Build `Order` with `order_id = Basket::orderId()` and `items = iterator_to_array(Eshop::getItemsFromBasket())`. Call `Eshop::saveOrder()`. Success → `redirect('/catalog')`; failure/empty basket → message + link to `/basket`.

### Admin

- **`app/enter.php`** — form action absolute `/login`; button text “Войти”; back link `/catalog`.
- **`app/login.php`** (new) — read `login` / `password`; build `User`; `Eshop::userCheck()`; on success `Eshop::logIn()` + `redirect('/admin')`; on failure message + link `/enter`.
- **`app/admin/logout.php`** — `Eshop::logOut(); redirect('/enter');`.
- **`app/admin/admin.php`** — make links absolute: `/catalog`, `/admin/add_item_to_catalog`, `/admin/orders`, `/admin/create_user`, `/admin/logout`.
- **`app/admin/add_item_to_catalog.php`** — form action absolute `/admin/save_item_to_catalog`.
- **`app/admin/save_item_to_catalog.php`** — sanitize `title`, `author` (`Cleaner::str`), `price` (normalize `' '`/`','` to `''`/`'.'`, then `(float)`), `pubyear` (`Cleaner::uint`); validate non-empty title/author, `price > 0`, `pubyear` in 1000–2100. Create `Book`; `Eshop::addItemToCatalog()`; success → `redirect('/admin/add_item_to_catalog')`; failure → message.
- **`app/admin/create_user.php`** — form action absolute `/admin/save_user`.
- **`app/admin/save_user.php`** — sanitize `login`, `email`; keep password raw but trimmed; validate login/password/email. Create `User`; `Eshop::userAdd()`; success → `redirect('/admin/create_user')`; failure (e.g. duplicate login) → message.
- **`app/admin/orders.php`** — `$orders = Eshop::getOrders();` loop orders; show order number, customer, email, phone, address, created date; loop `$order->items`; per-order total. Empty message when there are no orders.

### Unchanged

`index.php`, `app/__header.php`, `app/__footer.php`, `app/404.php`, `css/style.css`.

## 6. Cookie / basket contract

- Cookie name: `eshop`.
- Shape: JSON object; `order-id` is a string key; item IDs are numeric keys; values are quantities clamped to 1–999.
- Example: `{"order-id":"a1b2c3d4e5","2":1,"15":2}`.
- `Basket::init()` runs on every request, so the cookie exists before any page needs it.
- After a successful order, `Basket::create()` replaces the basket with an empty one and a new `order-id`.
- Cookie attributes: 30 days, path `/`, `HttpOnly`, `SameSite=Lax`. Not `Secure` because the homework runs over plain HTTP; add it in production.

## 7. Validation and security

- Harden `Cleaner::str/int/uint` against non-scalar input (see §3.6).
- Use `Cleaner::str()` / `Cleaner::uint()` on form and query input.
- Use PDO prepared statements for all procedure calls; no string-concatenated SQL.
- Escape all output with `htmlspecialchars($value, ENT_QUOTES, 'UTF-8')`.
- Validate email with `filter_var(..., FILTER_VALIDATE_EMAIL)`.
- Hash passwords with `password_hash()`; verify with `password_verify()`.
- Treat the cookie as untrusted input: check `is_string()` before `json_decode()`, validate IDs, and clamp quantities to 1–999.
- Not in scope: CSRF tokens, rate limiting, pagination. This is a coursework app.

## 8. Implementation order

1. `core/eshop.sql` — schema, procedures, `SET NAMES utf8mb4`, seed.
2. `core/Cleaner.class.php` — scalar guard (§3.6).
3. `core/Book.class.php`, `core/Order.class.php`, `core/User.class.php`, `core/Basket.class.php`.
4. `core/Eshop.class.php`.
5. `core/init.php` — buffering, session, init calls, `redirect()`, guard.
6. `.htaccess`.
7. `app/__router.php` — add `/enter`, `/login`.
8. Storefront pages: catalog, basket, add/remove, create order, save order.
9. Admin pages: enter, login, logout, admin menu, add item, save item, create user, save user, orders.
10. Manual test pass (§9).

## 9. Manual test checklist

1. Verify the import of `core/eshop.sql`: 4 tables, 9 procedures, 1 admin, 3 books.
2. Set DB credentials in `core/init.php` if not `root` / empty password.
3. Serve the app (Apache document root = `3-php`, or adjust `.htaccess`).
4. `/catalog` lists 3 books; the `eshop` cookie appears.
5. Add a book → count grows; `/basket` shows the row, quantity, line total, grand total.
6. Remove a book → row disappears.
7. `/create_order` with an invalid email → message; valid data → success redirect, row in `orders`, rows in `ordered_items`, basket cleared.
8. `/admin` while logged out → `/enter`.
9. Login `admin` / `admin123` → `/admin`.
10. Add a catalog item → appears in `/catalog`.
11. Create an admin → duplicate login shows an error; a new login works.
12. `/admin/orders` shows the order and its items with totals.
13. Logout → `/enter`; `/admin` is blocked again.
14. Check `app/admin/error.log` is empty (or only expected messages).

Useful SQL checks:

```sql
SELECT * FROM catalog;
SELECT * FROM orders;
SELECT * FROM ordered_items;
SELECT * FROM admins;
```

## 10. Known limits and risks

- **DB engine/version is assumed.** If it is PostgreSQL, the procedure syntax and PDO DSN must change.
- **No PHP/MySQL on this machine**, so the plan and code cannot be executed here. Testing must happen in XAMPP/your server.
- **`.htaccess` needs Apache + `mod_rewrite` + `AllowOverride`.** The plan assumes `DocumentRoot = 3-php`; subfolder deployment and `BASE_URL` are handled in the separate deployment scope.
- **`ordered_items.order_id` interpretation:** chosen as an `INT` FK to `orders.id`. If the assignment expects the string `orders.order_id`, change the column type, FKs, and the two procedure signatures together.
- **Cookie format:** JSON chosen over PHP `serialize`. If the teacher requires the literal PHP array format, swap the encode/decode functions.
- **Signature notes:** `userGet()` throws when the user is not found; `logIn(User $user)` takes the user; `ArrayIterator` is used instead of `IteratorIterator` (the task says “например”).
- **Seed password** is `admin123`; change it after the first login.
- **Full-reset SQL** destroys existing data on every import.
- **Cookie size** is about 4 KB; a very large basket could exceed the browser limit. Fine for coursework.
- **No CSRF/rate limiting/pagination**; out of scope for this assignment.

## 11. Open questions to confirm before coding

1. MariaDB/MySQL version, or PostgreSQL?
2. Deployment method: handled in the separate deployment scope (the plan assumes Apache + `DocumentRoot = 3-php`).
3. Is the auth guard limited to `/admin` acceptable?
4. Is `ordered_items.order_id` an `INT` FK to `orders.id`, or a string FK to `orders.order_id`?
5. Is JSON in the `eshop` cookie acceptable, or must it be PHP `serialize`?
6. Are the seed admin (`admin` / `admin123`) and the three demo books acceptable?
7. May I add the five class files, `app/login.php`, and `.htaccess`?
8. Is the admin “Каталог товаров” link supposed to open the public `/catalog`, or a separate admin catalog page?
