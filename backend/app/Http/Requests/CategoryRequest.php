<?php

namespace App\Http\Requests;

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

        // Thêm mới (không có id): nếu không gửi slug thì tạo từ name.
        // Sửa (có id): chỉ chuẩn hóa slug do người dùng gửi, không tự tạo lại.
        $source = $this->filled('slug')
            ? $this->input('slug')
            : (! $id ? $this->input('name') : null);

        if (is_string($source) && $source !== '') {
            $this->merge(['slug' => Str::slug($source)]);
        }
    }

    public function rules(): array
    {
        // Khi update, {id} có trong URL. Khi store thì id = null.
        $id = $this->route('id');

        $parentRules = ['nullable', 'integer', 'exists:categories,id'];

        // Khi sửa: danh mục không được là cha của chính nó
        if ($id) {
            $parentRules[] = Rule::notIn([$id]);
        }

        return [
            'parent_id' => $parentRules,
            'name'      => ['required', 'string', 'max:150'],
            'slug'      => ['required', 'string', 'max:170', Rule::unique('categories', 'slug')->ignore($id)],
            'icon'      => ['nullable', 'string', 'max:255'],
            'status'    => ['sometimes', Rule::in(['active', 'hidden'])],
        ];
    }

    public function messages(): array
    {
        return [
            'parent_id.exists' => 'Danh mục cha không tồn tại.',
            'parent_id.not_in' => 'Danh mục không thể là cha của chính nó.',
            'name.required'    => 'Tên danh mục không được để trống.',
            'slug.required'    => 'Slug không được để trống.',
            'slug.unique'      => 'Slug đã tồn tại.',
            'status.in'        => 'Trạng thái chỉ nhận active hoặc hidden.',
        ];
    }
}