import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  api,
  clearAuthToken,
  getAuthToken,
  setAuthToken,
  type ApiCategory,
  type ApiNotification,
  type ApiOrder,
  type ApiOrderListData,
  type ApiProduct,
  type ApiWholesaler,
} from "@/api/api";
import { retailerQueryKeys } from "@/lib/query-client";
import { normalizeColorName, uniqueColorNames } from "@/lib/color";
import {
  getReferralAttributionFromUrl,
  getStoredReferralAttribution,
  hasCompletedRetailerRegistration,
  markRetailerRegistrationComplete,
  saveReferralAttribution,
} from "@/lib/referral-attribution";

const GUEST_CART_KEY = "nexora_retailer_guest_cart";
const GUEST_WISHLIST_KEY = "nexora_retailer_guest_wishlist";

function readLocalCart(): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item) => item?.productId && typeof item.quantity === "number");
    }
  } catch {
    // ignore
  }
  return [];
}

function saveLocalCart(cart: CartLine[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
  } catch {
    // ignore
  }
}

function readLocalWishlist(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? [...new Set(parsed.filter((item): item is string => typeof item === "string" && item.length > 0))]
      : [];
  } catch {
    return [];
  }
}

function saveLocalWishlist(wishlist: string[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(wishlist));
  } catch (error) {
    console.warn("Could not save guest wishlist", error);
  }
}

export type Relationship = "Connected";

export type Product = {
  id: string;
  name: string;
  brand: string;
  category: string;
  categoryId?: string;
  subcategoryId?: string;
  subSubcategoryId?: string;
  wholesalerId: string;
  price: number;
  mrp: number;
  moq: number;
  unit?: string;
  stock: number;
  rating: number;
  image: number;
  description: string;
  specs: Record<string, string>;
  imageUrl?: string;
  images?: string[];
  pricingTiers?: Array<{ id: string; minQty: number; pricePerUnit: number }>;
  sizes?: string[];
  sizeStocks?: Array<{ size: string; stock: number }>;
  colors?: string[];
  colorVariants?: Array<{ color: string; sku?: string; images: string[] }>;
  sizeChart?: {
    unit: string;
    measurements: Array<{ size: string; measurements: Record<string, number> }>;
  } | null;
  additionalOptions?: Array<{ name: string; value: string }>;
  categoryAttributes?: Record<string, any>;
};

export type Category = {
  id: string;
  name: string;
  description: string;
  count?: number;
  slug?: string;
  imageUrl?: string;
  parentId?: string;
  parentName?: string;
  displayPath?: string;
  path?: Array<{ id: string; name: string; slug: string }>;
  level?: number;
};

export function normalizeCategoryName(value: string): string {
  const cleaned = value
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();
  return cleaned.replace(/(^|[\s/&])([a-z])/g, (_match, separator: string, letter: string) =>
    `${separator}${letter.toUpperCase()}`,
  );
}

export type BannerSlide = {
  id: string;
  title: string;
  subtitle?: string;
  tag?: string;
  discountBadge?: string;
  imageUrl?: string;
  ctaText?: string;
  ctaLink?: string;
  category?: string;
  active?: boolean;
  order?: number;
};

export type StoreCoupon = {
  _id?: string;
  code: string;
  title: string;
  description?: string;
  discountType: string;
  discountValue: number;
  minOrderValue?: number;
  maxDiscountCap?: number;
  validFrom?: string;
  validUntil?: string | null;
  wholesalerId?: string | null;
  isAvailable?: boolean;
};

export type Wholesaler = {
  id: string;
  name: string;
  initials: string;
  logo?: string;
  verified: boolean;
  rating: number;
  location: string;
  products: number;
  categories: string[];
  delivery: string;
  minOrderValue?: number;
  relationship: Relationship;
  about: string;
  ownerName?: string;
  description?: string;
  businessName?: string;
  businessTagline?: string;
  businessCategory?: string;
  available?: boolean;
  unavailableMessage?: string;
  activeStoreTheme?: "DEFAULT" | "ROYAL" | "FESTIVE" | "MINIMAL";
  banners?: BannerSlide[];
  coupons?: StoreCoupon[];
};

export type OrderItem = {
  productId: string;
  name: string;
  description?: string;
  sku?: string;
  unit?: string;
  imageUrl?: string;
  quantity: number;
  pricePerUnit: number;
  subtotal: number;
  total?: number;
  taxableValue?: number;
  discountAmount?: number;
  hsnCode?: string;
  color?: string;
  size?: string;
  cgst?: number | null;
  sgst?: number | null;
  igst?: number | null;
  gstAmount?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  priceIncludesTax?: boolean;
  product?: Product;
};

export type OrderStatus = "Pending" | "Confirmed" | "Processing" | "Shipped" | "Delivered" | "Cancelled";

export type ShippingDetails = {
  courierName?: string;
  biltyNumber?: string;
  trackingNumber?: string;
  shippingDate?: string;
  estimatedDeliveryDate?: string;
  biltyUrl?: string;
  biltyFileName?: string;
  shippingNotes?: string;
  shippedAt?: string;
};

export type Order = {
  id: string;
  orderNumber?: string;
  date: string;
  status: OrderStatus;
  cancellationReason?: string | undefined;
  cancellationNote?: string | undefined;
  wholesalerId: string;
  total: number;
  subtotal?: number;
  tax?: number;
  shipping?: number;
  discount?: number;
  createdAt?: string;
  shippingAddress?: {
    street?: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country?: string;
    contactName?: string;
    phone?: string;
  };
  items: OrderItem[];
  paymentMethod?: string | undefined;
  isCreditOrder?: boolean | undefined;
  creditDueDate?: string | undefined;
  creditPeriodDays?: number | undefined;
  creditPaymentStatus?: "PENDING" | "PAID" | "OVERDUE" | undefined;
  creditSettledAt?: string | undefined;
  shippingDetails?: ShippingDetails | undefined;
};

export type RetailerProfile = {
  businessName: string;
  ownerName: string;
  phone: string;
  email: string;
  gstRegistered: boolean;
  gstNumber: string;
  businessType: string;
  category: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  profileComplete?: boolean;
};

export type NotificationItem = { id: string; title: string; body: string; time: string; unread: boolean };
export type CartLine = { productId: string; quantity: number; color?: string; size?: string; cartItemId?: string };

export type UserSession = {
  id: string;
  email: string;
};

export type UserData = {
  linkedWholesalerId: string;
  profile: RetailerProfile;
  relationships: Record<string, "Connected">;
  orders: Order[];
  cart: CartLine[];
  wishlist: string[];
  recentlyViewed: string[];
  notifications: NotificationItem[];
};

export type Store = {
  currentUser: UserSession | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  linkedWholesalerId: string;
  linkedWholesaler: Wholesaler | null;
  storefrontReferralCode: string;
  storefrontError: string | null;
  connectedWholesalers: Wholesaler[];
  products: Product[];
  categories: Category[];
  cart: CartLine[];
  cartCount: number;
  uniqueCartCount: number;
  wishlist: string[];
  relationships: Record<string, "Connected">;
  orders: Order[];
  returns: any[];
  retailerProfile: RetailerProfile;
  unread: number;
  notifications: NotificationItem[];
  recentlyViewed: string[];
  dashboard: Record<string, unknown> | null;
  addedToCartProduct: { product: Product; quantity: number; color?: string; size?: string } | null;
  clearAddedToCartProduct: () => void;
  login: (email: string, password?: string, targetWholesalerId?: string) => Promise<void>;
  logout: () => Promise<void>;
  connectWholesaler: (wholesalerId: string, showToast?: boolean) => Promise<void>;
  addToCart: (id: string, q?: number, color?: string, size?: string) => Promise<boolean>;
  setQuantity: (id: string, q: number, color?: string, size?: string, cartItemId?: string) => void;
  removeCart: (id: string, color?: string, size?: string, cartItemId?: string) => void;
  toggleWishlist: (id: string) => void;
  saveProfile: (profile: RetailerProfile) => Promise<void>;
  placeOrder: (paymentMethod?: string, couponCode?: string, expectedQuoteHash?: string, wholesalerId?: string, idempotencyKey?: string) => Promise<boolean>;
  markRead: () => void;
  addRecentlyViewed: (id: string) => void;
  refreshOrders: () => Promise<void>;
  refreshData: (silent?: boolean) => Promise<void>;
};

const StoreContext = createContext<Store | undefined>(undefined);

const emptyProfile: RetailerProfile = {
  businessName: "",
  ownerName: "",
  phone: "",
  email: "",
  gstRegistered: false,
  gstNumber: "",
  businessType: "",
  category: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
};

