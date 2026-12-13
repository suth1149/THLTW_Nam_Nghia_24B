<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class BrandRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $id = $this->route('id');

        $source = $this->filled('slug')
            ? $this->input('slug')
            : (! $id ? $this->input('name') : null);

        if (is_string($source) && $source !== '') {
            $this->merge(['slug' => Str::slug($source)]);
        }
    }

    public function rules(): array
    {
        $id = $this->route('id');

        return [
            'name' => ['required', 'string', 'max:150'],
            'slug' => ['required', 'string', 'max:170', Rule::unique('brands', 'slug')->ignore($id)],
            'status' => ['sometimes', Rule::in(['active', 'hidden'])],
            'logo' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Tên thương hiệu không được để trống.',
            'name.max'      => 'Tên thương hiệu tối đa 150 ký tự.',
            'slug.required' => 'Slug không được để trống.',
            'slug.unique'   => 'Slug đã tồn tại.',
            'slug.max'      => 'Slug tối đa 170 ký tự.',
        ];
    }
}