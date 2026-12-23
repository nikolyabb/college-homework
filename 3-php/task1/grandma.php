<?php
echo "ЧЕГО СКАЗАТЬ-ТО ХОТЕЛ, МИЛОК?!\n";

$goodbyes = 0;

while (($line = fgets(STDIN)) !== false) {
    $line = trim($line);

    if (mb_strtoupper($line, 'UTF-8') === 'ПОКА!') {
        $goodbyes++;
        if ($goodbyes === 3) {
            echo "ДО СВИДАНИЯ, МИЛЫЙ!\n";
            break;
        }
    } else {
        $goodbyes = 0;
    }

    if (str_ends_with($line, '!')) {
        echo 'НЕТ, НИ РАЗУ С ' . random_int(1930, 1950) . " ГОДА!\n";
    } else {
        echo "АСЬ?! ГОВОРИ ГРОМЧЕ, ВНУЧЕК!\n";
    }
}
