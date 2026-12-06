<?php
$login = Cleaner::str($_POST['login'] ?? '');
$password = trim((string) ($_POST['password'] ?? ''));
$email = Cleaner::str($_POST['email'] ?? '');

if ($login === '' || $password === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    echo '<p>Проверьте логин, пароль и email. <a href="/admin/create_user">Вернуться</a></p>';
    return;
}

$user = new User([
    'login' => $login,
    'password' => $password,
    'email' => $email,
]);

if (Eshop::userAdd($user)) {
    redirect('/admin/create_user');
}

echo '<p>Не удалось добавить пользователя (возможно, логин уже занят). <a href="/admin/create_user">Вернуться</a></p>';
