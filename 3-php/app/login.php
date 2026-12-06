<?php
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    redirect('/enter');
}

$login = Cleaner::str($_POST['login'] ?? '');
$password = trim((string) ($_POST['password'] ?? ''));

if ($login === '' || $password === '') {
    echo '<p>Введите логин и пароль. <a href="/enter">Вернуться</a></p>';
    return;
}

$user = new User([
    'login' => $login,
    'password' => $password,
]);

if (Eshop::userCheck($user)) {
    Eshop::logIn($user);
    redirect('/admin');
}

echo '<p>Неверный логин или пароль. <a href="/enter">Вернуться</a></p>';
