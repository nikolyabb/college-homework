<?php
$customer = Cleaner::str($_POST['customer'] ?? '');
$email = Cleaner::str($_POST['email'] ?? '');
$phone = Cleaner::str($_POST['phone'] ?? '');
$address = Cleaner::str($_POST['address'] ?? '');

if ($customer === '' || $phone === '' || $address === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    echo '<p>Заполните все поля корректно. <a href="/create_order">Вернуться к форме</a></p>';
    return;
}

$order = new Order([
    'order_id' => Basket::orderId(),
    'customer' => $customer,
    'email' => $email,
    'phone' => $phone,
    'address' => $address,
    'items' => iterator_to_array(Eshop::getItemsFromBasket()),
]);

if (Eshop::saveOrder($order)) {
    redirect('/catalog');
}

echo '<p>Не удалось сохранить заказ. <a href="/basket">Вернуться в корзину</a></p>';
