<?php
$orders = iterator_to_array(Eshop::getOrders());
$e = function ($value): string {
    return htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8');
};
?>
<h1>Поступившие заказы:</h1>
<a href='/admin'>Назад в админку</a>
<hr>
<?php if (!$orders): ?>
<p>Заказов пока нет.</p>
<?php else: ?>
<?php foreach ($orders as $order): ?>
<h2>Заказ номер: <?= $e($order->order_id) ?></h2>
<p><b>Заказчик</b>: <?= $e($order->customer) ?></p>
<p><b>Email</b>: <?= $e($order->email) ?></p>
<p><b>Телефон</b>: <?= $e($order->phone) ?></p>
<p><b>Адрес доставки</b>: <?= $e($order->address) ?></p>
<p><b>Дата размещения заказа</b>: <?= $e($order->created) ?></p>

<h3>Купленные товары:</h3>
<table>
<tr>
	<th>N п/п</th>
	<th>Название</th>
	<th>Автор</th>
	<th>Год издания</th>
	<th>Цена, руб.</th>
	<th>Количество</th>
</tr>
<?php $total = 0; $n = 0; foreach ($order->items as $book): $n++; $line = $book->price * $book->quantity; $total += $line; ?>
<tr>
	<td><?= $n ?></td>
	<td><?= $e($book->title) ?></td>
	<td><?= $e($book->author) ?></td>
	<td><?= $book->pubyear ?></td>
	<td><?= number_format($book->price, 2, ',', ' ') ?></td>
	<td><?= $book->quantity ?></td>
</tr>
<?php endforeach; ?>
</table>
<p>Всего товаров в заказе на сумму: <?= number_format($total, 2, ',', ' ') ?> руб.</p>
<hr>
<?php endforeach; ?>
<?php endif; ?>
