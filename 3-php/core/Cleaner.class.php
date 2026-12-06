<?php
/*
    Очистка входных данных.
    Нескалярные значения (например, массивы из $_POST) заменяются
    безопасными значениями по умолчанию.
*/
class Cleaner{
    static function int($data): int{
        return is_scalar($data) ? (int) $data : 0;
    }
    static function uint($data): int{
        return abs(self::int($data));
    }
    static function str($data): string{
        return is_scalar($data) ? trim(strip_tags((string) $data)) : '';
    }
    static function str2db($data, PDO $db): string{
        return $db->quote(self::str($data));
    }
    static function str2quote($data, PDO $db): string{
        return $db->quote(is_scalar($data) ? (string) $data : '');
    }
}
