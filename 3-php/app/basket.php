<?php
$items = iterator_to_array(Eshop::getItemsFromBasket());
$total = 0;
$e = function ($value): string {
    return htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8');
};
?>
<p>Вернуться в <a href='/catalog'>каталог</a></p>
<h1>Ваша корзина</h1>
<?php if (!$items): ?>
<p>Корзина пуста.</p>
<?php else: ?>
<table>
<tr>
	<th>N п/п</th>
	<th>Название</th>
	<th>Автор</th>
	<th>Год издания</th>
	<th>Цена, руб.</th>
	<th>Количество</th>
	<th>Удалить</th>
</tr>
<?php $n = 0; foreach ($items as $book): $n++; $line = $book->price * $book->quantity; $total += $line; ?>
<tr>
	<td><?= $n ?></td>
	<td><?= $e($book->title) ?></td>
	<td><?= $e($book->author) ?></td>
	<td><?= $book->pubyear ?></td>
	<td><?= number_format($book->price, 2, ',', ' ') ?></td>
	<td><?= $book->quantity ?></td>
	<td><a href='/remove_item_from_basket?id=<?= $book->id ?>'>Удалить</a></td>
</tr>
<?php endforeach; ?>
</table>

<p>Всего товаров в корзине на сумму: <?= number_format($total, 2, ',', ' ') ?> руб.</p>
<?php endif; ?>

<div style="text-align:center">
	<input type="button" value="Оформить заказ!"
                      onclick="location.href='/create_order'" />
</div>