const toInitials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2 && parts[0] && parts[1]) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (name || "RT").slice(0, 2).toUpperCase();
};

function normalizeProfile(data: Record<string, unknown> | undefined): RetailerProfile {
  const user = (data || {}) as Record<string, any>;
  const profile = (typeof user["retailerProfile"] === "object" && user["retailerProfile"] !== null ? user["retailerProfile"] : user) as Record<string, any>;
  const addressObj = typeof profile["address"] === "object" && profile["address"] !== null ? (profile["address"] as Record<string, any>) : {};
  const addressText = typeof profile["address"] === "string" ? String(profile["address"]) : [addressObj["street"], addressObj["addressLine1"], addressObj["addressLine2"]].filter(Boolean).join(", ");

  return {
    businessName: String(profile["businessName"] || profile["companyName"] || ""),
    ownerName: String(profile["ownerName"] || user["name"] || profile["name"] || profile["fullName"] || ""),
    phone: String(user["phone"] || profile["phone"] || ""),
    email: String(user["email"] || profile["email"] || ""),
    gstRegistered: Boolean(profile["gstRegistered"] || profile["gstStatus"] === "REGISTERED" || profile["gstStatus"] === "gst_registered"),
    gstNumber: String(profile["gstNumber"] || profile["gstin"] || ""),
    businessType: String(profile["businessType"] || ""),
    category: String(profile["category"] || ""),
    address: addressText || String(profile["shopAddress"] || ""),
    city: String((profile["city"] as string) || (addressObj["city"] as string) || ""),
    state: String((profile["state"] as string) || (addressObj["state"] as string) || ""),
    pincode: String((profile["pincode"] as string) || (addressObj["postalCode"] as string) || (addressObj["pincode"] as string) || ""),
    profileComplete: Boolean(profile["profileComplete"]),
  };
}

function cleanImageUrl(img: any): string {
  if (!img) return "";
  if (typeof img === "string") return img.trim();
  if (typeof img === "object") {
    if (img.url && typeof img.url === "string") return img.url.trim();
    const keys = Object.keys(img).filter((k) => /^\d+$/.test(k)).sort((a, b) => Number(a) - Number(b));
    if (keys.length > 5) {
      return keys.map((k) => img[k]).join("").trim();
    }
  }
  return "";
}

export function mapProduct(item: ApiProduct, index = 0, categoryMap?: Map<string, string>): Product {
  let categoryName = "Uncategorized";
  const categoryObject =
    (typeof item.category === "object" && item.category !== null ? item.category : null) ||
    (typeof item.categoryId === "object" && item.categoryId !== null ? item.categoryId : null);
  const categoryValue =
    typeof item.category === "string" && item.category.trim()
      ? item.category.trim()
      : typeof item.categoryId === "string"
        ? item.categoryId.trim()
        : "";
  const categoryId =
    (typeof item.categoryId === "object" && item.categoryId !== null
      ? item.categoryId._id || item.categoryId.id
      : item.categoryId) ||
    (typeof item.category === "object" && item.category !== null
      ? item.category._id || item.category.id
      : /^[0-9a-fA-F]{24}$/.test(categoryValue) ? categoryValue : undefined);
  const subcategoryId =
    typeof item.subcategoryId === "object" && item.subcategoryId !== null
      ? item.subcategoryId._id || item.subcategoryId.id
      : item.subcategoryId;
  const subSubcategoryId =
    typeof item.subSubcategoryId === "object" && item.subSubcategoryId !== null
      ? item.subSubcategoryId._id || item.subSubcategoryId.id
      : item.subSubcategoryId;

  const categoryById =
    (subSubcategoryId && categoryMap?.get(String(subSubcategoryId))) ||
    (subcategoryId && categoryMap?.get(String(subcategoryId))) ||
    (categoryId && categoryMap?.get(String(categoryId)));
  if (categoryById) {
    categoryName = categoryById;
  } else if (typeof item.subSubcategoryId === "object" && item.subSubcategoryId?.name) {
    categoryName = normalizeCategoryName(item.subSubcategoryId.name);
  } else if (typeof item.subcategoryId === "object" && item.subcategoryId?.name) {
    categoryName = normalizeCategoryName(item.subcategoryId.name);
  } else if (categoryObject?.name) {
    categoryName = normalizeCategoryName(String(categoryObject.name));
  } else if (categoryValue) {
    const rawCat = categoryValue;
    if (categoryMap && categoryMap.has(rawCat)) {
      categoryName = categoryMap.get(rawCat)!;
    } else if (categoryMap && categoryMap.has(rawCat.toLowerCase())) {
      categoryName = categoryMap.get(rawCat.toLowerCase())!;
    } else if (/^[0-9a-fA-F]{24}$/.test(rawCat)) {
      categoryName = "Uncategorized";
    } else {
      categoryName = normalizeCategoryName(rawCat);
    }
  }

  const rawImages = Array.isArray(item.images) ? item.images : [];
  const cleanedImages = rawImages.map(cleanImageUrl).filter(Boolean);
  const cleanedMain = cleanImageUrl(item.imageUrl) || cleanedImages[0] || "";
  const allImages = [...new Set([cleanedMain, ...cleanedImages].filter(Boolean))];

  const product: Product = {
    id: item._id || item.id || `product-${index}`,
    name: item.name || item.title || "Untitled product",
    brand: item.brand || "",
    category: categoryName,
    ...(categoryId ? { categoryId: String(categoryId) } : {}),
    ...(subcategoryId ? { subcategoryId: String(subcategoryId) } : {}),
    ...(subSubcategoryId ? { subSubcategoryId: String(subSubcategoryId) } : {}),
    wholesalerId: typeof item.wholesalerId === "object" && item.wholesalerId !== null
      ? String(item.wholesalerId._id || item.wholesalerId.id || "")
      : item.wholesalerId || "",
    price: Number(item.wholesalePrice ?? item.price ?? item.retailerPrice ?? item.mrp ?? 0),
    mrp: Number(item.mrp ?? item.wholesalePrice ?? item.price ?? 0),
    moq: Number(item.moq ?? item.minOrderQty ?? 1),
    unit: item.unit,
    stock: Number(item.stock ?? item.quantity ?? 0),
    rating: Number(item.rating ?? item.averageRating ?? 0),
    image: index % 6,
    description: item.description || "",
    specs: {
      ...(item.unit ? { Unit: item.unit } : {}),
      ...(item.moq ?? item.minOrderQty ? { MOQ: String(item.moq ?? item.minOrderQty) } : {}),
    },
  };

  if (cleanedMain) product.imageUrl = cleanedMain;
  if (allImages.length > 0) product.images = allImages;
  if (item.pricingTiers) product.pricingTiers = item.pricingTiers;
  if (item.sizes) product.sizes = item.sizes;
  if (Array.isArray(item.sizeStocks)) {
    product.sizeStocks = item.sizeStocks
      .map((entry) => ({ size: String(entry.size || ''), stock: Number(entry.stock || 0) }))
      .filter((entry) => entry.size);
  }
  const variants = Array.isArray(item.colorVariants)
    ? item.colorVariants.map((variant) => ({
        color: normalizeColorName(variant.color || variant.name),
        ...(variant.sku ? { sku: String(variant.sku).trim() } : {}),
        images: Array.isArray(variant.images)
          ? [...new Set(variant.images.map(cleanImageUrl).filter(Boolean))]
          : [],
      })).filter((variant) => variant.color)
    : [];
  const colors = Array.isArray(item.colors) ? uniqueColorNames(item.colors) : [];
  const variantColors = variants.map((variant) => variant.color);
  if (colors.length || variantColors.length) {
    product.colors = uniqueColorNames([...colors, ...variantColors]);
  }
  if (variants.length) {
    product.colorVariants = variants;
  }
  if (item.sizeChart) product.sizeChart = item.sizeChart;
  if (item.additionalOptions) product.additionalOptions = item.additionalOptions;
  if (item.categoryAttributes) product.categoryAttributes = item.categoryAttributes;

  return product;
}

function mapCategory(item: ApiCategory): Category {
  const cat: Category = {
    id: item._id || item.id || item.slug || item.name || "category",
    name: normalizeCategoryName(item.name || "Category"),
    description: item.description || "Trade products from your connected wholesaler.",
    count: item.count || (item as any).productCount || (item as any).products || 0,
    imageUrl: (item as any).imageUrl || (item as any).image || undefined,
    parentId: (item as any).parentId ? (typeof (item as any).parentId === 'object' ? (item as any).parentId?._id : String((item as any).parentId)) : undefined,
    parentName: (item as any).parent?.name,
    displayPath: normalizeCategoryName(String((item as any).displayPath || item.name || "Category")),
    path: (item as any).path || [],
    level: (item as any).level || 0,
  };
  const slugVal = item.slug || item.name;
  if (slugVal) cat.slug = slugVal;
  return cat;
}

