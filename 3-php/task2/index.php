<?php
session_start();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $expected = $_SESSION['captcha'] ?? '';
    $result = $expected !== '' && strcasecmp(trim($_POST['code'] ?? ''), $expected) === 0;
    unset($_SESSION['captcha']);
}
?>
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<title>CAPTCHA</title>
<form method="post">
    <p><img src="captcha.php?<?= time() ?>" alt="captcha"></p>
    <p><input name="code" autocomplete="off" required></p>
    <p><button>Проверить</button></p>
</form>
<?php if (isset($result)): ?>
    <p><?= $result ? 'Верно' : 'Неверно' ?></p>
<?php endif; ?>
