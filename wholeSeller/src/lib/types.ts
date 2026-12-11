export interface WholesaleTier {
  id: string;
  minQty: number;
  maxQty?: number;
  pricePerUnit: number;
}

export interface CustomAttribute {
  id: string;
  name: string;
  value: string;
}

export interface Product {
  id: string;
  wholesalerId: string;
  title: string;
  sku: string;
  category: string;
  categoryPath?: string;
  categoryId: string;
  subcategoryId?: string | null;
  subcategoryName?: string;
  subSubcategoryId?: string | null;
  subSubcategoryName?: string;
  costPrice: number;
  sellingPrice: number;
  mrp?: number;
  basePrice: number;
  stock: number;
  minOrderQty: number;
  unit?: string;
  isLowStock: boolean;
  imageUrl: string;
  images?: string[];
  pricingTiers: WholesaleTier[];
  description: string;
  sizes?: string[];
  sizeStocks?: Array<{ size: string; stock: number }>;
  colors?: string[];
  colorVariants?: Array<{ color: string; sku?: string; images: string[] }>;
  hsnCode?: string;
  cgst?: number | null;
  sgst?: number | null;
  igst?: number | null;
  priceIncludesTax?: boolean;
  taxConfigured?: boolean;
  status?: 'ACTIVE' | 'INACTIVE' | 'DRAFT';
  additionalOptions?: CustomAttribute[];
  categoryAttributes?: Record<string, unknown>;
}

export interface Category {
  id: string;
  wholesalerId: string;
  name: string;
  slug: string;
  productCount: number;
  icon: string;
  description: string;
  imageUrl?: string;
  parentId?: string | null;
  parentName?: string;
  path?: Array<{ id: string; name: string; slug: string }>;
  displayPath?: string;
  level?: number;
}

export type CategoryInput = Omit<Category, 'id' | 'wholesalerId' | 'productCount' | 'slug'> & {
  slug?: string;
};

export interface Retailer {
  id: string;
  retailerId?: string;
  wholesalerId: string;
  businessName: string;
  contactPerson: string;
  email: string;
  loginId?: string;
  profileComplete?: boolean;
  businessType?: string;
  category?: string;
  address?: string;
  pincode?: string;
  phone: string;
  gstin: string;
  city: string;
  state: string;
  status: 'CONNECTED';
  creditLimit: number;
  discountPercent: number;
  totalOrdersCount: number;
  totalSpent: number;
  joinedDate: string;
  outstandingAmount?: number;
  registrationSource?: string;
  lastLoginAt?: string | null;
  verificationStatus?: 'NOT_SUBMITTED' | 'SUBMITTED' | 'VERIFIED' | 'REJECTED' | string;
  documentsSubmitted?: boolean;
}

export interface OrderItem {
  id: string;
  productId: string;
  productTitle: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  imageUrl?: string;
  color?: string;
  size?: string;
}

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'DISPATCHED';

export interface ShippingDetails {
  courierName: string;
  biltyNumber?: string;
  trackingNumber?: string;
  shippingDate?: string;
  estimatedDeliveryDate?: string;
  biltyUrl?: string;
  biltyFileName?: string;
  shippingNotes?: string;
  shippedAt?: string;
}

export interface Order {
  id: string;
  wholesalerId: string;
  retailerId?: string;
  retailerBusinessName?: string;
  orderNumber: string;
  retailerName: string;
  retailerCity: string;
  status: OrderStatus;
  cancellationReason?: string;
  cancellationNote?: string;
  totalAmount: number;
  taxAmount: number;
  discountAmount: number;
  paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID';
  trackingNumber?: string;
  shippingDetails?: ShippingDetails;
  createdAt: string;
  items: OrderItem[];
}

export interface OrderDetailsAddress {
  street?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country?: string;
  contactName?: string;
  phone?: string;
}

export interface OrderDetailsParty {
  id?: string;
  name?: string;
  businessName?: string;
  logo?: string;
  gstin?: string;
  email?: string;
  phone?: string;
  city?: string;
  state?: string;
  address?: OrderDetailsAddress | string;
}

export interface OrderDetailsItem {
  _id?: string;
  product?: {
    id?: string;
    name?: string;
    sku?: string;
    imageUrl?: string;
  };
  productName?: string;
  name?: string;
  sku?: string;
  color?: string;
  size?: string;
  imageUrl?: string;
  quantity: number;
  pricePerUnit?: number;
  totalPrice?: number;
  description?: string;
  unit?: string;
  taxableValue?: number;
  gstRate?: number;
  gstAmount?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  discountAmount?: number;
  total?: number;
  hsnCode?: string;
}

export interface OrderDetailsRecord {
  id?: string;
  orderNumber: string;
  orderStatus?: string;
  status?: string;
  paymentStatus?: string;
  createdAt?: string;
  updatedAt?: string;
  items?: OrderDetailsItem[];
  retailer?: OrderDetailsParty;
  retailerId?: OrderDetailsParty | string;
  wholesaler?: OrderDetailsParty;
  shippingAddress?: OrderDetailsAddress;
  billingAddress?: OrderDetailsAddress;
  subtotal?: number;
  tax?: number;
  shipping?: number;
  discount?: number;
  grandTotal?: number;
  totalAmount?: number;
  paymentMethod?: string;
  isCreditOrder?: boolean;
  creditPaidAmount?: number;
  directPaidPaise?: number | null;
  notes?: string;
  wholesalerNotes?: string;
  cancellationReason?: string;
  cancellationNote?: string;
  shippingDetails?: ShippingDetails | null;
  statusTimeline?: Array<{ status?: string; timestamp?: string; note?: string }>;
}

export interface OrderDetailsResponse {
  order: OrderDetailsRecord;
  invoice?: {
    available: boolean;
    number?: string | null;
    date?: string;
    seller?: OrderDetailsParty;
    buyer?: OrderDetailsParty;
  };
  payment?: {
    amount?: number;
    paymentMethod?: string;
    method?: string;
    status?: string;
    transactionReference?: string;
    transactionRef?: string;
    paidAt?: string;
    reportedPaymentDate?: string;
    createdAt?: string;
  } | null;
  payments?: Array<{
    amount?: number;
    method?: string;
    status?: string;
    transactionRef?: string;
    createdAt?: string;
    paidAt?: string;
    reportedPaymentDate?: string;
  }>;
  timeline?: Array<{ status?: string; createdAt?: string; note?: string }>;
  totals?: { itemsCount?: number; totalQuantity?: number; totalAmount?: number; paidAmount?: number };
}

export interface ReturnItem {
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  reason: string;
  pricePerUnit: number;
}

export interface ReturnRequest {
  id: string;
  orderId: string | { orderNumber: string };
  retailerId: string | { name: string; email: string };
  returnNumber: string;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED';
  items: ReturnItem[];
  reason: string;
  retailerNote?: string;
  totalRefundAmount: number;
  createdAt: string;
}

export interface InventoryLog {
  id: string;
  productId: string;
  productTitle: string;
  sku: string;
  changeAmount: number;
  changeType?: 'Order Fulfillment' | 'Manual Addition' | 'Manual Adjustment' | 'Return Restock' | string;
  resultingStock?: number;
  reason: string;
  createdAt: string;
}

export interface SecuritySession {
  id: string;
  device: string;
  ipAddress: string;
  location: string;
  lastActive: string;
  current: boolean;
}

export interface AuditLog {
  id: string;
  action: string;
  user: string;
  timestamp: string;
  status: 'Success' | 'Warning' | 'Failed';
}
