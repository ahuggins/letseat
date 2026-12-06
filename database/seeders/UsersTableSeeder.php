<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class UsersTableSeeder extends Seeder
{
    /**
     * Seed a local dev user with a fixed id, for local development only.
     */
    public function run(): void
    {
        DB::table('users')->where('id', 1)->delete();

        DB::table('users')->insert([
            'id' => 1,
            'name' => 'Andrew Huggins',
            'email' => 'andrewhuggins@gmail.com',
            'email_verified_at' => now(),
            'password' => Hash::make('password'),
            'remember_token' => Str::random(10),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
