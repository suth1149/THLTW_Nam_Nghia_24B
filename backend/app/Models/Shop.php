<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Shop extends Model
{
    protected $fillable = [
        'user_id', 
        'name', 
        'slug', 
        'logo', 
        'banner', 
        'description', 
        'rating_avg', 
        'status'
    ];
}