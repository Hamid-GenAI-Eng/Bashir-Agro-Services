import { mockStore } from '@/data/mockStore';
import { Product, StockMovement } from '@/types/domain';
import { httpClient, USE_MOCK_ADAPTER } from './httpClient';

export const stockService = {
  async listProducts(): Promise<Product[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Product[]>('/stock/products');
    return mockStore.db.products.map((p) => ({ ...p }));
  },

  async getProductByCode(code: string): Promise<Product | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Product>(`/stock/products/${code}`);
    return mockStore.db.products.find((p) => p.code === code);
  },

  async listMovements(productCode?: string): Promise<StockMovement[]> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<StockMovement[]>(
        productCode ? `/stock/products/${productCode}/movements` : '/stock/movements',
      );
    }
    return mockStore.db.stockMovements.filter(
      (m) => !productCode || m.productCode === productCode,
    );
  },

  async saveProduct(payload: Omit<Product, 'id'> & { isEdit?: boolean }): Promise<Product> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Product>('/stock/products', {
        method: payload.isEdit ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
    }
    return mockStore.saveProduct(payload);
  },

  async adjustStock(
    productCode: string,
    mode: 'Add Stock (+)' | 'Reduce Stock (−)' | 'Set Exact Quantity',
    qty: number,
    reason: string,
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/stock/products/${productCode}/adjust`, {
        method: 'POST',
        body: JSON.stringify({ mode, qty, reason }),
      });
      return;
    }
    mockStore.adjustProductStock(productCode, mode, qty, reason);
  },

  async toggleStatus(productCode: string): Promise<Product | undefined> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Product>(`/stock/products/${productCode}/toggle-status`, {
        method: 'PATCH',
      });
    }
    return mockStore.toggleProductStatus(productCode);
  },
};
