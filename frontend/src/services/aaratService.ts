import { mockStore } from '@/data/mockStore';
import {
  AaratPurchase,
  AaratSale,
  Commodity,
  CommodityMovement,
  Farmer,
  PaymentMethod,
} from '@/types/domain';
import { httpClient, USE_MOCK_ADAPTER } from './httpClient';

export const aaratService = {
  // Farmers
  async listFarmers(): Promise<Farmer[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Farmer[]>('/aarat/farmers');
    return mockStore.db.farmers.map((f) => ({ ...f }));
  },

  async getFarmer(code: string): Promise<Farmer | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Farmer>(`/aarat/farmers/${code}`);
    return mockStore.db.farmers.find((f) => f.code === code);
  },

  async saveFarmer(payload: {
    code?: string;
    name: string;
    fatherName?: string;
    cnic?: string;
    phone: string;
    village: string;
    tehsil?: string;
    openingBalance: number;
    status: 'Active' | 'Inactive';
    notes?: string;
  }): Promise<Farmer> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Farmer>(
        payload.code ? `/aarat/farmers/${payload.code}` : '/aarat/farmers',
        {
          method: payload.code ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      );
    }
    return mockStore.saveFarmer(payload);
  },

  async makeFarmerPayment(
    farmerCode: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/farmers/${farmerCode}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return;
    }
    mockStore.makeFarmerPayment(
      farmerCode,
      payload.amount,
      payload.date,
      payload.method,
      payload.reference,
    );
  },

  // Aarat Purchases
  async listPurchases(): Promise<AaratPurchase[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<AaratPurchase[]>('/aarat/purchases');
    return mockStore.db.aaratPurchases.map((p) => ({
      ...p,
      deductions: [...p.deductions],
      payments: [...p.payments],
    }));
  },

  async getPurchase(id: string): Promise<AaratPurchase | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<AaratPurchase>(`/aarat/purchases/${id}`);
    return mockStore.db.aaratPurchases.find((p) => p.id === id);
  },

  async savePurchase(
    payload: Omit<AaratPurchase, 'id' | 'payments'> & { id?: string },
  ): Promise<AaratPurchase> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<AaratPurchase>(
        payload.id ? `/aarat/purchases/${payload.id}` : '/aarat/purchases',
        {
          method: payload.id ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      );
    }
    return mockStore.saveAaratPurchase(payload);
  },

  async makePurchasePayment(
    purchaseId: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/purchases/${purchaseId}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return;
    }
    mockStore.makeAaratPurchasePayment(
      purchaseId,
      payload.amount,
      payload.date,
      payload.method,
      payload.reference,
    );
  },

  async reversePurchase(purchaseId: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/purchases/${purchaseId}/reverse`, { method: 'POST' });
      return;
    }
    mockStore.reverseAaratPurchase(purchaseId);
  },

  // Commodities
  async listCommodities(): Promise<Commodity[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Commodity[]>('/aarat/commodities');
    return mockStore.db.commodities.map((c) => ({ ...c }));
  },

  async getCommodity(code: string): Promise<Commodity | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Commodity>(`/aarat/commodities/${code}`);
    return mockStore.db.commodities.find((c) => c.code === code);
  },

  async listCommodityMovements(code?: string): Promise<CommodityMovement[]> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<CommodityMovement[]>(
        code ? `/aarat/commodities/${code}/movements` : '/aarat/commodities/movements',
      );
    }
    return mockStore.db.commodityMovements.filter((m) => !code || m.commodityCode === code);
  },

  async saveCommodity(payload: Commodity): Promise<Commodity> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Commodity>('/aarat/commodities', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    return mockStore.saveCommodity(payload);
  },

  async adjustCommodity(
    code: string,
    mode: 'Add Stock (+)' | 'Reduce Stock (−)' | 'Set Exact Quantity',
    qtyMann: number,
    reason: string,
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/commodities/${code}/adjust`, {
        method: 'POST',
        body: JSON.stringify({ mode, qtyMann, reason }),
      });
      return;
    }
    mockStore.adjustCommodityStock(code, mode, qtyMann, reason);
  },

  // Aarat Sales
  async listSales(): Promise<AaratSale[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<AaratSale[]>('/aarat/sales');
    return mockStore.db.aaratSales.map((s) => ({ ...s, payments: [...s.payments] }));
  },

  async getSale(id: string): Promise<AaratSale | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<AaratSale>(`/aarat/sales/${id}`);
    return mockStore.db.aaratSales.find((s) => s.id === id);
  },

  async saveSale(
    payload: Omit<AaratSale, 'id' | 'payments'> & { id?: string },
  ): Promise<AaratSale> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<AaratSale>(
        payload.id ? `/aarat/sales/${payload.id}` : '/aarat/sales',
        {
          method: payload.id ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      );
    }
    return mockStore.saveAaratSale(payload);
  },

  async receiveSalePayment(
    saleId: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/sales/${saleId}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return;
    }
    mockStore.receiveAaratSalePayment(
      saleId,
      payload.amount,
      payload.date,
      payload.method,
      payload.reference,
    );
  },

  async reverseSale(saleId: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/aarat/sales/${saleId}/reverse`, { method: 'POST' });
      return;
    }
    mockStore.reverseAaratSale(saleId);
  },
};
