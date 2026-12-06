<?php
$items = Eshop::getItemsFromCatalog();
$basketCount = array_sum(Basket::items());
$e = function ($value): string {
    return htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8');
};
?>
<h1>Каталог товаров</h1>
<p class='admin'><a href='/admin'>админка</a></p>
<p>Товаров в <a href='/basket'>корзине</a>: <?= $basketCount ?></p>
<table>
<tr>
	<th>Название</th>
	<th>Автор</th>
	<th>Год издания</th>
	<th>Цена, руб.</th>
	<th>В корзину</th>
</tr>
<?php if (count($items) === 0): ?>
<tr>
	<td colspan='5'>Каталог пуст.</td>
</tr>
<?php else: ?>
<?php foreach ($items as $book): ?>
<tr>
	<td><?= $e($book->title) ?></td>
	<td><?= $e($book->author) ?></td>
	<td><?= $book->pubyear ?></td>
	<td><?= number_format($book->price, 2, ',', ' ') ?></td>
	<td><a href='/add_item_to_basket?id=<?= $book->id ?>'>В корзину</a></td>
</tr>
<?php endforeach; ?>
<?php endif; ?>
</table>
