<?php

namespace App\Http\Requests;

use App\Models\Category;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CategoryRequest extends FormRequest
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

        $parentRules = [
            'nullable',
            'integer',
            Rule::exists('categories', 'id')->whereNull('deleted_at'),
        ];

        if ($id) {
            $parentRules[] = Rule::notIn([$id]);
        }

        return [
            'parent_id' => $parentRules,
            'name'      => ['required', 'string', 'max:150'],
            'slug'      => ['required', 'string', 'max:170', Rule::unique('categories', 'slug')->ignore($id)],
            'status' => ['sometimes', Rule::in(['active', 'hidden'])],
            'icon'      => ['nullable', 'string', 'max:255'],
        ];
    }

    public function withValidator($validator): void
    {
        $validator->after(function ($validator): void {
            $id = $this->route('id');
            $parentId = $this->input('parent_id');

            if (! $id || ! $parentId) {
                return;
            }

            $descendantIds = Category::query()
                ->withTrashed()
                ->whereKey($parentId)
                ->first()
                ?->descendants()
                ->pluck('id')
                ->all() ?? [];

            if (in_array((int) $id, $descendantIds, true)) {
                $validator->errors()->add('parent_id', 'Danh mục không thể đặt con cháu của chính nó làm danh mục cha.');
            }
        });
    }

    public function messages(): array
    {
        return [
            'parent_id.exists' => 'Danh mục cha không tồn tại.',
            'parent_id.not_in' => 'Danh mục không thể là cha của chính nó.',
            'name.required'    => 'Tên danh mục không được để trống.',
            'slug.required'    => 'Slug không được để trống.',
            'slug.unique'      => 'Slug đã tồn tại.',
        ];
    }
}