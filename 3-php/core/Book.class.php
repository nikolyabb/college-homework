<?php
/*
    Товар каталога.
    quantity используется в корзине и в позициях заказа.
*/
class Book{
    public int $id = 0;
    public string $title = '';
    public string $author = '';
    public float $price = 0.0;
    public int $pubyear = 0;
    public int $quantity = 1;

    public function __construct(array $data = []){
        $this->id = (int) ($data['id'] ?? 0);
        $this->title = (string) ($data['title'] ?? '');
        $this->author = (string) ($data['author'] ?? '');
        $this->price = (float) ($data['price'] ?? 0);
        $this->pubyear = (int) ($data['pubyear'] ?? 0);
        $this->quantity = (int) ($data['quantity'] ?? 1);
    }
}
