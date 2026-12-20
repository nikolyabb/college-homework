<?php
/*
    Роутер для встроенного PHP-сервера (php -S).
    Статические файлы отдаются как есть, остальное - во фронт-контроллер.
*/
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/';
$file = realpath(__DIR__ . $path);
if ($file !== false && is_file($file) && str_starts_with($file, __DIR__ . DIRECTORY_SEPARATOR)) {
    return false;
}
require __DIR__ . '/index.php';
