<?php
$title = Cleaner::str($_POST['title'] ?? '');
$author = Cleaner::str($_POST['author'] ?? '');
$priceRaw = Cleaner::str($_POST['price'] ?? '');
$price = (float) str_replace([' ', ','], ['', '.'], $priceRaw);
$pubyear = Cleaner::uint($_POST['pubyear'] ?? 0);

if ($title === '' || $author === '' || $price <= 0 || $pubyear < 1000 || $pubyear > 2100) {
    echo '<p>Проверьте название, автора, цену и год издания. <a href="/admin/add_item_to_catalog">Вернуться</a></p>';
    return;
}

$book = new Book([
    'title' => $title,
    'author' => $author,
    'price' => $price,
    'pubyear' => $pubyear,
]);

if (Eshop::addItemToCatalog($book)) {
    redirect('/admin/add_item_to_catalog');
}

echo '<p>Не удалось добавить товар. <a href="/admin/add_item_to_catalog">Вернуться</a></p>';
