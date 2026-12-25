<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;

class User extends Authenticatable
{
    protected $hidden = ['password', 'remember_token'];

    public function owner(): bool
    {
        return $this->role === 'owner';
    }

    public function cashier(): bool
    {
        return $this->role === 'cashier';
    }

    public function branch(int $id): int
    {
        abort_unless($this->owner() || $this->branch_id === $id, 403, 'Akses cabang ditolak.');

        return $id;
    }
}
