export type OrderStatus =
  | "Pending"
  | "Confirmed"
  | "Processing"
  | "Shipped"
  | "Out for delivery"
  | "Delivered"
  | "Cancelled"
  | "Returned"
  | "Refunded";

export const ORDER_STATUSES: OrderStatus[] = [
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Out for delivery",
  "Delivered",
  "Cancelled",
  "Returned",
  "Refunded",
];

export type CourierProvider = "TCS" | "Leopards" | "M&P" | "Trax" | "Self Delivery";

export type StaffRole = "super_admin" | "manager" | "inventory_staff" | "order_staff";

export type StaffPermission =
  | "dashboard:read"
  | "products:read"
  | "products:write"
  | "orders:read"
  | "orders:write"
  | "inventory:read"
  | "inventory:write"
  | "customers:read"
  | "marketing:read"
  | "marketing:write"
  | "settings:read"
  | "settings:write"
  | "staff:read"
  | "staff:write"
  | "audit:read";

export const ROLE_PERMISSIONS: Record<StaffRole, StaffPermission[]> = {
  super_admin: [
    "dashboard:read",
    "products:read",
    "products:write",
    "orders:read",
    "orders:write",
    "inventory:read",
    "inventory:write",
    "customers:read",
    "marketing:read",
    "marketing:write",
    "settings:read",
    "settings:write",
    "staff:read",
    "staff:write",
    "audit:read",
  ],
  manager: [
    "dashboard:read",
    "products:read",
    "products:write",
    "orders:read",
    "orders:write",
    "inventory:read",
    "inventory:write",
    "customers:read",
    "marketing:read",
    "marketing:write",
    "settings:read",
    "audit:read",
  ],
  inventory_staff: [
    "dashboard:read",
    "products:read",
    "products:write",
    "inventory:read",
    "inventory:write",
  ],
  order_staff: [
    "dashboard:read",
    "orders:read",
    "orders:write",
    "customers:read",
  ],
};

export interface ProductImage {
  url: string;
  publicId: string;
  alt?: string;
  isPrimary?: boolean;
  width?: number;
  height?: number;
}

export interface ProductVariant {
  id: string;
  sku: string;
  size: string;
  color: string;
  colorHex?: string;
  stock: number;
  reserved?: number;
  priceOverride?: number | null;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  categoryId: string;
  categoryName?: string;
  subcategoryId?: string | null;
  subcategoryName?: string | null;
  price: number;
  discountedPrice?: number | null;
  sku: string;
  variants: ProductVariant[];
  totalStock: number;
  lowStockThreshold: number;
  images: ProductImage[];
  tags: string[];
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  status: "active" | "draft" | "archived";
  ratingAvg: number;
  ratingCount: number;
  salesCount: number;
  metaTitle?: string;
  metaDescription?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: ProductImage | null;
  parentId?: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  variantId: string;
  slug: string;
  title: string;
  sku: string;
  size: string;
  color: string;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  imageUrl: string;
  maxStock: number;
}

export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  address: string;
  city: string;
  postalCode?: string;
  isDefault?: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  phone?: string;
  savedAddresses: SavedAddress[];
  fcmTokens?: string[];
  totalSpent: number;
  orderCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  productId: string;
  variantId: string;
  title: string;
  slug: string;
  sku: string;
  size: string;
  color: string;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  imageUrl: string;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  timestamp: string;
  note?: string;
  updatedBy?: string;
}

export interface OrderCourierInfo {
  provider: CourierProvider;
  trackingNumber?: string;
  trackingUrl?: string;
  shipmentStatus?: string;
  bookedAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
}

export interface OrderCustomerInfo {
  fullName: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  postalCode?: string;
  notes?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  idempotencyKey: string;
  userId?: string | null;
  customer: OrderCustomerInfo;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string | null;
  shippingFee: number;
  total: number;
  paymentMethod: "cod";
  paymentStatus: "unpaid" | "paid" | "refunded";
  status: OrderStatus;
  statusHistory: OrderStatusHistoryEntry[];
  courier?: OrderCourierInfo | null;
  cancellationRequest?: {
    requested: boolean;
    reason: string;
    requestedAt: string;
    resolved?: boolean;
  } | null;
  metaEventId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryRecord {
  id: string; // `${productId}_${variantId}`
  productId: string;
  variantId: string;
  productTitle: string;
  sku: string;
  size: string;
  color: string;
  stock: number;
  reserved: number;
  lowStockThreshold: number;
  updatedAt: string;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  variantId: string;
  productTitle: string;
  sku: string;
  type: "in" | "out" | "adjustment" | "reservation" | "release";
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  referenceId?: string;
  performedBy: string;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  description?: string;
  type: "percentage" | "fixed";
  value: number;
  minOrderAmount: number;
  maxDiscount?: number | null;
  usageLimit?: number | null;
  usedCount: number;
  expiresAt?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  badgeText?: string;
  ctaText: string;
  ctaLink: string;
  imageUrl: string;
  publicId: string;
  placement: "hero" | "promo";
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface GeneralSettings {
  storeName: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string;
  address: string;
  currency: "PKR";
  currencySymbol: string;
  announcementText: string;
  announcementActive: boolean;
}

export interface ShippingCityRule {
  city: string;
  fee: number;
  estimatedDays: string;
  codAvailable: boolean;
}

export interface ShippingSettings {
  defaultFee: number;
  freeShippingThreshold: number;
  defaultCourier: CourierProvider;
  enabledCouriers: CourierProvider[];
  cityRules: ShippingCityRule[];
}

export interface MetaPublicSettings {
  pixelId: string;
  capiEnabled: boolean;
  catalogEnabled: boolean;
  testEventCode?: string;
  lastCatalogSyncAt?: string;
  capiTokenConfigured?: boolean;
}

export interface StaffMember {
  uid: string;
  email: string;
  name: string;
  role: StaffRole;
  permissions: StaffPermission[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: "order" | "stock" | "system";
  read: boolean;
  link?: string;
  createdAt: string;
}
