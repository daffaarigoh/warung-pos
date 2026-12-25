<?php

namespace App\Http;

use App\ExportSales;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class Reports
{
    private function filters(Request $r): array
    {
        abort_unless($r->user()->owner(), 403);
        $d = $r->validate(['branch_id' => 'nullable|integer|exists:branches,id', 'days' => 'required|integer|in:7,14,30,60']);

        return [(int) ($d['branch_id'] ?? 0), (int) $d['days'], now()->toDateString()];
    }

    public static function sales(int $branch, int $days, string $end)
    {
        return DB::table('sales as s')->when($branch, fn ($q) => $q->where('s.branch_id', $branch))
            ->whereBetween('sold_at', [Carbon::parse($end)->subDays($days - 1)->startOfDay(), Carbon::parse($end)->endOfDay()]);
    }

    public function show(Request $r)
    {
        [$branch,$days,$end] = $this->filters($r);
        $sales = self::sales($branch, $days, $end);
        $metrics = 'coalesce(sum(total),0) as revenue,coalesce(sum(profit),0) as profit,count(*) as orders';
        $stocks = DB::table('branch_products as bp')->join('products as p', 'p.id', 'bp.product_id')->join('branches as b', 'b.id', 'bp.branch_id')->where('bp.active', 1)->when($branch, fn ($q) => $q->where('bp.branch_id', $branch));

        return [
            'current' => (clone $sales)->selectRaw($metrics)->first(),
            'previous' => self::sales($branch, $days, now()->subDays($days)->toDateString())->selectRaw($metrics)->first(),
            'chart' => (clone $sales)->selectRaw("date(sold_at) as day, $metrics")->groupBy('day')->orderBy('day')->get(),
            'branches' => (clone $sales)->join('branches as b', 'b.id', 's.branch_id')->selectRaw("b.name, $metrics")->groupBy('b.name')->get(),
            'best' => (clone $sales)->join('sale_items as i', 'i.sale_id', 's.id')->join('products as p', 'p.id', 'i.product_id')->selectRaw('p.id,p.name,sum(i.qty) as units,sum(i.price*i.qty) as amount')->groupBy('p.id', 'p.name')->orderByDesc('units')->limit(6)->get(),
            'recent' => (clone $sales)->join('branches as b', 'b.id', 's.branch_id')->select('s.id', 's.uuid', 's.sold_at', 's.total', 's.method', 's.needs_review', 'b.name')->orderByDesc('s.id')->limit(10)->get(),
            'stocks' => $stocks->select('p.name', 'bp.stock', 'bp.minimum', 'b.name as branch', 'p.id')->orderBy('bp.stock')->get(),
            'reviews' => (clone $sales)->where('needs_review', true)->count(), 'end' => $end,
        ];
    }

    public function export(Request $r)
    {
        $filters = $this->filters($r);
        $id = DB::table('exports')->insertGetId(['user_id' => $r->user()->id]);
        ExportSales::dispatch($id, $filters);

        return ['id' => $id];
    }

    public function download(Request $r, int $id)
    {
        abort_unless($r->user()->owner(), 403);
        $row = DB::table('exports')->where('user_id', $r->user()->id)->find($id);
        abort_unless($row, 404);
        if ($row->status !== 'ready' || ! $r->boolean('file')) {
            return ['status' => $row->status];
        }

        return Storage::disk('local')->download("sales-$id.csv", "penjualan-$id.csv");
    }
}
