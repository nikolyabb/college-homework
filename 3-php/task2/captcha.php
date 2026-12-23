<?php
session_start();

$alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
$code = '';
for ($i = 0; $i < 5; $i++) {
    $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
}
$_SESSION['captcha'] = $code;

$image = imagecreatefromjpeg(__DIR__ . '/noise.jpg');
$font = __DIR__ . '/DejaVuSans-Bold.ttf';

for ($i = 0; $i < 5; $i++) {
    $color = imagecolorallocate($image, random_int(0, 90), random_int(0, 90), random_int(0, 90));
    imagettftext($image, random_int(18, 30), random_int(-10, 10), 10 + $i * 40, 32, $color, $font, $code[$i]);
}

header('Content-Type: image/jpeg');
header('Cache-Control: no-store');
imagejpeg($image, null, 90);
imagedestroy($image);
