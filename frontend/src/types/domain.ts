export type PaymentStatus = 'Paid' | 'Partially Paid' | 'Unpaid';
export type DocumentStatus = 'Posted' | 'Draft' | 'Reversed';
export type EntityStatus = 'Active' | 'Inactive';
export type StockStatus = 'In Stock' | 'Low Stock' | 'Out of Stock';
export type PaymentMethod =
  | 'Cash'
  | 'Bank Transfer'
  | 'Cheque'
  | 'EasyPaisa / JazzCash'
  | 'Easypaisa'
  | 'JazzCash'
  | 'Other';
export type Division = 'Agriculture Store' | 'Aarat Trading';

export interface AuthUser {
  id: string;
  name: string;
  identity: string;
  role: 'Owner' | 'Staff';
  avatarUrl: string;
  branchName: string;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  category: 'Seeds' | 'Fertilizers' | 'Pesticides' | 'Micronutrients' | 'Equipment';
  brand: string;
  packing: string;
  unit: string;
  availableQty: number;
  minStock: number;
  purchasePrice: number;
  salePrice: number;
  status: EntityStatus;
}

export interface StockMovement {
  id: string;
  productCode: string;
  date: string;
  reference: string;
  type: 'Purchase' | 'Sale' | 'Adjustment' | 'Reversal' | 'Opening';
  partyOrDescription: string;
  qtyIn: number;
  qtyOut: number;
  balanceAfter: number;
}

export interface SaleItem {
  id: string;
  productCode: string;
  productName: string;
  category: string;
  packing: string;
  unit: string;
  qty: number;
  rate: number;
  discount: number;
  lineTotal: number;
}

export interface PaymentRecord {
  id: string;
  date: string;
  reference: string;
  method: PaymentMethod;
  amount: number;
  recordedBy: string;
  notes?: string;
}

export interface SaleRecord {
  id: string; // e.g. INV-0085
  date: string;
  isoDate: string;
  customerCode: string;
  customerName: string;
  customerPhone: string;
  itemsCount: number;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  receivedAmount: number;
  status: DocumentStatus;
  dispatchRef?: string;
  notes?: string;
  payments: PaymentRecord[];
}

export interface PurchaseItem {
  id: string;
  productCode: string;
  productName: string;
  category: string;
  packing: string;
  unit: string;
  qty: number;
  rate: number;
  lineTotal: number;
}

export interface PurchaseRecord {
  id: string; // e.g. PUR-0025
  date: string;
  isoDate: string;
  supplierCode: string;
  supplierName: string;
  supplierPhone: string;
  itemsCount: number;
  items: PurchaseItem[];
  subtotal: number;
  otherCharges: number;
  totalAmount: number;
  paidAmount: number;
  status: DocumentStatus;
  notes?: string;
  payments: PaymentRecord[];
}

export interface Customer {
  code: string; // CUS-001
  initials: string;
  name: string;
  phone: string;
  address: string;
  openingStoreBalance: number;
  openingAaratBalance?: number;
  storeBalance: number;
  aaratBalance: number;
  lastTx: string;
  isoDate: string;
  status: EntityStatus;
  notes?: string;
}

export interface Supplier {
  code: string; // SUP-001
  initials: string;
  name: string;
  contactPerson?: string;
  phone: string;
  address: string;
  openingBalance: number;
  currentBalance: number;
  lastTx: string;
  isoDate: string;
  status: EntityStatus;
  notes?: string;
}

export interface Farmer {
  code: string; // FRM-001
  initials: string;
  name: string;
  fatherName?: string;
  cnic?: string;
  phone: string;
  village: string;
  tehsil?: string;
  openingBalance: number;
  currentPayable: number;
  lastPurchase: string;
  isoDate: string;
  status: EntityStatus;
  notes?: string;
}

export interface KhataLedgerEntry {
  id: string;
  partyCode: string; // CUS-001 | SUP-001 | FRM-001
  partyType: 'customer' | 'supplier' | 'farmer';
  date: string;
  reference: string;
  division?: Division;
  description: string;
  deductions?: number;
  debit: number;
  credit: number;
  runningBalance: number;
  method?: string;
  recordedBy?: string;
}

export interface AaratDeduction {
  id: string;
  type: string;
  description: string;
  amount: number;
}

export interface AaratPurchase {
  id: string; // ARP-0042
  date: string;
  isoDate: string;
  farmerCode: string;
  farmerName: string;
  village: string;
  phone: string;
  commodityCode: string;
  commodityName: string;
  grossWeightKg: number;
  bardanaKg: number;
  netWeightKg: number;
  ratePer40Kg: number;
  grossAmount: number;
  deductions: AaratDeduction[];
  paidAmount: number;
  status: DocumentStatus;
  vehicleRef?: string;
  lotRef?: string;
  notes?: string;
  payments: PaymentRecord[];
}

export interface Commodity {
  code: string; // CMD-101
  name: string;
  variety: string;
  category: 'Rice / Paddy' | 'Grains' | 'Fiber' | 'Oilseeds' | 'Pulses / Beans';
  kgPerMann: number;
  availMann: number;
  minAlertMann: number;
  avgRatePerMann: number;
  refSaleRatePerMann: number;
  description?: string;
  status: EntityStatus;
}

export interface CommodityMovement {
  id: string;
  commodityCode: string;
  date: string;
  reference: string;
  type: 'Aarat Purchase' | 'Aarat Sale' | 'Adjustment' | 'Reversal' | 'Opening';
  partyOrDescription: string;
  qtyChangeMann: number;
  balanceAfterMann: number;
}

export interface AaratSale {
  id: string; // AAR-0018
  date: string;
  isoDate: string;
  customerCode: string;
  customerName: string;
  customerPhone: string;
  commodityCode: string;
  commodityName: string;
  qty: number;
  unit: 'Mann' | 'kg';
  qtyInMann: number;
  ratePerUnit: number;
  discount: number;
  totalAmount: number;
  receivedAmount: number;
  status: DocumentStatus;
  dispatchRef?: string;
  notes?: string;
  payments: PaymentRecord[];
}

export interface DashboardTransactionRow {
  id: string;
  date: string;
  partyName: string;
  txType: string;
  division: 'store' | 'aarat';
  divisionLabel: Division;
  amount: number;
  paymentStatus: 'Paid' | 'Partial' | 'Unpaid';
  targetRoute: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timeAgo: string;
  tone: 'error' | 'secondary' | 'tertiary';
  icon: string;
  read: boolean;
}
