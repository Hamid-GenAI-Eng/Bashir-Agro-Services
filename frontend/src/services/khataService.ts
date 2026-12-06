import { mockStore } from '@/data/mockStore';
import { Customer, KhataLedgerEntry, PaymentMethod, Supplier } from '@/types/domain';
import { httpClient, USE_MOCK_ADAPTER } from './httpClient';

export const khataService = {
  async listCustomers(): Promise<Customer[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Customer[]>('/khata/customers');
    return mockStore.db.customers.map((c) => ({ ...c }));
  },

  async getCustomer(code: string): Promise<Customer | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Customer>(`/khata/customers/${code}`);
    return mockStore.db.customers.find((c) => c.code === code);
  },

  async addCustomer(payload: {
    name: string;
    phone: string;
    address: string;
    openingBalance: number;
    openingAaratBalance?: number;
    openingDate?: string;
    status: 'Active' | 'Inactive';
    notes?: string;
  }): Promise<Customer> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Customer>('/khata/customers', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    return mockStore.addCustomer(payload);
  },

  async updateCustomer(
    customerCode: string,
    payload: {
      name: string;
      phone: string;
      address: string;
      status: 'Active' | 'Inactive';
      notes?: string;
    },
  ): Promise<Customer> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Customer>(`/khata/customers/${customerCode}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }
    return mockStore.updateCustomer(customerCode, payload);
  },

  async toggleCustomerStatus(customerCode: string): Promise<Customer> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Customer>(`/khata/customers/${customerCode}/toggle-status`, {
        method: 'PATCH',
      });
    }
    return mockStore.toggleCustomerStatus(customerCode);
  },

  async receiveCustomerPayment(
    customerCode: string,
    payload: {
      amount: number;
      date: string;
      method: PaymentMethod;
      division: 'Agriculture Store' | 'Aarat Trading';
      reference: string;
    },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/khata/customers/${customerCode}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return;
    }
    mockStore.receiveCustomerPayment(
      customerCode,
      payload.amount,
      payload.date,
      payload.method,
      payload.division,
      payload.reference,
    );
  },

  async listSuppliers(): Promise<Supplier[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Supplier[]>('/khata/suppliers');
    return mockStore.db.suppliers.map((s) => ({ ...s }));
  },

  async getSupplier(codeOrName: string): Promise<Supplier | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<Supplier>(`/khata/suppliers/${codeOrName}`);
    return mockStore.db.suppliers.find(
      (s) => s.code === codeOrName || s.name.toLowerCase() === codeOrName.toLowerCase(),
    );
  },

  async addSupplier(payload: {
    name: string;
    contactPerson?: string;
    phone: string;
    address: string;
    openingBalance: number;
    openingDate?: string;
    status: 'Active' | 'Inactive';
    notes?: string;
  }): Promise<Supplier> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Supplier>('/khata/suppliers', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    return mockStore.addSupplier(payload);
  },

  async updateSupplier(
    supplierCode: string,
    payload: {
      name: string;
      contactPerson?: string;
      phone: string;
      address: string;
      status: 'Active' | 'Inactive';
      notes?: string;
    },
  ): Promise<Supplier> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Supplier>(`/khata/suppliers/${supplierCode}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    }
    return mockStore.updateSupplier(supplierCode, payload);
  },

  async toggleSupplierStatus(supplierCode: string): Promise<Supplier> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<Supplier>(`/khata/suppliers/${supplierCode}/toggle-status`, {
        method: 'PATCH',
      });
    }
    return mockStore.toggleSupplierStatus(supplierCode);
  },

  async makeSupplierPayment(
    supplierCode: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/khata/suppliers/${supplierCode}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return;
    }
    mockStore.makeSupplierPayment(
      supplierCode,
      payload.amount,
      payload.date,
      payload.method,
      payload.reference,
    );
  },

  async listLedgerEntries(
    partyType: 'customer' | 'supplier' | 'farmer',
    partyCode: string,
  ): Promise<KhataLedgerEntry[]> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<KhataLedgerEntry[]>(`/khata/${partyType}s/${partyCode}/ledger`);
    }
    return mockStore.db.khataEntries.filter(
      (e) => e.partyType === partyType && e.partyCode === partyCode,
    );
  },
};
