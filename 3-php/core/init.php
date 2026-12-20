<?php
ob_start();
session_start();

const CORE_DIR = 'core/';
const APP_DIR = 'app/';
const ADMIN_DIR = APP_DIR . 'admin/';

/* 
    ////////////////////////////////////
    ////// ЭТОТ БЛОК ДЛЯ ОТЛАДКИ //////
    ///////////////////////////////////
*/
set_include_path(get_include_path() . PATH_SEPARATOR . CORE_DIR . PATH_SEPARATOR . APP_DIR . PATH_SEPARATOR . ADMIN_DIR);
spl_autoload_extensions('.class.php');
spl_autoload_register();

const ERROR_LOG = ADMIN_DIR . 'error.log';
const ERROR_MSG = 'Срочно обратитесь к администратору! admin@email.info';
function errors_log($msg, $file, $line){
    $dt = date('d-m-Y H:i:s');
    $message = "$dt - $msg in $file:$line\n";
    error_log($message, 3, ERROR_LOG);
    echo ERROR_MSG;
}
function error_handler($no, $msg, $file, $line) {
    errors_log($msg, $file, $line);
}
set_error_handler('error_handler');
function exception_handler($e) {
    errors_log($e->getMessage(), $e->getFile(), $e->getLine());
}
set_exception_handler('exception_handler');
/* 
    //////////////////////////////////////////////////////////////
    /////////////////////////////////////////////////////////////
    /////////////////////////////////////////////////////////////
*/
/*
    Настройки подключения к БД.
    Переопределяются переменными окружения ESHOP_DB_*.
*/
define('DB', [
    'HOST' => getenv('ESHOP_DB_HOST') ?: 'localhost',
    'USER' => getenv('ESHOP_DB_USER') ?: 'root',
    'PASS' => getenv('ESHOP_DB_PASS') ?: '',
    'NAME' => getenv('ESHOP_DB_NAME') ?: 'eshop',
]);

Eshop::init(DB);
Basket::init();

function redirect(string $url): void{
    if (ob_get_level() > 0) {
        ob_end_clean();
    }
    header('Location: ' . $url);
    exit;
}

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/';
if (str_starts_with($path, '/admin') && !Eshop::isAdmin()) {
    redirect('/enter');
}
