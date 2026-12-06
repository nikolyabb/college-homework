<?php
/*
    Корзина покупателя.
    Хранится в куке eshop в виде JSON:
    {"order-id":"a1b2c3d4e5","2":1,"15":2}
*/
class Basket{
    private const COOKIE = 'eshop';
    private const LIFETIME = 60 * 60 * 24 * 30;
    private const MAX_QTY = 999;

    private static array $basket = [];

    public static function init(): void{
        if (!self::read()) {
            self::create();
        }
    }

    public static function create(): void{
        self::$basket = ['order-id' => bin2hex(random_bytes(5))];
        self::save();
    }

    public static function read(): bool{
        if (!isset($_COOKIE[self::COOKIE]) || !is_string($_COOKIE[self::COOKIE])) {
            return false;
        }

        $data = json_decode($_COOKIE[self::COOKIE], true);
        if (!is_array($data)) {
            return false;
        }

        $orderId = $data['order-id'] ?? '';
        if (!is_string($orderId) || !preg_match('/^[A-Za-z0-9]{10}$/', $orderId)) {
            return false;
        }

        $basket = ['order-id' => $orderId];
        foreach ($data as $key => $qty) {
            if ($key === 'order-id') {
                continue;
            }
            if (!is_scalar($qty)) {
                continue;
            }
            $id = (int) $key;
            $quantity = (int) $qty;
            if ($id > 0 && $quantity > 0) {
                $basket[$id] = min($quantity, self::MAX_QTY);
            }
        }

        self::$basket = $basket;
        self::save();
        return true;
    }

    public static function save(): void{
        $value = json_encode(self::$basket);
        if ($value === false) {
            return;
        }
        setcookie(self::COOKIE, $value, [
            'expires' => time() + self::LIFETIME,
            'path' => '/',
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }

    public static function add(int $id, int $qty = 1): void{
        if ($id <= 0 || $qty <= 0) {
            return;
        }
        self::$basket[$id] = min((self::$basket[$id] ?? 0) + $qty, self::MAX_QTY);
        self::save();
    }

    public static function remove(int $id): void{
        unset(self::$basket[$id]);
        self::save();
    }

    public static function items(): array{
        $items = self::$basket;
        unset($items['order-id']);
        return $items;
    }

    public static function orderId(): string{
        return (string) (self::$basket['order-id'] ?? '');
    }
}
