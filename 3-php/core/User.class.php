<?php
/*
    Пользователь админки.
    password хранит открытый пароль при входе/регистрации
    и хеш после выборки из базы.
*/
class User{
    public int $id = 0;
    public string $login = '';
    public string $password = '';
    public string $email = '';
    public string $created = '';

    public function __construct(array $data = []){
        $this->id = (int) ($data['id'] ?? 0);
        $this->login = (string) ($data['login'] ?? '');
        $this->password = (string) ($data['password'] ?? '');
        $this->email = (string) ($data['email'] ?? '');
        $this->created = (string) ($data['created'] ?? '');
    }
}
