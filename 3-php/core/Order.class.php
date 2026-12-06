<?php
/*
    Заказ покупателя.
    order_id — публичный строковый номер, id — числовой первичный ключ.
*/
class Order{
    public int $id = 0;
    public string $order_id = '';
    public string $customer = '';
    public string $email = '';
    public string $phone = '';
    public string $address = '';
    public string $created = '';
    /** @var Book[] */
    public array $items = [];

    public function __construct(array $data = []){
        $this->id = (int) ($data['id'] ?? 0);
        $this->order_id = (string) ($data['order_id'] ?? '');
        $this->customer = (string) ($data['customer'] ?? '');
        $this->email = (string) ($data['email'] ?? '');
        $this->phone = (string) ($data['phone'] ?? '');
        $this->address = (string) ($data['address'] ?? '');
        $this->created = (string) ($data['created'] ?? '');
        $this->items = is_array($data['items'] ?? null) ? $data['items'] : [];
    }
}
