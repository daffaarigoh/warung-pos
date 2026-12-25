<?php

namespace App;

use App\Http\Reports;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ExportSales implements ShouldQueue
{
    use Queueable;

    public function __construct(public int $id, public array $filters) {}

    public function handle(): void
    {
        $stream = fopen('php://temp', 'w+');
        fputcsv($stream, ['ID', 'Waktu', 'Cabang', 'Metode', 'Penjualan', 'Laba kotor', 'Perlu diperiksa'], escape: '');
        $rows = Reports::sales(...$this->filters)->join('branches as b', 's.branch_id', 'b.id')->orderBy('s.id')->select('s.uuid', 's.sold_at', 'b.name', 's.method', 's.total', 's.profit', 's.needs_review')->cursor();
        foreach ($rows as $row) {
            if (preg_match('/^[=+@-]/', $row->name)) {
                $row->name = "'".$row->name;
            }
            fputcsv($stream, (array) $row, escape: '');
        }
        rewind($stream);
        if (! Storage::disk('local')->put("sales-$this->id.csv", $stream)) {
            throw new \RuntimeException('Gagal menyimpan CSV.');
        }
        fclose($stream);
        DB::table('exports')->where('id', $this->id)->update(['status' => 'ready']);
    }

    public function failed(?\Throwable $e): void
    {
        DB::table('exports')->where('id', $this->id)->update(['status' => 'failed']);
    }
}
