export function toSlug(text = '') {
    return text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
}

export function formatSpecs(specs) {
    if (!specs) return '{}';
    if (typeof specs === 'string') return specs;
    try {
        return JSON.stringify(specs, null, 2);
    } catch {
        return '{}';
    }
}