function mapWholesaler(item: ApiWholesaler | null | undefined): Wholesaler | null {
  if (!item) return null;

  const rawId = String(item._id || item.id || "");
  const businessName = item.businessName?.trim() || "";

  const rawBanners = Array.isArray(item.banners) ? item.banners : [];
  const banners: BannerSlide[] = rawBanners.map((b, idx) => ({
    id: String(b.id || b._id || `banner-${idx}`),
    title: b.title || "",
    subtitle: b.subtitle || "",
    tag: b.tag || "",
    discountBadge: b.discountBadge || "",
    imageUrl: b.imageUrl || "",
    ctaText: b.ctaText || "Explore Catalog",
    ctaLink: b.ctaLink || "/products",
    category: b.category || "",
    active: b.active !== false,
    order: Number(b.order ?? idx),
  }));

  const result: Wholesaler = {
    id: rawId,
    name: businessName,
    initials: toInitials(businessName || "WH"),
    logo: item.businessLogoUrl || item.logo || "",
    verified: item.verified === true || item.isVerified === true || item.verificationStatus === "VERIFIED",
    rating: Number(item.rating ?? 0),
    location: item.address?.["city"] || item.address?.["state"] || item.city || "",
    products: 0,
    categories: Array.isArray(item.categories) ? item.categories : [],
    delivery: item.delivery || "",
    ...(typeof item.minOrderValue === "number" ? { minOrderValue: item.minOrderValue } : {}),
    relationship: "Connected",
    about: item.description || "",
    description: item.description || "",
    businessName,
    businessTagline: item.businessTagline || "",
    businessCategory: item.businessCategory || "",
    available: item.available !== false,
    unavailableMessage: item.unavailableMessage || "",
    activeStoreTheme: item.activeStoreTheme || "DEFAULT",
    banners,
    coupons: Array.isArray(item.coupons)
      ? item.coupons.map((coupon) => ({
          _id: String(coupon._id || coupon.id || ""),
          code: String(coupon.code || ""),
          title: String(coupon.title || ""),
          description: String(coupon.description || ""),
          discountType: String(coupon.discountType || "PERCENTAGE"),
          discountValue: Number(coupon.discountValue || 0),
          minOrderValue: Number(coupon.minOrderValue || 0),
          maxDiscountCap: Number(coupon.maxDiscountCap || 0),
          ...(coupon.validFrom ? { validFrom: coupon.validFrom } : {}),
          ...(coupon.validUntil ? { validUntil: coupon.validUntil } : {}),
          wholesalerId: coupon.wholesalerId
            ? String(typeof coupon.wholesalerId === "object"
              ? coupon.wholesalerId._id || coupon.wholesalerId.id || ""
              : coupon.wholesalerId)
            : null,
          isAvailable: coupon.isAvailable !== false,
        }))
      : [],
  };

  if (item.name) result.ownerName = item.name;
  return result;
}

export function getCategoryHierarchy(
  item: OrderItem,
  storeProducts: Product[],
  storeCategories: Category[]
): string {
  const linkedProduct = item.product || storeProducts.find((p) => String(p.id) === String(item.productId));
  const prodObj: any = item.product || linkedProduct;

  const names: string[] = [];

  if (prodObj) {
    const catObj = prodObj.categoryId || prodObj.category;
    const subCatObj = prodObj.subcategoryId || prodObj.subCategory;
    const subSubCatObj = prodObj.subSubcategoryId || prodObj.subSubCategory;

    if (catObj && typeof catObj === "object" && catObj.name) {
      names.push(catObj.name);
    }
    if (subCatObj && typeof subCatObj === "object" && subCatObj.name) {
      names.push(subCatObj.name);
    }
    if (subSubCatObj && typeof subSubCatObj === "object" && subSubCatObj.name) {
      names.push(subSubCatObj.name);
    }

    if (names.length > 0) {
      return names.join(" > ");
    }

    if (typeof linkedProduct?.category === "string" && linkedProduct.category.trim() && linkedProduct.category !== "General") {
      if (!/^[0-9a-fA-F]{24}$/.test(linkedProduct.category.trim())) {
        names.push(linkedProduct.category.trim());
      }
    }
  }

  if (names.length === 0 && storeCategories && storeCategories.length > 0) {
    const firstCatName = typeof prodObj?.category === "string" ? prodObj.category : "";
    const matchedCat = storeCategories.find(
      (c) => c.name === firstCatName || String(c.id) === String(prodObj?.categoryId) || String(c.id) === String(prodObj?.subcategoryId) || String(c.id) === String(prodObj?.subSubcategoryId)
    );

    if (matchedCat) {
      if (matchedCat.displayPath && matchedCat.displayPath.includes(">")) {
        return matchedCat.displayPath;
      }
      if (matchedCat.path && matchedCat.path.length > 0) {
        return matchedCat.path.map((p) => p.name).join(" > ");
      }
      const chain: string[] = [matchedCat.name];
      let curr = matchedCat;
      while (curr.parentId) {
        const parent = storeCategories.find((c) => String(c.id) === String(curr.parentId));
        if (!parent) break;
        chain.unshift(parent.name);
        curr = parent;
      }
      return chain.join(" > ");
    }
  }

  if (names.length > 0) {
    return names.join(" > ");
  }

  return "General";
}

