<?php

namespace App;

/** Checks the text inside a QRIS code. The last four characters are a CRC-16 of everything before them. */
class Qris
{
    public static function valid(string $text): bool
    {
        return preg_match('/^000201[\x20-\x7e]{20,}6304[0-9A-F]{4}$/', $text) === 1
            && str_contains($text, '5802ID')
            && self::checksum(substr($text, 0, -4)) === substr($text, -4);
    }

    public static function checksum(string $text): string
    {
        $crc = 0xFFFF;
        foreach (str_split($text) as $char) {
            $crc ^= ord($char) << 8;
            for ($i = 0; $i < 8; $i++) {
                $crc = $crc & 0x8000 ? (($crc << 1) ^ 0x1021) & 0xFFFF : ($crc << 1) & 0xFFFF;
            }
        }

        return strtoupper(str_pad(dechex($crc), 4, '0', STR_PAD_LEFT));
    }
}
