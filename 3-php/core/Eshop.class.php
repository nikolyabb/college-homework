<?php
class Eshop{
    /*
        Здесь происходит всё самое интересное
    */
    private static ?PDO $db = null;

    public static function init(array $config): void{
        $dsn = "mysql:host={$config['HOST']};dbname={$config['NAME']};charset=utf8mb4";
        self::$db = new PDO($dsn, $config['USER'], $config['PASS'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    }

    private static function db(): PDO{
        if (self::$db === null) {
            throw new RuntimeException('База данных не инициализирована');
        }
        return self::$db;
    }

    private static function logError(Throwable $e): void{
        $message = date('d-m-Y H:i:s') . ' - ' . $e->getMessage() . "\n";
        if (defined('ERROR_LOG')) {
            error_log($message, 3, ERROR_LOG);
        } else {
            error_log($message);
        }
    }

    public static function addItemToCatalog(Book $book): bool{
        try {
            $stmt = self::db()->prepare('CALL spAddItemToCatalog(?, ?, ?, ?)');
            $stmt->execute([$book->title, $book->author, $book->price, $book->pubyear]);
            $stmt->closeCursor();
            return true;
        } catch (Throwable $e) {
            self::logError($e);
            return false;
        }
    }

    public static function getItemsFromCatalog(): ArrayIterator{
        $stmt = self::db()->prepare('CALL spGetCatalog()');
        $stmt->execute();

        $books = [];
        foreach ($stmt->fetchAll() as $row) {
            $books[] = new Book($row);
        }
        $stmt->closeCursor();

        return new ArrayIterator($books);
    }

    public static function addItemToBasket(int $id): void{
        Basket::add($id);
    }

    public static function removeItemFromBasket(int $id): void{
        Basket::remove($id);
    }

    public static function getItemsFromBasket(): ArrayIterator{
        $quantities = Basket::items();
        if (!$quantities) {
            return new ArrayIterator([]);
        }

        $ids = implode(',', array_keys($quantities));
        $stmt = self::db()->prepare('CALL spGetItemsForBasket(?)');
        $stmt->execute([$ids]);

        $books = [];
        foreach ($stmt->fetchAll() as $row) {
            $book = new Book($row);
            $book->quantity = (int) ($quantities[$book->id] ?? 0);
            $books[] = $book;
        }
        $stmt->closeCursor();

        return new ArrayIterator($books);
    }

    public static function saveOrder(Order $order): bool{
        if (!$order->items) {
            return false;
        }
        if ($order->customer === '' || $order->email === '' || $order->phone === '' || $order->address === '') {
            return false;
        }

        $orderId = $order->order_id !== '' ? $order->order_id : Basket::orderId();
        if ($orderId === '') {
            return false;
        }

        $db = self::db();
        try {
            $db->beginTransaction();

            $stmt = $db->prepare('CALL spSaveOrder(?, ?, ?, ?, ?)');
            $stmt->execute([$orderId, $order->customer, $order->email, $order->phone, $order->address]);
            $row = $stmt->fetch();
            $stmt->closeCursor();
            if (!$row || empty($row['id'])) {
                throw new RuntimeException('Не удалось получить id заказа');
            }

            $order->id = (int) $row['id'];
            $order->order_id = $orderId;

            $itemStmt = $db->prepare('CALL spSaveOrderedItems(?, ?, ?)');
            foreach ($order->items as $item) {
                $itemStmt->execute([$order->id, $item->id, $item->quantity]);
                $itemStmt->closeCursor();
            }

            $db->commit();
        } catch (Throwable $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            self::logError($e);
            return false;
        }

        // Заказ уже сохранён; ошибка очистки куки не должна отменять заказ.
        try {
            Basket::create();
        } catch (Throwable $e) {
            self::logError($e);
        }

        return true;
    }

    public static function getOrders(): ArrayIterator{
        $stmt = self::db()->prepare('CALL spGetOrders()');
        $stmt->execute();
        $rows = $stmt->fetchAll();
        $stmt->closeCursor();

        $orders = [];
        if (!$rows) {
            return new ArrayIterator($orders);
        }

        $itemStmt = self::db()->prepare('CALL spGetOrderedItems(?)');
        foreach ($rows as $row) {
            $order = new Order($row);
            $itemStmt->execute([$order->id]);

            $items = [];
            foreach ($itemStmt->fetchAll() as $itemRow) {
                $items[] = new Book($itemRow);
            }
            $itemStmt->closeCursor();

            $order->items = $items;
            $orders[] = $order;
        }

        return new ArrayIterator($orders);
    }

    public static function userAdd(User $user): bool{
        if ($user->login === '' || $user->password === '' || $user->email === '') {
            return false;
        }

        try {
            $stmt = self::db()->prepare('CALL spSaveAdmin(?, ?, ?)');
            $stmt->execute([$user->login, self::createHash($user->password), $user->email]);
            $stmt->closeCursor();
            return true;
        } catch (Throwable $e) {
            self::logError($e);
            return false;
        }
    }

    public static function userCheck(User $user): bool{
        try {
            $stmt = self::db()->prepare('CALL spGetAdmin(?)');
            $stmt->execute([$user->login]);
            $row = $stmt->fetch();
            $stmt->closeCursor();

            return $row && password_verify($user->password, $row['password']);
        } catch (Throwable $e) {
            self::logError($e);
            return false;
        }
    }

    public static function userGet(User $user): User{
        $stmt = self::db()->prepare('CALL spGetAdmin(?)');
        $stmt->execute([$user->login]);
        $row = $stmt->fetch();
        $stmt->closeCursor();

        if (!$row) {
            throw new RuntimeException('Пользователь не найден');
        }

        return new User($row);
    }

    public static function createHash(string $password): string{
        return password_hash($password, PASSWORD_DEFAULT);
    }

    public static function isAdmin(): bool{
        return isset($_SESSION['admin']);
    }

    public static function logIn(User $user): void{
        $_SESSION['admin'] = $user->login;
    }

    public static function logOut(): void{
        unset($_SESSION['admin']);
    }
}