export function mapOrder(item: ApiOrder): Order {
  const mongoId = String(item._id || item.id || "");
  const orderNumber = item.orderNumber || (item as any).orderNo || (mongoId ? `ORD-${mongoId.slice(-6).toUpperCase()}` : "order");
  const id = mongoId || orderNumber;
  const status = String(item.orderStatus || item.status || "PENDING").toUpperCase();

  const mappedItems: OrderItem[] = (item.items || []).map((line: any, idx: number) => {
    let prodObj: any = null;
    let pId = "";

    if (line.productId && typeof line.productId === "object") {
      prodObj = line.productId;
      pId = String(prodObj._id || prodObj.id || "");
    } else {
      pId = String(line.productId || "");
    }

    const name = line.name || prodObj?.name || prodObj?.title || "Product";
    const imageUrl = line.imageUrl || (prodObj?.images && prodObj.images.length > 0 ? prodObj.images[0] : "") || prodObj?.imageUrl || "";
    const quantity = Number(line.quantity || 0);
    const pricePerUnit = Number(line.pricePerUnit ?? line.price ?? prodObj?.wholesalePrice ?? prodObj?.price ?? 0);
    const subtotal = Number(line.subtotal ?? (pricePerUnit * quantity));
    const total = Number(line.total ?? subtotal);

    const itemObj: OrderItem = {
      productId: pId,
      name,
      sku: line.sku || prodObj?.sku || "",
      color: line.color || "",
      size: line.size || "",
      imageUrl,
      quantity,
      pricePerUnit,
      subtotal,
      total,
      description: line.description || '',
      unit: line.unit || '',
      taxableValue: Number(line.taxableValue ?? subtotal),
      discountAmount: Number(line.discountAmount || 0),
      hsnCode: line.hsnCode || '',
      cgst: line.cgst ?? null,
      sgst: line.sgst ?? null,
      igst: line.igst ?? null,
      gstAmount: Number(line.gstAmount || 0),
      cgstAmount: Number(line.cgstAmount || 0),
      sgstAmount: Number(line.sgstAmount || 0),
      igstAmount: Number(line.igstAmount || 0),
      priceIncludesTax: Boolean(line.priceIncludesTax),
    };
    if (prodObj) {
      itemObj.product = mapProduct(prodObj, idx);
    }

    return itemObj;
  });

  const isCreditOrder = Boolean(item.isCreditOrder || item.paymentMethod === "CREDIT");
  const creditPaymentStatus = item.creditPaymentStatus || (isCreditOrder ? "PENDING" : undefined);
  const wholesalerId = typeof item.wholesalerId === "object" && item.wholesalerId !== null
    ? String((item.wholesalerId as any)._id || (item.wholesalerId as any).id || "")
    : String(item.wholesalerId || "connected-wholesaler");

  return {
    id,
    orderNumber,
    date: item.createdAt ? new Date(item.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "Today",
    status:
      status === "PENDING" ? "Pending" :
      status === "CONFIRMED" ? "Confirmed" :
      status === "PROCESSING" ? "Processing" :
      status === "SHIPPED" || status === "DISPATCHED" ? "Shipped" :
      status === "DELIVERED" ? "Delivered" :
      status === "CANCELLED" ? "Cancelled" : "Pending",
    cancellationReason: item.cancellationReason || "",
    cancellationNote: item.cancellationNote || "",
    wholesalerId,
    total: Number(item.grandTotal ?? item.total ?? (item as any).totalAmount ?? 0),
    subtotal: Number(item.subtotal || 0),
    tax: Number(item.tax || 0),
    shipping: Number(item.shipping || 0),
    discount: Number(item.discount || 0),
    createdAt: item.createdAt,
    shippingAddress: item.shippingAddress,
    items: mappedItems,
    paymentMethod: item.paymentMethod || item.paymentMode || (isCreditOrder ? "CREDIT" : "UPI"),
    isCreditOrder,
    creditDueDate: item.creditDueDate ? new Date(item.creditDueDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : undefined,
    creditPeriodDays: item.creditPeriodDays ? Number(item.creditPeriodDays) : undefined,
    creditPaymentStatus,
    creditSettledAt: item.creditSettledAt ? new Date(item.creditSettledAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : undefined,
    shippingDetails: item.shippingDetails ? {
      courierName: item.shippingDetails.courierName,
      biltyNumber: item.shippingDetails.biltyNumber,
      trackingNumber: item.shippingDetails.trackingNumber,
      shippingDate: item.shippingDetails.shippingDate ? new Date(item.shippingDetails.shippingDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : undefined,
      estimatedDeliveryDate: item.shippingDetails.estimatedDeliveryDate ? new Date(item.shippingDetails.estimatedDeliveryDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : undefined,
      biltyUrl: item.shippingDetails.biltyUrl,
      biltyFileName: item.shippingDetails.biltyFileName,
      shippingNotes: item.shippingDetails.shippingNotes,
      shippedAt: item.shippingDetails.shippedAt ? new Date(item.shippingDetails.shippedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : undefined,
    } : undefined,
  };
}

export function getApiOrderItems(response: { data?: ApiOrder[] | ApiOrderListData } | null | undefined): ApiOrder[] {
  const data = response?.data;
  if (Array.isArray(data)) return data;
  return data && Array.isArray(data.items) ? data.items : [];
}

function mapNotification(item: ApiNotification): NotificationItem {
  return {
    id: item._id || item.id || item.title || "notification",
    title: item.title || "Update",
    body: item.message || item.body || "New update",
    time: item.createdAt ? new Date(item.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "Now",
    unread: item.isRead === false || item.read === false,
  };
}

export function resolveWholesalerId(input?: string | null): string {
  if (!input) return "";
  return String(input);
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [currentUser, setCurrentUser] = useState<UserSession | null>(() => {
    if (typeof window === "undefined") return null;
    const token = getAuthToken();
    const userId = localStorage.getItem("nexora_retailer_user_id");
    return token && userId ? { id: userId, email: "" } : null;
  });
  const currentUserRef = useRef<UserSession | null>(currentUser);
  currentUserRef.current = currentUser;
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return Boolean(
      getAuthToken() ||
      getReferralAttributionFromUrl(new URL(window.location.href)),
    );
  });
  const [profile, setProfile] = useState<RetailerProfile>(() => {
    if (typeof window === "undefined") return emptyProfile;
    try {
      const cached = localStorage.getItem("nexora_retailer_profile");
      return cached ? JSON.parse(cached) : emptyProfile;
    } catch {
      return emptyProfile;
    }
  });
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [cart, setCart] = useState<CartLine[]>(() => readLocalCart());
  const cartRef = useRef<CartLine[]>([]);
  cartRef.current = cart;
  const guestCartSyncRef = useRef<Promise<{ guestCart: CartLine[]; unsyncedGuestCart: CartLine[] }> | null>(null);
  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const uniqueCartCount = cart.length;
  const [wishlist, setWishlist] = useState<string[]>(() => readLocalWishlist());
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>([]);
  const [dashboard, setDashboard] = useState<Record<string, unknown> | null>(null);
  const [linkedWholesaler, setLinkedWholesaler] = useState<Wholesaler | null>(null);
  const [storefrontReferralCode, setStorefrontReferralCode] = useState("");
  const [relationships, setRelationships] = useState<Record<string, "Connected">>({});
  const [storefrontError, setStorefrontError] = useState<string | null>(null);

  const syncSession = useCallback(async (silent = false) => {
    const token = getAuthToken();
    const urlAttribution =
      typeof window !== "undefined"
        ? getReferralAttributionFromUrl(new URL(window.location.href))
        : null;
    if (urlAttribution) saveReferralAttribution(urlAttribution, true);
    const storedAttribution = getStoredReferralAttribution();
    const activeReferral = urlAttribution || storedAttribution;
    const shouldShowLoading = !silent || Boolean(urlAttribution);
    if (urlAttribution) {
      setStorefrontError(null);
      setIsLoading(true);
    }
    let requestedReferralWholesaler: ApiWholesaler | null = null;
    let requestedReferralProducts: ApiProduct[] = [];
    let connectedByReferral = false;
    if (token && activeReferral) {
      try {
        const response = await api.getReferral(activeReferral.code);
        requestedReferralWholesaler = response?.data?.wholesaler ?? null;
        if (!requestedReferralWholesaler?.businessName?.trim()) {
          throw new Error("This invitation link is invalid or has no business name. Please ask your wholesaler for an updated link.");
        }
        const productsResponse = await api.getReferralProducts(activeReferral.code, { limit: 200 });
        requestedReferralProducts = Array.isArray(productsResponse?.data)
          ? productsResponse.data
          : Array.isArray((productsResponse as any)?.data?.products)
            ? (productsResponse as any).data.products
            : [];
        await api.switchWholesalerByReferral(activeReferral.code);
        connectedByReferral = true;
      } catch (error) {
        setProducts([]);
        setCategories([]);
        setLinkedWholesaler(null);
        setStorefrontReferralCode("");
        setRelationships({});
        setStorefrontError(
          error instanceof Error
            ? error.message
            : "This invitation link is invalid or inactive. Please ask your wholesaler for a new link.",
        );
        if (shouldShowLoading) setIsLoading(false);
        return;
      }
    }

    if (!token) {
      setCurrentUser(null);
      setProfile(emptyProfile);
      setDashboard(null);

      // Restore cart from local storage for guest
      const localCart = readLocalCart();
      setCart(localCart);
      cartRef.current = localCart;
      const localWishlist = readLocalWishlist();
      setWishlist(localWishlist);

      // Check if user came with a referral attribution
      if (urlAttribution) saveReferralAttribution(urlAttribution);
      const storedRef = urlAttribution || storedAttribution;
      if (storedRef?.code) {
        setProducts([]);
        setCategories([]);
        setLinkedWholesaler(null);
        setRelationships({});
        setStorefrontError(null);
        try {
          if (shouldShowLoading) setIsLoading(true);
          const refRes = await api.getReferral(storedRef.code);
          if (!refRes?.data?.wholesaler?.businessName?.trim()) {
            throw new Error("This invitation link is invalid or has no business name. Please ask your wholesaler for an updated link.");
          }
          const mappedWs = mapWholesaler(refRes.data.wholesaler);
          const referralCategories = Array.isArray(refRes.data.wholesaler.categoryDetails)
            ? refRes.data.wholesaler.categoryDetails.map(mapCategory)
            : [];
          const prodRes = await api.getReferralProducts(storedRef.code, { limit: 200 });
          const rawProducts = Array.isArray(prodRes?.data)
            ? prodRes.data
            : Array.isArray((prodRes as any)?.data?.products)
              ? (prodRes as any).data.products
              : [];

          if (mappedWs) {
            const wsId = String(mappedWs.id);
            mappedWs.id = wsId;
            if (!mappedWs.businessName) {
              throw new Error("This invitation link does not include the wholesaler's business name.");
            }
            setLinkedWholesaler(mappedWs);
            setStorefrontReferralCode(storedRef.code);
            setRelationships({ [wsId]: "Connected" });

            const publicProducts = rawProducts
              .filter((item: ApiProduct & { wholesaler?: { id?: string; _id?: string } }) => {
                const rawWholesalerId = item.wholesalerId;
                const productWholesalerId =
                  typeof rawWholesalerId === "object" && rawWholesalerId !== null
                    ? rawWholesalerId._id || rawWholesalerId.id
                    : rawWholesalerId || item.wholesaler?._id || item.wholesaler?.id;
                return !productWholesalerId || String(productWholesalerId) === wsId;
              })
              .map((item: ApiProduct, idx: number) => {
                const mapped = mapProduct(item, idx);
                return {
                  ...mapped,
                  wholesalerId: wsId,
                };
              });
            setProducts(publicProducts);
              setCategories(referralCategories);
          } else {
              setProducts([]);
              setCategories([]);
              setRelationships({});
              setStorefrontReferralCode("");
              setStorefrontError("This invitation link is invalid or inactive. Please ask your wholesaler for a new link.");
          }
        } catch (e) {
          const message = e instanceof Error
              ? e.message
              : "Could not load this wholesaler's store. Please try the invitation link again.";
          setProducts([]);
          setCategories([]);
          setLinkedWholesaler(null);
          setStorefrontReferralCode("");
          setRelationships({});
          setStorefrontError(message);
          console.warn("Could not load referral public catalog", e);
        } finally {
          if (shouldShowLoading) setIsLoading(false);
        }
      } else {
        setProducts([]);
        setCategories([]);
        setLinkedWholesaler(null);
        setStorefrontReferralCode("");
        setRelationships({});
        setStorefrontError(null);
      }
      return;
    }

    try {
      setStorefrontError(null);
      if (shouldShowLoading) setIsLoading(true);

      let userId = localStorage.getItem("nexora_retailer_user_id") || "";
      if (!currentUserRef.current || !userId) {
        const me = await api.getMe();
        const user = (me?.data as Record<string, any>) || {};
        const email = String(user["email"] || "");
        userId = String(user["_id"] || user["id"] || email || "retailer");
        localStorage.setItem("nexora_retailer_user_id", userId);
        const session = { id: userId, email };
        currentUserRef.current = session;
        setCurrentUser(session);
        const norm = normalizeProfile(user);
        setProfile(norm);
        try {
          localStorage.setItem("nexora_retailer_profile", JSON.stringify(norm));
        } catch {}
      }

      const fetchUserData = <T,>(resource: string, queryFn: () => Promise<T>, staleTime?: number) =>
        queryClient.fetchQuery({
          queryKey: retailerQueryKeys.resource(userId, resource),
          queryFn,
          ...(staleTime !== undefined && { staleTime }),
        });

      if (connectedByReferral) {
        await Promise.all(
          ["wholesaler", "products", "categories", "cart", "dashboard"].map((resource) =>
            queryClient.invalidateQueries({
              queryKey: retailerQueryKeys.resource(userId, resource),
            }),
          ),
        );
      }

      // Sync guest cart items only when the authenticated account can access their catalog.
      let guestCartSync = guestCartSyncRef.current;
      if (!guestCartSync) {
        guestCartSync = (async () => {
          const guestCart = readLocalCart();
          const unsyncedGuestCart: CartLine[] = [];
          const referralProductIds = activeReferral
            ? new Set(requestedReferralProducts.map((item) => String(item._id || item.id || "")))
            : null;
          for (const line of guestCart) {
            if (referralProductIds && !referralProductIds.has(line.productId)) {
              unsyncedGuestCart.push(line);
              continue;
            }
            try {
              await api.addToCart(line.productId, line.quantity, line.color, line.size);
            } catch (error) {
              unsyncedGuestCart.push(line);
              console.warn("Could not sync a guest cart item; preserving it for checkout.", error);
            }
          }
          if (guestCart.length > 0) saveLocalCart(unsyncedGuestCart);
          return { guestCart, unsyncedGuestCart };
        })();
        guestCartSyncRef.current = guestCartSync;
      }
      const { guestCart, unsyncedGuestCart } = await guestCartSync;
      if (guestCartSyncRef.current === guestCartSync) guestCartSyncRef.current = null;
      const guestWishlist = readLocalWishlist();
      const unsyncedGuestWishlist: string[] = [];
      for (const productId of guestWishlist) {
        try {
          await api.addToWishlist(productId);
        } catch (error) {
          unsyncedGuestWishlist.push(productId);
          console.warn("Could not sync a guest wishlist item; preserving it locally.", error);
        }
      }
      saveLocalWishlist(unsyncedGuestWishlist);

      const pathname = window.location.pathname.replace(/\/+$/, "") || "/";
      const loadDashboard = pathname === "/dashboard";
      const loadCatalog =
        pathname === "/" ||
        pathname === "/products" ||
        pathname === "/categories" ||
        pathname.startsWith("/products/") ||
        pathname.startsWith("/wholesalers");
      const loadProducts =
        loadDashboard ||
        loadCatalog ||
        pathname === "/cart" ||
        pathname === "/checkout" ||
        pathname === "/wishlist";
      const loadCategories = loadDashboard || loadCatalog;
      const loadCart = true;
      const loadWishlist = loadDashboard || loadCatalog || pathname === "/wishlist";
      const loadOrders =
        loadDashboard || pathname === "/orders" || pathname.startsWith("/orders/");
      const loadNotifications = true;
      const loadReturns = loadDashboard || pathname === "/orders";
      const [dashboardRes, wholesalerRes, productsRes, categoriesRes, cartRes, wishlistRes, ordersRes, notificationsRes, returnsRes] = await Promise.all([
        loadDashboard ? fetchUserData("dashboard", () => api.getDashboard()).catch(() => null) : Promise.resolve(null),
        fetchUserData("wholesaler", () => api.getConnectedWholesaler(), 60_000).catch(() => null),
        loadProducts ? fetchUserData("products", () => api.getProducts({ limit: 200 })).catch(() => ({ data: [] })) : Promise.resolve(null),
        loadCategories ? fetchUserData("categories", () => api.getCategories({ limit: 200 })).catch(() => ({ data: [] })) : Promise.resolve(null),
        loadCart ? fetchUserData("cart", () => api.getCart()).catch((error) => {
          console.warn("Could not load the retailer cart; preserving the local cart.", error);
          return null;
        }) : Promise.resolve(null),
        loadWishlist ? fetchUserData("wishlist", () => api.getWishlist()).catch(() => ({ data: [] })) : Promise.resolve(null),
        loadOrders ? fetchUserData("orders", () => api.getOrders({ limit: 200 })).catch(() => ({ data: [] })) : Promise.resolve(null),
        loadNotifications ? fetchUserData("notifications", () => api.getNotifications()).catch(() => ({ data: [] })) : Promise.resolve(null),
        loadReturns ? fetchUserData("returns", () => api.getReturns()).catch(() => ({ data: [] })) : Promise.resolve(null),
      ]);

      const connectedWholesalerData = mapWholesaler((wholesalerRes as { data?: ApiWholesaler } | null)?.data ?? null);
      const referralWholesalerData = mapWholesaler(requestedReferralWholesaler);
      const storefrontWholesalerData = referralWholesalerData || connectedWholesalerData;
      if (loadDashboard) {
        setDashboard((dashboardRes as { data?: Record<string, unknown> } | null)?.data ?? null);
      }
      setLinkedWholesaler(storefrontWholesalerData);
      setStorefrontReferralCode(activeReferral?.code || "");
      if (connectedWholesalerData) {
        setRelationships({ [connectedWholesalerData.id]: "Connected" });
      } else {
        setRelationships({});
      }

      const referralCategoryDetails = requestedReferralWholesaler?.categoryDetails;
      const nextCategories = activeReferral && Array.isArray(referralCategoryDetails)
        ? referralCategoryDetails.map(mapCategory)
        : Array.isArray((categoriesRes as { data?: ApiCategory[] })?.data)
          ? ((categoriesRes as { data?: ApiCategory[] }).data || []).map(mapCategory)
          : [];
      if (loadCategories) setCategories(nextCategories);

      const categoryMap = new Map<string, string>();
      nextCategories.forEach((c) => {
        categoryMap.set(c.id, c.name);
        categoryMap.set(c.id.toLowerCase(), c.name);
        categoryMap.set(c.name, c.name);
        categoryMap.set(c.name.toLowerCase(), c.name);
      });

      const sourceProducts = activeReferral
        ? requestedReferralProducts
        : Array.isArray((productsRes as { data?: ApiProduct[] })?.data)
          ? (productsRes as { data?: ApiProduct[] }).data || []
          : [];
      const storefrontWholesalerId = String(referralWholesalerData?.id || connectedWholesalerData?.id || "");
      const nextProducts = sourceProducts
        .filter((item) => {
          const rawWholesalerId = item.wholesalerId;
          const productWholesalerId = typeof rawWholesalerId === "object" && rawWholesalerId !== null
            ? rawWholesalerId._id || rawWholesalerId.id
            : rawWholesalerId;
          return !storefrontWholesalerId || !productWholesalerId || String(productWholesalerId) === storefrontWholesalerId;
        })
        .map((item, index) => {
            const product = mapProduct(item, index, categoryMap);
            return {
              ...product,
              wholesalerId: product.wholesalerId === "connected-wholesaler" ? storefrontWholesalerId : product.wholesalerId,
            };
          })
      if (loadProducts) setProducts(nextProducts);

      if (loadCart) {
        const catalogProductIds = new Set(nextProducts.map((product) => product.id));
        const isInActiveCatalog = (line: CartLine) =>
          !loadProducts || catalogProductIds.has(line.productId);
        if (cartRes) {
          const cartItems = ((cartRes as { data?: { items?: Array<{ _id?: string; productId: string | { _id?: string; id?: string }; quantity: number; color?: string; size?: string }> } }).data?.items || []) as Array<{ _id?: string; productId: string | { _id?: string; id?: string }; quantity: number; color?: string; size?: string }>;
          const mappedCart = cartItems.map((item) => ({
            ...(item._id ? { cartItemId: item._id } : {}),
            productId: String(
              typeof item.productId === "object"
                ? item.productId?._id || item.productId?.id || ""
                : item.productId,
            ),
            quantity: Number(item.quantity || 0),
            ...(item.color ? { color: item.color } : {}),
            ...(item.size ? { size: item.size } : {}),
          })).filter(isInActiveCatalog);
          for (const line of unsyncedGuestCart.filter(isInActiveCatalog)) {
            const existing = mappedCart.find(
              (item) => item.productId === line.productId
                && String(item.color || "") === String(line.color || "")
                && String(item.size || "") === String(line.size || ""),
            );
            if (existing) existing.quantity += line.quantity;
            else mappedCart.push(line);
          }
          setCart(mappedCart);
          cartRef.current = mappedCart;
          saveLocalCart(unsyncedGuestCart);
        } else {
          const preservedCart = (cartRef.current.length ? [...cartRef.current] : []).filter(isInActiveCatalog);
          for (const line of guestCart) {
            if (!isInActiveCatalog(line)) continue;
            const existing = preservedCart.find(
              (item) => item.productId === line.productId
                && String(item.color || "") === String(line.color || "")
                && String(item.size || "") === String(line.size || ""),
            );
            if (!existing) preservedCart.push(line);
            else existing.quantity = Math.max(existing.quantity, line.quantity);
          }
          setCart(preservedCart);
          cartRef.current = preservedCart;
        }
      }

      if (loadWishlist) {
        const wishlistItems = ((wishlistRes as { data?: Array<{ _id?: string; productId?: string }> } | null)?.data || []) as Array<{ _id?: string; productId?: string }>;
        const serverWishlist = wishlistItems.map((item) => String(item.productId || item._id || ""));
        const mergedWishlist = [...new Set([...serverWishlist, ...unsyncedGuestWishlist])];
        setWishlist(mergedWishlist);
        saveLocalWishlist(unsyncedGuestWishlist);
      }

      if (loadOrders) {
        setOrders(getApiOrderItems(ordersRes as { data?: ApiOrder[] | ApiOrderListData } | null).map(mapOrder));
      }

      if (loadNotifications) {
        const nextNotifications = Array.isArray((notificationsRes as { data?: ApiNotification[] })?.data)
          ? ((notificationsRes as { data?: ApiNotification[] }).data || []).map(mapNotification)
          : [];
        setNotifications(nextNotifications);
      }

      if (loadReturns) {
        const nextReturns = Array.isArray((returnsRes as any)?.data) ? (returnsRes as any).data : [];
        setReturns(nextReturns);
      }
    } catch (error) {
      console.warn("Unable to sync retailer session", error);
      clearAuthToken();
      localStorage.removeItem("nexora_retailer_profile");
      localStorage.removeItem("nexora_retailer_user_id");
      setCurrentUser(null);
      setProfile(emptyProfile);
      setDashboard(null);
      setLinkedWholesaler(null);
      setStorefrontReferralCode("");
      setRelationships({});
    } finally {
      if (shouldShowLoading) setIsLoading(false);
    }
  }, [queryClient]);

  const refreshOrders = useCallback(async () => {
    const token = getAuthToken();
    if (!token) return;
    try {
      const userId = currentUser?.id || localStorage.getItem("nexora_retailer_user_id");
      if (userId) {
        await queryClient.invalidateQueries({
          queryKey: retailerQueryKeys.resource(userId, "orders"),
        });
      }
      const ordersRes = await api.getOrders({ limit: 200 }).catch(() => null);
      if (ordersRes) {
        if (userId) {
          queryClient.setQueryData(retailerQueryKeys.resource(userId, "orders"), ordersRes);
        }
        setOrders(getApiOrderItems(ordersRes).map(mapOrder));
      }
    } catch {
      // Silent catch for background polling
    }
  }, [currentUser?.id, queryClient]);

  const refreshLinkedWholesaler = useCallback(async () => {
    try {
      const token = getAuthToken();
      if (token) {
        const userId =
          currentUser?.id ||
          localStorage.getItem("nexora_retailer_user_id");
        if (userId) {
          await queryClient.invalidateQueries({
            queryKey: retailerQueryKeys.resource(userId, "wholesaler"),
          });
        }
        const response = await api.getConnectedWholesaler();
        if (userId) {
          queryClient.setQueryData(
            retailerQueryKeys.resource(userId, "wholesaler"),
            response,
          );
        }
        const connectedWholesaler = mapWholesaler(response?.data ?? null);
        setLinkedWholesaler(connectedWholesaler);
        if (connectedWholesaler?.available === false) {
          setProducts([]);
          setCategories([]);
          if (userId) {
            queryClient.removeQueries({
              queryKey: retailerQueryKeys.resource(userId, "products"),
            });
            queryClient.removeQueries({
              queryKey: retailerQueryKeys.resource(userId, "categories"),
            });
          }
        }
        return;
      }

      const referralCode = getStoredReferralAttribution()?.code;
      if (!referralCode) return;
      const normalizedCode = referralCode.trim().toUpperCase();
      await queryClient.invalidateQueries({
        queryKey: ["public", "referral", normalizedCode],
      });
      const response = await api.getReferral(referralCode);
      const referralWholesaler = response?.data?.wholesaler;
      setLinkedWholesaler(mapWholesaler(referralWholesaler ?? null));
      if (Array.isArray(referralWholesaler?.categoryDetails)) {
        setCategories(referralWholesaler.categoryDetails.map(mapCategory));
      }
    } catch (error) {
      console.warn("Could not refresh the connected wholesaler storefront theme", error);
    }
  }, [currentUser?.id, queryClient]);

  const refreshCatalog = useCallback(async () => {
    const token = getAuthToken();
    const userId =
      currentUser?.id ||
      localStorage.getItem("nexora_retailer_user_id");
    if (!token || !userId) return;

    try {
      const [productsRes, categoriesRes] = await Promise.all([
        queryClient.fetchQuery({
          queryKey: retailerQueryKeys.resource(userId, "products"),
          queryFn: () => api.getProducts({ limit: 200 }),
        }),
        queryClient.fetchQuery({
          queryKey: retailerQueryKeys.resource(userId, "categories"),
          queryFn: () => api.getCategories({ limit: 200 }),
        }),
      ]);
      const nextCategories = Array.isArray(categoriesRes?.data)
        ? categoriesRes.data.map(mapCategory)
        : [];
      setCategories(nextCategories);

      const categoryMap = new Map<string, string>();
      nextCategories.forEach((category) => {
        categoryMap.set(category.id, category.name);
        categoryMap.set(category.id.toLowerCase(), category.name);
        categoryMap.set(category.name, category.name);
        categoryMap.set(category.name.toLowerCase(), category.name);
      });

      const nextProducts = Array.isArray(productsRes?.data)
        ? productsRes.data.map((item, index) => {
            const product = mapProduct(item, index, categoryMap);
            return {
              ...product,
              wholesalerId:
                product.wholesalerId === "connected-wholesaler"
                  ? linkedWholesaler?.id || ""
                  : product.wholesalerId,
            };
          })
        : [];
      setProducts(nextProducts);
    } catch (error) {
      console.warn("Could not refresh the retailer catalog", error);
    }
  }, [currentUser?.id, linkedWholesaler?.id, queryClient]);

  useEffect(() => {
    void syncSession();

    const interval = setInterval(() => {
      const path = window.location.pathname;
      if (path === "/dashboard" || path === "/orders" || path.startsWith("/orders/")) {
        void refreshOrders();
      }
    }, 30000);
    const themeInterval = setInterval(() => {
      void refreshLinkedWholesaler();
    }, 60000);
    const catalogInterval = setInterval(() => {
      const path = window.location.pathname;
      if (
        path === "/" ||
        path === "/products" ||
        path === "/categories" ||
        path.startsWith("/products/") ||
        path.startsWith("/wholesalers")
      ) {
        void refreshCatalog();
      }
    }, 30000);

    const handleFocus = () => {
      if (document.visibilityState === "hidden") return;
      void refreshLinkedWholesaler();
      const path = window.location.pathname;
      if (path === "/dashboard" || path === "/orders" || path.startsWith("/orders/")) {
        void refreshOrders();
      }
      if (
        path === "/" ||
        path === "/products" ||
        path === "/categories" ||
        path.startsWith("/products/") ||
        path.startsWith("/wholesalers")
      ) {
        void refreshCatalog();
      }
    };
    const handleNavigation = () => {
      if (getAuthToken()) void syncSession(true);
    };

    window.addEventListener("focus", handleFocus);
    window.addEventListener("popstate", handleNavigation);
    document.addEventListener("visibilitychange", handleFocus);

    return () => {
      clearInterval(interval);
      clearInterval(themeInterval);
      clearInterval(catalogInterval);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("popstate", handleNavigation);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [syncSession, refreshOrders, refreshLinkedWholesaler, refreshCatalog]);

  const linkedWholesalerId = linkedWholesaler?.id || "";
  const unread = notifications.filter((item) => item.unread).length;
  const invalidateUserData = useCallback((...resources: string[]) => {
    if (!currentUser?.id) return;
    resources.forEach((resource) => {
      void queryClient.invalidateQueries({
        queryKey: retailerQueryKeys.resource(currentUser.id, resource),
      });
    });
  }, [currentUser?.id, queryClient]);

  const logout = useCallback(async () => {
    const registrationComplete = hasCompletedRetailerRegistration();
    try {
      await api.logout().catch(() => undefined);
    } finally {
      queryClient.clear();
      queryClient.clear();
      clearAuthToken();
      localStorage.removeItem("nexora_retailer_profile");
      localStorage.removeItem("nexora_retailer_user_id");
      localStorage.clear();
      sessionStorage.clear();
      if (registrationComplete) markRetailerRegistrationComplete();
      setCurrentUser(null);
      setProfile(emptyProfile);
      setProducts([]);
      setCategories([]);
      setOrders([]);
      setCart([]);
      setWishlist([]);
      setNotifications([]);
      setDashboard(null);
      setLinkedWholesaler(null);
      setStorefrontReferralCode("");
      setRelationships({});
      toast.success("Signed out successfully");
    }
  }, [queryClient]);

  const login = useCallback(async (identifier: string, password?: string, targetWholesalerId?: string) => {
    const normalized = identifier.trim();
    const isPhone = /^\d{10}$/.test(normalized);
    const loginPayload: Parameters<typeof api.login>[0] = {};
    if (normalized.includes("@")) loginPayload.email = normalized;
    else if (!isPhone) loginPayload.loginId = normalized;
    else {
      loginPayload.mobile = normalized;
      loginPayload.phone = normalized;
    }
    if (password) loginPayload.password = password;

    const result = await api.login(loginPayload);
    const token = result?.data?.token || result?.data?.accessToken;
    if (token) {
      setAuthToken(token);
    }

    if (targetWholesalerId) {
      await api.acceptInvitation(targetWholesalerId).catch(() => undefined);
    }

    await syncSession();
    toast.success("Signed in successfully");
  }, [syncSession]);

  const connectWholesaler = useCallback(async (wholesalerId: string, showToast = true) => {
    const token = wholesalerId || new URLSearchParams(window.location.search).get("invite") || new URLSearchParams(window.location.search).get("token");
    if (token) {
      await api.acceptInvitation(token).catch(() => undefined);
    }
    invalidateUserData("wholesaler", "products", "categories", "dashboard");
    await syncSession(true);
    if (showToast) {
      toast.success("Wholesaler connection updated");
    }
  }, [invalidateUserData, syncSession]);

  const [addedToCartProduct, setAddedToCartProduct] = useState<{ product: Product; quantity: number; color?: string; size?: string } | null>(null);

  const clearAddedToCartProduct = useCallback(() => {
    setAddedToCartProduct(null);
  }, []);

  const addToCart = useCallback(async (id: string, q?: number, color?: string, size?: string) => {
    const product = products.find((item) => item.id === id);
    if (!product) return false;

    if (product.sizes?.length && !size) {
      toast.error('Please choose a size before adding this product to cart');
      return false;
    }
    if (size && !product.sizes?.some((option) => option.toLowerCase() === size.toLowerCase())) {
      toast.error('The selected size is not available for this product');
      return false;
    }
    if (product.colors?.length && !color) {
      toast.error('Please choose a color before adding this product to cart');
      return false;
    }
    if (product.stock <= 0) {
      toast.error(`${product.name} is currently out of stock`);
      return false;
    }

    const minQty = Math.max(1, Math.ceil(product.moq || 1));
    const quantity = Math.max(minQty, typeof q === 'number' && Number.isInteger(q) ? q : minQty);
    const productCartQuantity = cartRef.current
      .filter((item) => item.productId === id)
      .reduce((total, item) => total + item.quantity, 0);
    if (productCartQuantity + quantity > product.stock) {
      toast.error(`Only ${Math.max(0, product.stock - productCartQuantity)} units remain`);
      return false;
    }
    const availableSizeStock = size
      ? product.sizeStocks?.find((entry) => entry.size.toLowerCase() === size.toLowerCase())?.stock
      : undefined;
    const sizeCartQuantity = size
      ? cartRef.current.filter((item) => item.productId === id && item.size?.toLowerCase() === size.toLowerCase())
        .reduce((total, item) => total + item.quantity, 0)
      : 0;
    if (availableSizeStock !== undefined && sizeCartQuantity + quantity > availableSizeStock) {
      toast.error(`Only ${Math.max(0, availableSizeStock - sizeCartQuantity)} units remain in size ${size}`);
      return false;
    }
    const token = getAuthToken();

    const applyCartUpdateAndToast = (persistForGuest: boolean, cartItemId?: string) => {
      const currentCart = cartRef.current;
      const existing = currentCart.find(
        (item) => item.productId === id
          && String(item.color || '') === String(color || '')
          && String(item.size || '') === String(size || '')
      );
      let nextCart: CartLine[];
      if (existing) {
        nextCart = currentCart.map((item) =>
          item.productId === id && String(item.color || '') === String(color || '') && String(item.size || '') === String(size || '')
            ? { ...item, ...(cartItemId ? { cartItemId } : {}), quantity: item.quantity + quantity }
            : item
        );
      } else {
        nextCart = [...currentCart, { productId: id, quantity, ...(color ? { color } : {}), ...(size ? { size } : {}), ...(cartItemId ? { cartItemId } : {}) }];
      }
      cartRef.current = nextCart;
      if (persistForGuest) saveLocalCart(nextCart);
      const updatedTotalCount = nextCart.reduce((sum, item) => sum + item.quantity, 0);
      setCart(nextCart);
      setAddedToCartProduct({ product, quantity, ...(color ? { color } : {}), ...(size ? { size } : {}) });
      toast.success(
        `${product.name}${[size, color].filter(Boolean).length ? ` (${[size, color].filter(Boolean).join(', ')})` : ''} added to cart! Cart (${updatedTotalCount})`,
        {
          description: `Total items in cart: ${updatedTotalCount}`,
        }
      );
    };

    if (token && relationships[product.wholesalerId] === "Connected") {
      try {
        const response = await api.addToCart(id, quantity, color, size);
        const matchingLine = response.data?.items?.find((item: any) => (
          String(item.productId?._id || item.productId) === id
          && String(item.color || '') === String(color || '')
          && String(item.size || '') === String(size || '')
        ));
        invalidateUserData("cart");
        applyCartUpdateAndToast(false, matchingLine?._id);
        return true;
      } catch (err: any) {
        if (err?.status === 401) {
          clearAuthToken();
          setCurrentUser(null);
          applyCartUpdateAndToast(true);
          return true;
        } else {
          const msg = err?.message || err?.data?.message || "Failed to add to cart";
          toast.error(msg);
          return false;
        }
      }
    } else {
      applyCartUpdateAndToast(true);
      if (token) {
        toast.info("This item is saved in this browser. Checkout requires an active connection with its wholesaler.");
      }
      return true;
    }
  }, [invalidateUserData, products, relationships]);

  const setQuantity = useCallback(async (id: string, q: number, color?: string, size?: string, cartItemId?: string) => {
    const product = products.find((item) => item.id === id);
    const minQty = Math.max(1, Math.ceil(product?.moq || 1));
    const nextQty = Math.max(minQty, Number.isInteger(q) ? q : minQty);
    const matchesLine = (item: CartLine) => item.productId === id
      && String(item.color || '') === String(color || '')
      && String(item.size || '') === String(size || '');
    if (product) {
      const otherProductQuantity = cartRef.current
        .filter((item) => item.productId === id && !matchesLine(item))
        .reduce((total, item) => total + item.quantity, 0);
      if (otherProductQuantity + nextQty > product.stock) {
        toast.error(`Only ${Math.max(0, product.stock - otherProductQuantity)} units remain`);
        return;
      }
      const selectedSizeStock = size
        ? product.sizeStocks?.find((entry) => entry.size.toLowerCase() === size.toLowerCase())?.stock
        : undefined;
      const otherSizeQuantity = size
        ? cartRef.current
          .filter((item) => item.productId === id && item.size?.toLowerCase() === size.toLowerCase() && !matchesLine(item))
          .reduce((total, item) => total + item.quantity, 0)
        : 0;
      if (selectedSizeStock !== undefined && otherSizeQuantity + nextQty > selectedSizeStock) {
        toast.error(`Only ${Math.max(0, selectedSizeStock - otherSizeQuantity)} units remain in size ${size}`);
        return;
      }
    }
    const nextCart = cartRef.current.map((item) => (matchesLine(item) ? { ...item, quantity: nextQty } : item));
    cartRef.current = nextCart;
    const token = getAuthToken();
    const canSyncWithAccount = Boolean(token && product && relationships[product.wholesalerId] === "Connected");
    if (!canSyncWithAccount) saveLocalCart(nextCart);
    setCart(nextCart);
    if (token) {
      try {
        await api.updateCartItem(cartItemId || id, nextQty);
        invalidateUserData("cart");
      } catch (err: any) {
        if (err?.status === 401) {
          clearAuthToken();
          setCurrentUser(null);
          saveLocalCart(nextCart);
        } else {
          toast.error(err?.message || "Failed to update cart");
        }
      }
    }
  }, [invalidateUserData, products, relationships]);

  const removeCart = useCallback(async (id: string, color?: string, size?: string, cartItemId?: string) => {
    const matchesLine = (item: CartLine) => item.productId === id
      && String(item.color || '') === String(color || '')
      && String(item.size || '') === String(size || '');
    const nextCart = cartRef.current.filter((item) => !matchesLine(item));
    cartRef.current = nextCart;
    const token = getAuthToken();
    const product = products.find((item) => item.id === id);
    const canSyncWithAccount = Boolean(token && product && relationships[product.wholesalerId] === "Connected");
    if (!canSyncWithAccount) saveLocalCart(nextCart);
    setCart(nextCart);
    if (token) {
      try {
        await api.removeCartItem(cartItemId || id);
        invalidateUserData("cart");
      } catch (err: any) {
        if (err?.status === 401) {
          clearAuthToken();
          setCurrentUser(null);
          saveLocalCart(nextCart);
        } else {
          toast.error(err?.message || "Failed to remove item");
        }
      }
    }
  }, [invalidateUserData, products, relationships]);

  const toggleWishlist = useCallback(async (id: string) => {
    const isWished = wishlist.includes(id);
    const product = products.find((item) => item.id === id);
    const canSyncWithAccount = Boolean(
      getAuthToken() &&
      product &&
      relationships[product.wholesalerId] === "Connected",
    );
    if (!canSyncWithAccount) {
      const nextWishlist = isWished
        ? wishlist.filter((item) => item !== id)
        : [...wishlist, id];
      setWishlist(nextWishlist);
      saveLocalWishlist(nextWishlist);
      return;
    }
    try {
      if (isWished) {
        await api.removeFromWishlist(id);
        invalidateUserData("wishlist");
        setWishlist((current) => current.filter((item) => item !== id));
        saveLocalWishlist(readLocalWishlist().filter((productId) => productId !== id));
      } else {
        await api.addToWishlist(id);
        invalidateUserData("wishlist");
        setWishlist((current) => [...new Set([...current, id])]);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to update wishlist");
    }
  }, [invalidateUserData, products, relationships, wishlist]);

  const saveProfile = useCallback(async (profileInput: RetailerProfile) => {
    await api.updateBusinessProfile({
      ownerName: profileInput.ownerName,
      phone: profileInput.phone,
      businessName: profileInput.businessName,
      businessType: profileInput.businessType,
      category: profileInput.category,
      address: profileInput.address,
      city: profileInput.city,
      state: profileInput.state,
      pincode: profileInput.pincode,
      gstStatus: profileInput.gstRegistered ? "REGISTERED" : "UNREGISTERED",
      gstin: profileInput.gstNumber,
    });
    setProfile(profileInput);
    try {
      localStorage.setItem("nexora_retailer_profile", JSON.stringify(profileInput));
    } catch {}
    invalidateUserData("profile", "dashboard");
    await syncSession(true);
    toast.success("Retailer profile saved");
  }, [invalidateUserData, syncSession]);

  const placeOrder = useCallback(async (paymentMethod = "UPI", couponCode?: string, expectedQuoteHash?: string, wholesalerId?: string, idempotencyKey?: string) => {
    if (!cart.length) {
      throw new Error("Your cart is empty");
    }

    const shippingAddress = {
      addressLine1: profile.address || "Main Market Road",
      city: profile.city || "New Delhi",
      state: profile.state || "Delhi",
      postalCode: profile.pincode || "110001",
      pincode: profile.pincode || "110001",
      country: "India",
      contactName: profile.ownerName || "Retailer contact",
      phone: profile.phone || "",
    };

    try {
      setIsLoading(true);
      await api.checkout({
        items: cart.map((line) => ({
          productId: line.productId,
          quantity: line.quantity,
          ...(line.color ? { color: line.color } : {}),
          ...(line.size ? { size: line.size } : {}),
        })),
        ...(wholesalerId ? { wholesalerId } : {}),
        shippingAddress,
        paymentMethod,
        ...(couponCode ? { couponCode } : {}),
        ...(expectedQuoteHash ? { expectedQuoteHash } : {}),
        ...(idempotencyKey ? { idempotencyKey } : {}),
      });

      setCart([]);
      cartRef.current = [];
      saveLocalCart([]);
      invalidateUserData("cart", "orders", "products", "dashboard");
      await syncSession(true);
      toast.success("Wholesale order placed successfully!");
      return true;
    } finally {
      setIsLoading(false);
    }
  }, [cart, invalidateUserData, profile, syncSession]);

  const markRead = useCallback(() => {
    setNotifications((current) => current.map((item) => ({ ...item, unread: false })));
  }, []);

  const addRecentlyViewed = useCallback((id: string) => {
    if (!id) return;
    setRecentlyViewed((current) => {
      if (current[0] === id) return current;
      return [id, ...current.filter((item) => item !== id)].slice(0, 12);
    });
  }, []);

  const value = useMemo<Store>(
    () => ({
      currentUser,
      isLoggedIn: Boolean(currentUser && getAuthToken()),
      isLoading,
      linkedWholesalerId,
      linkedWholesaler,
      storefrontReferralCode,
      storefrontError,
      connectedWholesalers: linkedWholesaler ? [linkedWholesaler] : [],
      products,
      categories,
      cart,
      cartCount,
      uniqueCartCount,
      wishlist,
      relationships,
      orders,
      refreshData: syncSession,
      returns,
      retailerProfile: profile,
      unread,
      notifications,
      recentlyViewed,
      dashboard,
      addedToCartProduct,
      clearAddedToCartProduct,
      login,
      logout,
      connectWholesaler,
      addToCart,
      setQuantity,
      removeCart,
      toggleWishlist,
      saveProfile,
      placeOrder,
      markRead,
      addRecentlyViewed,
      refreshOrders,
    }),
    [currentUser, isLoading, linkedWholesalerId, linkedWholesaler, storefrontReferralCode, storefrontError, products, categories, cart, cartCount, uniqueCartCount, wishlist, relationships, orders, returns, profile, unread, notifications, recentlyViewed, dashboard, addedToCartProduct, clearAddedToCartProduct, login, logout, connectWholesaler, addToCart, setQuantity, removeCart, toggleWishlist, saveProfile, placeOrder, markRead, addRecentlyViewed, refreshOrders, syncSession]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export const useStore = () => {
  const value = useContext(StoreContext);
  if (!value) throw new Error("StoreProvider missing");
  return value;
};
