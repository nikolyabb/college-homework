-- eshop — учебный интернет-магазин
-- Импорт:
--   mysql -u root -p < core/eshop.sql
--   или phpMyAdmin: Импорт -> выбрать файл -> Вперёд
-- ВНИМАНИЕ: скрипт удаляет и заново создаёт базу eshop.
-- Если база уже создана и в ней есть данные, сначала сделайте резервную копию.
-- Если импорт идёт от ds_admin без глобального CREATE, удалите DROP/CREATE DATABASE
-- и оставьте только USE eshop;

DROP DATABASE IF EXISTS eshop;
CREATE DATABASE eshop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE eshop;
-- Явно задаём кодировку соединения для русских данных
SET NAMES utf8mb4;

CREATE TABLE catalog (
    id       INT UNSIGNED      NOT NULL AUTO_INCREMENT,
    title    VARCHAR(255)      NOT NULL,
    author   VARCHAR(255)      NOT NULL,
    price    DECIMAL(10, 2)    NOT NULL,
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

-- admin / admin123 — смените пароль после первого входа
INSERT INTO admins (login, password, email) VALUES
('admin',
 '$2y$10$Nz/xgsCZDpVWpuZ0pRtMZ.DMk6uutnuAeqEraTIazelF42RX08nAW',
 'admin@example.com');

INSERT INTO catalog (title, author, price, pubyear) VALUES
('Мастер и Маргарита',       'Михаил Булгаков',    650.00, 2020),
('Преступление и наказание', 'Фёдор Достоевский',  550.00, 2019),
('Война и мир',              'Лев Толстой',        890.00, 2018);
