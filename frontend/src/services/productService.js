import { productService as productApi, catalogService } from "@/services/apiService";

function unwrapList(res) {
    const body = res?.data;
    if (Array.isArray(body)) {
        return { items: body, meta: null };
    }
    if (Array.isArray(body?.data)) {
        return { items: body.data, meta: body.meta ?? null };
    }
    return { items: [], meta: body?.meta ?? null };
}

function unwrapItem(res) {
    const body = res?.data;
    return body?.data ?? body ?? null;
}

export const productService = {
    async getAll(params = {}) {
        const res = await productApi.getAll(params);
        return unwrapList(res);
    },

    async getTrashed(params = {}) {
        const res = await productApi.getTrashed(params);
        return unwrapList(res);
    },

    async getById(id) {
        const res = await productApi.getById(id);
        return unwrapItem(res);
    },

    async create(payload) {
        const res = await productApi.create(payload);
        return unwrapItem(res);
    },

    async update(id, payload) {
        const res = await productApi.update(id, payload);
        return unwrapItem(res);
    },

    async softDelete(id) {
        const res = await productApi.remove(id);
        return res?.data ?? null;
    },

    async restore(id) {
        const res = await productApi.restore(id);
        return unwrapItem(res);
    },

    async forceDelete(id) {
        const res = await productApi.forceDelete(id);
        return res?.data ?? null;
    },

    async getCatalogOptions() {
        const [categoriesRes, brandsRes] = await Promise.all([
            catalogService.getCategories(),
            catalogService.getBrands(),
        ]);
        return {
            categories: unwrapList(categoriesRes).items,
            brands: unwrapList(brandsRes).items,
        };
    },
};