export interface Product {
  id: string;
  name: string;
  quantity: number; // Total current stock
  unit: 'KG' | 'GM' | 'Liter' | 'kg' | 'gm' | 'ltr';
  unitPrice: number; // Retail selling price
  purchasePrice?: number; // Last purchase price
  date?: any;
  addedBy?: string;
  isLegacy?: boolean;
}

export interface Purchase {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unit: 'KG' | 'GM' | 'Liter' | 'kg' | 'gm' | 'ltr';
  purchasePrice: number;
  totalPrice?: number;
  paidAmount: number;
  dueAmount: number;
  supplierName: string;
  supplierPhone: string;
  supplierLocation?: string;
  date: any;
  addedBy: string;
}

export interface SaleItem {
  productId: string;
  productName: string;
  quantity: number;
  unit: 'KG' | 'GM' | 'Liter' | 'kg' | 'gm' | 'ltr';
  salePrice: number;
  profit: number;
  variation?: string;
}

export interface Sale {
  id: string;
  orderId?: string;
  items: SaleItem[];
  totalSalePrice: number;
  totalPaidAmount: number;
  totalDueAmount: number;
  totalProfit: number;
  customerName: string;
  customerPhone: string;
  customerLocation: string;
  deliveryCharge?: number;
  deliveryType?: 'home' | 'point';
  discount?: number;
  vatPercentage?: number;
  vatAmount?: number;
  extraCostAmount?: number;
  extraCostDescription?: string;
  saleType: 'retail' | 'wholesale';
  courierName?: string;
  isCondition?: boolean;
  isCharge?: boolean;
  notes?: string;
  invoiceUrl?: string;
  date: any;
  addedBy?: string;
}

export interface Customer {
  id?: string;
  name: string;
  phone: string;
  location: string;
  totalDue?: number;
  totalPaid?: number;
  lastPurchaseDate: any;
}

export interface Stats {
  totalProductCount: number;
  totalStockValue: number;
  totalSales: number;
  totalProfit: number;
  todayProfit: number;
}
