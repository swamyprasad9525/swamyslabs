export const EXPORT_SELLER_FIELDS = {
  exporterName: 'name',
  exporterAddress: 'address',
  exporterGstin: 'gstin',
};

export function exportSellerFields(seller) {
  if (!seller) return {};
  return Object.fromEntries(Object.entries(EXPORT_SELLER_FIELDS).map(([key, field]) => [key, seller[field] || '']));
}
