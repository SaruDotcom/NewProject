'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Tag,
  X,
  LayoutGrid,
  List,
  ShieldCheck,
  DollarSign,
  Layers,
  Palette,
  Sliders,
  AlertCircle,
  HelpCircle,
  Sparkles
} from 'lucide-react';
import { useWholesaler } from '@/context/WholesalerContext';
import { Product, Category, WholesaleTier, CustomAttribute } from '@/lib/types';
import { getCategoryAttributeSchema, CategoryAttributeDef } from '@/lib/categoryAttributes';
const BulkProductUpload = React.lazy(() => import('@/components/products/BulkProductUpload'));
import { ProductImage } from '@/components/products/ProductImage';
import BusinessActivationNotice from '@/components/activation/BusinessActivationNotice';
import api from '@/lib/api';
import type { ApiErrorDetail } from '@/lib/api';

const COLOR_PALETTE = [
  { name: 'Red', hex: '#EF4444' },
  { name: 'Orange', hex: '#F97316' },
  { name: 'Yellow', hex: '#FACC15' },
  { name: 'Green', hex: '#10B981' },
  { name: 'Teal', hex: '#14B8A6' },
  { name: 'Blue', hex: '#3B82F6' },
  { name: 'Navy', hex: '#1E3A8A' },
  { name: 'Purple', hex: '#A855F7' },
  { name: 'Pink', hex: '#EC4899' },
  { name: 'Magenta', hex: '#D946EF' },
  { name: 'Brown', hex: '#854D0E' },
  { name: 'Tan', hex: '#D2B48C' },
  { name: 'Maroon', hex: '#800000' },
  { name: 'Olive', hex: '#84CC16' },
  { name: 'Gold', hex: '#EAB308' },
  { name: 'Silver', hex: '#E5E7EB' },
  { name: 'Beige', hex: '#F5F5DC' },
  { name: 'Peach', hex: '#FFDAB9' },
  { name: 'Lavender', hex: '#E6E6FA' },
  { name: 'Cream', hex: '#FFFDD0' },
  { name: 'Black', hex: '#1F2937' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Gray', hex: '#6B7280' },
];

const getColorHex = (value: string) => {
  const normalized = value.trim().toLowerCase();
  const alias = normalized === 'grey' || normalized === 'space grey'
    ? 'gray'
    : normalized === 'navy blue'
      ? 'navy'
      : normalized;
  const paletteColor = COLOR_PALETTE.find((color) => color.name.toLowerCase() === alias);
  if (paletteColor) return paletteColor.hex;
  const hexMatch = value.trim().match(/^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (!hexMatch) return '#94A3B8';

  const digits = hexMatch[1];
  return digits.length <= 4
    ? `#${digits.slice(0, 3).split('').map((digit) => `${digit}${digit}`).join('')}`.toUpperCase()
    : `#${digits.slice(0, 6)}`.toUpperCase();
};

const getColorName = (value: string) => {
  const normalized = value.trim().toLowerCase();
  const alias = normalized === 'grey' || normalized === 'space grey'
    ? 'gray'
    : normalized === 'navy blue'
      ? 'navy'
      : normalized;
  const namedColor = COLOR_PALETTE.find((color) => color.name.toLowerCase() === alias);
  if (namedColor) return namedColor.name;

  const hexMatch = value.trim().match(/^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (!hexMatch) return value.trim() || 'Custom';

  const hex = getColorHex(value).slice(1);
  const rgb = hex.match(/.{2}/g)?.map((part) => parseInt(part, 16));
  if (!rgb) return 'Custom';

  return COLOR_PALETTE.reduce(
    (closest, color) => {
      const candidateRgb = color.hex.slice(1).match(/.{2}/g)?.map((part) => parseInt(part, 16));
      if (!candidateRgb) return closest;

      const distance = rgb.reduce(
        (total, channel, index) => total + (channel - candidateRgb[index]) ** 2,
        0,
      );
      return distance < closest.distance ? { name: color.name, distance } : closest;
    },
    { name: 'Custom', distance: Number.POSITIVE_INFINITY },
  ).name;
};

const isColorAttribute = (key: string) => {
  const normalized = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  return /^(?:colou?rs?|available colou?rs?|colou?rs? available|product colou?rs?|colou?r names?)$/.test(normalized);
};

const hasColorAttribute = (key: string) => /colou?rs?/i.test(key);

const formatColorAttributeValue = (value: unknown): string => {
  if (Array.isArray(value)) return value.map(formatColorAttributeValue).join(', ');
  if (typeof value !== 'string') return String(value ?? '');
  return value.replace(/#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b/gi, getColorName);
};

type ProductImageSelection = {
  id: string;
  previewUrl: string;
  url?: string;
  file?: File;
  detectedColor?: string | null;
};

const getProductColorNames = (product: Product) => {
  const values = [
    product.colors || [],
    ...Object.entries(product.categoryAttributes || {})
      .filter(([key]) => isColorAttribute(key))
      .map(([, value]) => value),
    ...(product.additionalOptions || [])
      .filter((option) => isColorAttribute(option.name))
      .map((option) => option.value),
  ].flatMap((value) => {
    if (Array.isArray(value)) return value;
    return typeof value === 'string' ? value.split(/[;,|]/) : [value];
  });

  const seen = new Set<string>();
  return values
    .map((value) => getColorName(String(value).trim()))
    .filter((name) => {
      const key = name.toLowerCase();
      if (!name || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

async function detectImageColor(file: File): Promise<string | null> {
  if (typeof createImageBitmap !== 'function') return null;
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    bitmap.close();
    return null;
  }

  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const samples: Array<{ red: number; green: number; blue: number; saturation: number; weight: number }> = [];
  for (let y = 4; y < 28; y += 1) {
    for (let x = 4; x < 28; x += 1) {
      const index = (y * canvas.width + x) * 4;
      if (pixels[index + 3] < 128) continue;
      const red = pixels[index];
      const green = pixels[index + 1];
      const blue = pixels[index + 2];
      const maximum = Math.max(red, green, blue);
      const minimum = Math.min(red, green, blue);
      const distanceFromCenter = Math.hypot(x - 16, y - 16) / 17;
      samples.push({
        red,
        green,
        blue,
        saturation: maximum === 0 ? 0 : (maximum - minimum) / maximum,
        weight: 1 - distanceFromCenter * 0.45,
      });
    }
  }
  if (!samples.length) return null;

  const saturatedSamples = samples.filter((sample) => sample.saturation > 0.18);
  const foregroundSamples = saturatedSamples.length > samples.length * 0.08 ? saturatedSamples : samples;
  const buckets = new Map<string, { weight: number; red: number; green: number; blue: number }>();
  for (const sample of foregroundSamples) {
    const key = [sample.red, sample.green, sample.blue].map((value) => Math.round(value / 32)).join(',');
    const bucket = buckets.get(key) || { weight: 0, red: 0, green: 0, blue: 0 };
    bucket.weight += sample.weight;
    bucket.red += sample.red * sample.weight;
    bucket.green += sample.green * sample.weight;
    bucket.blue += sample.blue * sample.weight;
    buckets.set(key, bucket);
  }
  const dominant = [...buckets.values()].sort((left, right) => right.weight - left.weight)[0];
  if (!dominant) return null;

  const detected = [dominant.red / dominant.weight, dominant.green / dominant.weight, dominant.blue / dominant.weight];
  return `#${detected.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

function ColorPicker({
  colors,
  onChange,
}: {
  colors: string[];
  onChange: (colors: string[]) => void;
}) {
  const [colorDraft, setColorDraft] = useState('#10B981');

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex h-10 items-center gap-2 rounded-lg border border-tradeflow-gray-200 bg-white px-3 text-xs font-semibold text-gray-700">
          <input
            aria-label="Choose custom product color"
            type="color"
            value={colorDraft}
            onChange={(event) => setColorDraft(event.target.value.toUpperCase())}
            className="size-6 cursor-pointer border-0 bg-transparent p-0"
          />
          Custom color
        </label>
        <button
          type="button"
          onClick={() => {
            if (!colors.some((color) => getColorHex(color).toLowerCase() === colorDraft.toLowerCase())) {
              onChange([...colors, colorDraft]);
            }
          }}
          className="h-10 rounded-lg bg-tradeflow-green px-4 text-xs font-bold text-tradeflow-navy transition hover:bg-tradeflow-green-hover"
        >
          <Plus className="mr-1 inline size-3.5" />
          Add Color
        </button>
      </div>
      {colors.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {colors.map((color, index) => (
            <div key={`${color}-${index}`} className="inline-flex items-center gap-2 rounded-lg border border-tradeflow-gray-200 bg-white px-2.5 py-1.5 text-xs">
              <span className="size-5 rounded-full border border-black/15" style={{ backgroundColor: getColorHex(color) }} />
              <span className="min-w-16 font-semibold text-gray-700">{getColorName(color)}</span>
              <input
                type="color"
                aria-label={`Edit ${getColorName(color)} color`}
                value={getColorHex(color)}
                onChange={(event) => onChange(colors.map((value, colorIndex) => colorIndex === index ? event.target.value.toUpperCase() : value))}
                className="size-6 cursor-pointer border-0 bg-transparent p-0"
              />
              <button
                type="button"
                aria-label={`Remove ${getColorName(color)}`}
                onClick={() => onChange(colors.filter((_, colorIndex) => colorIndex !== index))}
                className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProductsPage() {
  const {
    profile,
    products,
    categories,
    addProduct,
    updateProduct,
    deleteProduct,
    refreshData,
    isLoading,
    isProfileLoaded,
    isBusinessActivated,
  } = useWholesaler();
  const canCreateProducts = isBusinessActivated;
  const location = useLocation();
  const navigate = useNavigate();
  
  // UI View States
  const [viewMode, setViewMode] = useState<'GRID' | 'TABLE'>('GRID');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [visibleCount, setVisibleCount] = useState(50);

  useEffect(() => {
    setVisibleCount(50);
  }, [searchQuery, selectedCategory]);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const isProductFormOpen = showAddModal
    || Boolean(editingProduct)
    || location.pathname.endsWith('/products/add')
    || /\/products\/[^/]+\/edit$/.test(location.pathname);

  // Form Fields State (Used for both Add & Edit)
  const [title, setTitle] = useState('');
  const [sku, setSku] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [level2CategoryId, setLevel2CategoryId] = useState('');
  const [level3CategoryId, setLevel3CategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [categoryAttributes, setCategoryAttributes] = useState<Record<string, any>>({});
  const [costPrice, setCostPrice] = useState<number | ''>('');
  const [sellingPrice, setSellingPrice] = useState<number | ''>('');
  const [mrp, setMrp] = useState<number | ''>('');
  const [stock, setStock] = useState<number | ''>('');
  const [minOrderQty, setMinOrderQty] = useState<number | ''>('');
  const [unit, setUnit] = useState('piece');
  const [productImages, setProductImages] = useState<ProductImageSelection[]>([]);
  const productImagesRef = useRef(productImages);
  productImagesRef.current = productImages;
  const [isUploading, setIsUploading] = useState(false);
  const [description, setDescription] = useState('');
  const [productStatus, setProductStatus] = useState<'ACTIVE' | 'INACTIVE' | 'DRAFT'>('ACTIVE');

  useEffect(() => () => {
    productImagesRef.current.forEach((image) => {
      if (image.file) URL.revokeObjectURL(image.previewUrl);
    });
  }, []);

  const clearProductImages = () => {
    productImagesRef.current.forEach((image) => {
      if (image.file) URL.revokeObjectURL(image.previewUrl);
    });
    setProductImages([]);
  };

  // Size Tags & Color Tags State
  const [sizes, setSizes] = useState<string[]>([]);
  const [sizeStocks, setSizeStocks] = useState<Array<{ size: string; stock: number | '' }>>([]);
  const [sizeInput, setSizeInput] = useState('');

  const [colors, setColors] = useState<string[]>([]);
  const [colorVariants, setColorVariants] = useState<Array<{ color: string; sku: string; images: string[]; files: File[] }>>([]);
  const [hsnCode, setHsnCode] = useState('');
  const [cgst, setCgst] = useState<number | ''>('');
  const [sgst, setSgst] = useState<number | ''>('');
  const [igst, setIgst] = useState<number | ''>('');
  const [priceIncludesTax, setPriceIncludesTax] = useState(false);

  // Dynamic Tag Input Helper State
  const [dynamicTagInputs, setDynamicTagInputs] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [formFieldErrors, setFormFieldErrors] = useState<ApiErrorDetail[]>([]);

  const getFieldError = (fieldName: string): string | undefined => {
    return formFieldErrors.find(
      (e) => e.field === fieldName || e.field?.startsWith(`${fieldName}.`) || (fieldName === 'sellingPrice' && e.field === 'wholesalePrice')
    )?.message;
  };

  // Generic Additional Options State
  const [additionalOptions, setAdditionalOptions] = useState<CustomAttribute[]>([]);

  // Bulk Pricing Tiers State
  const [pricingTiers, setPricingTiers] = useState<WholesaleTier[]>([]);

  // Filter products by search and selected category filter
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesSearch = !q || p.title.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      const matchesCategory = selectedCategory === 'ALL' || p.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [products, searchQuery, selectedCategory]);

  const selectedParentCategory = useMemo(() => (
    categories.find(
      (c) =>
        (!c.parentId || c.parentId === null || c.parentId === '') &&
        (c.name.toLowerCase() === (categoryName || '').toLowerCase() || String(c.id) === String(categoryName))
    )
  ), [categories, categoryName]);

  // Level 2 Subcategories (Direct children of Main Category)
  const availableLevel2Categories = useMemo(() => (
    selectedParentCategory
      ? categories.filter((c) => String(c.parentId) === String(selectedParentCategory.id))
      : []
  ), [categories, selectedParentCategory]);

  // Level 3 Sub-subcategories (Direct children of Level 2 Subcategory)
  const availableLevel3Categories = useMemo(() => (
    level2CategoryId
      ? categories.filter((c) => String(c.parentId) === String(level2CategoryId))
      : []
  ), [categories, level2CategoryId]);
  const selectedFormSubcategory = categories.find((category) => String(category.id) === String(level3CategoryId || level2CategoryId || subcategoryId));
  const currentAttributeSchema = getCategoryAttributeSchema(categoryName, selectedFormSubcategory?.name);
  const updateSelectedSizes = (nextSizes: string[]) => {
    const hadSizeStock = sizeStocks.some((entry) => entry.stock !== '');
    const nextSizeStocks: Array<{ size: string; stock: number | '' }> = nextSizes.map((size) => (
      sizeStocks.find((entry) => entry.size === size) || { size, stock: '' }
    ));
    setSizes(nextSizes);
    setCategoryAttributes((previous) => ({ ...previous, size: nextSizes }));
    setSizeStocks(nextSizeStocks);
    if (hadSizeStock && nextSizeStocks.every((entry) => entry.stock !== '')) {
      setStock(nextSizeStocks.reduce((total, entry) => total + Number(entry.stock), 0));
    } else if (hadSizeStock && nextSizeStocks.length === 0) {
      setStock(sizeStocks.reduce((total, entry) => total + Number(entry.stock || 0), 0));
    }
  };
  const sizeStockConfigured = sizeStocks.some((entry) => entry.stock !== '');
  const sizeStockTotal = sizeStocks.reduce((total, entry) => total + Number(entry.stock || 0), 0);

  const handleSizeStockChange = (size: string, value: number | '') => {
    const nextSizeStocks = sizeStocks.map((entry) => entry.size === size ? { ...entry, stock: value } : entry);
    setSizeStocks(nextSizeStocks);
    if (nextSizeStocks.every((entry) => entry.stock !== '')) {
      setStock(nextSizeStocks.reduce((total, entry) => total + Number(entry.stock), 0));
    }
  };

  const retainAttributesForSchema = (schema: CategoryAttributeDef[]) => {
    const validKeys = new Set(schema.map((field) => field.key));
    const sizeOptions = schema.find((field) => field.key === 'size')?.options;
    setCategoryAttributes((previous) => {
      const retained = Object.fromEntries(
        Object.entries(previous).filter(([key]) => validKeys.has(key))
      );
      if (sizeOptions && Array.isArray(retained.size)) {
        retained.size = retained.size.filter((size: string) => sizeOptions.includes(size));
      }
      return retained;
    });
    if (!validKeys.has('size')) {
      if (sizeStockConfigured) setStock(sizeStockTotal);
      setSizes([]);
      setSizeStocks([]);
    } else if (sizeOptions) {
      const nextSizes = sizes.filter((size) => sizeOptions.includes(size));
      setSizes(nextSizes);
      setSizeStocks((current) => nextSizes.map((size) => current.find((entry) => entry.size === size) || { size, stock: '' }));
    }
  };

  const handleCategoryChange = (newCategory: string) => {
    setCategoryName(newCategory);
    setLevel2CategoryId('');
    setLevel3CategoryId('');
    setSubcategoryId('');
    setFormError(null);
    setFormFieldErrors([]);
    if (!newCategory) {
      setCategoryAttributes({});
      setSizes([]);
      setSizeStocks([]);
      return;
    }

    retainAttributesForSchema(getCategoryAttributeSchema(newCategory));
  };

  const handleLevel2Change = (newLevel2Id: string) => {
    setLevel2CategoryId(newLevel2Id);
    setLevel3CategoryId('');
    setSubcategoryId(newLevel2Id);
    const selected = categories.find((category) => String(category.id) === String(newLevel2Id));
    retainAttributesForSchema(getCategoryAttributeSchema(categoryName, selected?.name));
    setFormError(null);
    setFormFieldErrors([]);
  };

  const handleLevel3Change = (newLevel3Id: string) => {
    setLevel3CategoryId(newLevel3Id);
    setSubcategoryId(newLevel3Id || level2CategoryId);
    const selected = categories.find((category) => String(category.id) === String(newLevel3Id || level2CategoryId));
    retainAttributesForSchema(getCategoryAttributeSchema(categoryName, selected?.name));
    setFormError(null);
    setFormFieldErrors([]);
  };

  const handleOpenAddModal = useCallback(() => {
    if (!canCreateProducts) return;
    setEditingProduct(null);
    setFormError(null);
    setFormFieldErrors([]);
    setTitle('');
    setSku('');
    setCategoryName(''); // Unselected by default
    setLevel2CategoryId('');
    setLevel3CategoryId('');
    setSubcategoryId('');
    setCategoryAttributes({});
    setCostPrice('');
    setSellingPrice('');
    setMrp('');
    setStock('');
    setMinOrderQty('');
    setUnit('piece');
    clearProductImages();
    setDescription('');
    setProductStatus('ACTIVE');
    setSizes([]);
    setSizeStocks([]);
    setColors([]);
    setColorVariants([]);
    setHsnCode('');
    setCgst('');
    setSgst('');
    setIgst('');
    setPriceIncludesTax(false);
    setAdditionalOptions([]);
    setPricingTiers([]);
    setShowAddModal(true);
    navigate('/dashboard/products/add');
  }, [canCreateProducts, navigate]);

  useEffect(() => {
    if (location.state?.openAddProduct && canCreateProducts) {
      handleOpenAddModal();
      navigate(location.pathname, { replace: true, state: null });
    } else if (location.state?.openAddProduct) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [canCreateProducts, handleOpenAddModal, location.pathname, location.state, navigate]);

  const handleOpenEditModal = (product: Product) => {
    if (!canCreateProducts) return;
    setShowAddModal(false);
    setEditingProduct(product);
    setFormError(null);
    setFormFieldErrors([]);
    setTitle(product.title);
    setSku(product.sku);
    setCategoryName(product.category || '');

    const subId = product.subcategoryId || '';
    const subSubId = product.subSubcategoryId || '';
    setSubcategoryId(subSubId || subId);

    if (subSubId) {
      setLevel2CategoryId(String(subId));
      setLevel3CategoryId(String(subSubId));
    } else if (subId) {
      const targetSub = categories.find((c) => String(c.id) === String(subId));
      if (targetSub) {
        const parentSub = categories.find((c) => String(c.id) === String(targetSub.parentId));
        if (parentSub && parentSub.parentId) {
          // targetSub is Level 3
          setLevel2CategoryId(String(parentSub.id));
          setLevel3CategoryId(String(targetSub.id));
        } else {
          // targetSub is Level 2
          setLevel2CategoryId(String(targetSub.id));
          setLevel3CategoryId('');
        }
      } else {
        setLevel2CategoryId('');
        setLevel3CategoryId('');
      }
    } else {
      setLevel2CategoryId('');
      setLevel3CategoryId('');
    }

    setCategoryAttributes(product.categoryAttributes || {});
    setCostPrice(product.costPrice ?? '');
    setSellingPrice(product.sellingPrice ?? '');
    setMrp(product.mrp ?? '');
    setStock(product.stock);
    setMinOrderQty(product.minOrderQty);
    setUnit(product.unit || 'piece');
    clearProductImages();
    const storedImages = (product.images?.length ? product.images : [product.imageUrl]).filter(Boolean);
    setProductImages(storedImages.map((url, index) => ({
      id: `stored-${product.id}-${index}`,
      url,
      previewUrl: url,
    })));
    setDescription(product.description || '');
    setSizes(product.sizes || []);
    setSizeStocks((product.sizeStocks || []).map((entry) => ({ size: entry.size, stock: entry.stock })));
    setColors(product.colors || []);
    setColorVariants((product.colorVariants?.length ? product.colorVariants : (product.colors || []).map((color) => ({ color, sku: '', images: [] })))
      .map((variant) => ({ ...variant, sku: variant.sku || '', images: (variant.images || []).map((image: any) => typeof image === 'string' ? image : image.url), files: [] })));
    setHsnCode(product.hsnCode || (product as any).hsn || '');
    setCgst(product.cgst ?? '');
    setSgst(product.sgst ?? '');
    setIgst(product.igst ?? '');
    setPriceIncludesTax(Boolean(product.priceIncludesTax));
    setAdditionalOptions(product.additionalOptions || []);
    setPricingTiers(product.pricingTiers || []);
    setProductStatus(product.status === 'DRAFT' || product.status === 'INACTIVE' ? product.status : 'ACTIVE');
    navigate(`/dashboard/products/${encodeURIComponent(product.id)}/edit`);
  };

  const editProductId = location.pathname.match(/\/dashboard\/products\/([^/]+)\/edit$/)?.[1];
  useEffect(() => {
    if (!editProductId || editingProduct?.id === decodeURIComponent(editProductId)) return;
    const product = products.find((candidate) => candidate.id === decodeURIComponent(editProductId));
    if (product && canCreateProducts) handleOpenEditModal(product);
  }, [canCreateProducts, editProductId, editingProduct?.id, products]);

  const closeProductForm = () => {
    setShowAddModal(false);
    setEditingProduct(null);
    setFormError(null);
    setFormFieldErrors([]);
    navigate('/dashboard/products');
  };

  // Size Tag Handlers
  const handleAddSizeTag = () => {
    if (sizeInput.trim() && !sizes.includes(sizeInput.trim())) {
      const nextSizes = [...sizes, sizeInput.trim()];
      updateSelectedSizes(nextSizes);
      setSizeInput('');
    }
  };

  const handleRemoveSizeTag = (sizeToRemove: string) => {
    const nextSizes = sizes.filter(s => s !== sizeToRemove);
    updateSelectedSizes(nextSizes);
  };

  const syncColorVariants = (nextColors: string[]) => {
    setColorVariants((previous) => nextColors.map((color) => {
      const existing = previous.find((variant) => getColorHex(variant.color).toLowerCase() === getColorHex(color).toLowerCase());
      return existing ? { ...existing, color } : { color, sku: '', images: [], files: [] };
    }));
  };

  const updateColorVariant = (index: number, update: Partial<{ color: string; sku: string; images: string[]; files: File[] }>) => {
    setColorVariants((previous) => previous.map((variant, variantIndex) => variantIndex === index ? { ...variant, ...update } : variant));
  };

  const updateVariantColor = (index: number, color: string) => {
    const nextColors = [...colors];
    nextColors[index] = color;
    setColors(nextColors);
    setCategoryAttributes((previous) => ({ ...previous, color: nextColors }));
    updateColorVariant(index, { color });
  };

  const handleProductImageSelection = async (selectedFiles: File[], replaceIndex?: number) => {
    const remainingSlots = replaceIndex === undefined ? 5 - productImages.length : 1;
    const validFiles = selectedFiles.filter((file) => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
        setFormError(`Image ${file.name} must be JPG, PNG or WEBP and no larger than 5 MB.`);
        return false;
      }
      return true;
    }).slice(0, remainingSlots);
    if (selectedFiles.length > remainingSlots && replaceIndex === undefined) {
      setFormError('You can upload up to 5 product images.');
    }
    if (!validFiles.length) return;

    const additions = await Promise.all(validFiles.map(async (file) => {
      let detectedColor: string | null = null;
      try {
        detectedColor = await detectImageColor(file);
      } catch {
        detectedColor = null;
      }
      return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        detectedColor,
      };
    }));

    setProductImages((current) => {
      if (replaceIndex !== undefined && additions[0]) {
        const replaced = current[replaceIndex];
        if (replaced?.file) URL.revokeObjectURL(replaced.previewUrl);
        const next = [...current];
        next[replaceIndex] = additions[0];
        return next;
      }
      const available = Math.max(0, 5 - current.length);
      return [...current, ...additions.slice(0, available)];
    });

    const detectedColors = [...new Set(additions.map((image) => image.detectedColor).filter((color): color is string => Boolean(color)))];
    if (detectedColors.length) {
      const next = [...colors];
      detectedColors.forEach((color) => {
        if (!next.some((existing) => getColorHex(existing).toLowerCase() === color.toLowerCase())) next.push(color);
      });
      setColors(next);
      syncColorVariants(next);
    } else {
      setFormError('Could not detect a product color from these images. You can add colors manually.');
    }
  };

  const removeProductImage = (index: number) => {
    const image = productImages[index];
    if (image?.file) URL.revokeObjectURL(image.previewUrl);
    setProductImages((current) => current.filter((_, imageIndex) => imageIndex !== index));
  };

  const handleIgstChange = (value: number | '') => {
    setIgst(value);
    if (value !== '') {
      setCgst(value / 2);
      setSgst(value / 2);
    }
  };

  const handleSplitTaxChange = (field: 'cgst' | 'sgst', value: number | '') => {
    if (field === 'cgst') setCgst(value); else setSgst(value);
    const counterpart = field === 'cgst' ? sgst : cgst;
    if (value !== '' && counterpart !== '' && Number(value) === Number(counterpart)) setIgst(Number(value) * 2);
  };

  // Generic Additional Options Handlers
  const handleAddOption = () => {
    setAdditionalOptions([
      ...additionalOptions,
      { id: `opt-${Date.now()}`, name: '', value: '' }
    ]);
  };

  const handleUpdateOption = (id: string, field: 'name' | 'value', val: string) => {
    setAdditionalOptions(additionalOptions.map(opt => opt.id === id ? { ...opt, [field]: val } : opt));
  };

  const handleRemoveOption = (id: string) => {
    setAdditionalOptions(additionalOptions.filter(opt => opt.id !== id));
  };

  // Bulk Pricing Tier Handlers
  const handleAddPricingTier = () => {
    const defaultMinQty = pricingTiers.length > 0 ? pricingTiers[pricingTiers.length - 1].minQty + 1 : 1;
    const defaultPrice = Number(sellingPrice) || 0;
    setPricingTiers([
      ...pricingTiers,
      { id: `tier-${Date.now()}`, minQty: defaultMinQty, pricePerUnit: defaultPrice }
    ]);
  };

  const handleUpdatePricingTier = (id: string, field: 'minQty' | 'pricePerUnit', val: number) => {
    setPricingTiers(pricingTiers.map(tier => tier.id === id ? { ...tier, [field]: val } : tier));
  };

  const handleRemovePricingTier = (id: string) => {
    setPricingTiers(pricingTiers.filter(tier => tier.id !== id));
  };

  // Form Submit Handler
  const handleSaveProduct = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const nextStatus = submitter?.value === 'DRAFT' ? 'DRAFT' : productStatus;
    if (!canCreateProducts) {
      setFormError('Approved KYC is required to manage products.');
      return;
    }
    setFormError(null);
    setFormFieldErrors([]);

    if (!categoryName) {
      setFormError('Please select a Main Category from the dropdown.');
      return;
    }
    if (!title.trim()) {
      setFormError('Enter a product name.');
      return;
    }
    if (!productImages.length) {
      setFormError('Add at least one product image.');
      return;
    }
    if (availableLevel2Categories.length > 0 && !level2CategoryId) {
      setFormError('Please select a Subcategory (Department).');
      return;
    }
    if (availableLevel3Categories.length > 0 && !level3CategoryId) {
      setFormError('Please select a Specific Item Type for this product.');
      return;
    }

    const catObj = categories.find(c => c.name === categoryName);
    const categoryId = catObj?.id || '';
    if (!categoryId) {
      setFormError('Please select a valid main category.');
      return;
    }

    const isCategoryActuallyChanged = !editingProduct
      || (editingProduct.categoryId && categoryId && String(editingProduct.categoryId) !== String(categoryId))
      || (!editingProduct.categoryId && editingProduct.category && editingProduct.category !== categoryName);

    if (isCategoryActuallyChanged) {
      for (const field of currentAttributeSchema) {
        if (field.required) {
          let val = categoryAttributes[field.key];
          if (field.key === 'size' && (!val || val.length === 0)) val = sizes;
          if (field.key === 'color' && (!val || val.length === 0)) val = colors;

          if (val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0)) {
            setFormError(`Please complete required category field: "${field.label}"`);
            return;
          }
        }
      }
    }

    const numSellingPrice = Number(sellingPrice) || 0;
    const numCostPrice = Number(costPrice) || 0;
    const numMrp = mrp !== '' ? Number(mrp) : undefined;
    const numStock = sizeStockConfigured ? sizeStockTotal : Number(stock) || 0;
    const numMinOrder = Number(minOrderQty);
    if (!Number.isInteger(numMinOrder) || numMinOrder < 1) {
      setFormError('Minimum order quantity must be a whole number of at least 1.');
      return;
    }
    if (!unit.trim()) {
      setFormError('Enter the product order unit, such as piece or set (12 pieces).');
      return;
    }
    if (sizeStockConfigured && sizeStocks.some((entry) => entry.stock === '')) {
      setFormError('Enter stock for every selected size, or leave all size stock fields blank to use overall stock.');
      return;
    }
    const productSizeStocks = sizeStockConfigured
      ? sizeStocks.map((entry) => ({ size: entry.size, stock: Number(entry.stock) }))
      : [];
    if (cgst !== '' && sgst !== '' && Number(cgst) !== Number(sgst)) {
      setFormError('CGST must equal SGST.');
      return;
    }
    if (cgst !== '' && sgst !== '' && igst !== '' && Number(cgst) + Number(sgst) !== Number(igst)) {
      setFormError('IGST must equal CGST + SGST.');
      return;
    }

    const validOptions = additionalOptions.filter(opt => opt.name.trim() !== '' && opt.value.trim() !== '');

    const finalCategoryAttrs: Record<string, any> = { ...categoryAttributes };
    if (currentAttributeSchema.some((field) => field.key === 'size') && sizes.length > 0) finalCategoryAttrs.size = sizes;
    if (currentAttributeSchema.some((field) => field.key === 'color') && colors.length > 0) finalCategoryAttrs.color = colors;

    try {
      const filesToUpload = productImages.filter((image) => image.file).map((image) => image.file as File);
      let uploadedMainImageUrls: string[] = [];
      if (filesToUpload.length > 0) {
        setIsUploading(true);
        try {
          const res = await api.uploadProductImages(filesToUpload);
          uploadedMainImageUrls = (res.data || []).map((image: any) => typeof image === 'string' ? image : image.url).filter(Boolean);
          if (uploadedMainImageUrls.length !== filesToUpload.length) {
            throw new Error('Some images could not be uploaded. Please try again.');
          }
        } catch (err: any) {
          setIsUploading(false);
          setFormError('Failed to upload images: ' + err.message);
          return;
        }
        setIsUploading(false);
      }
      let uploadedImageIndex = 0;
      const finalImages = productImages.map((image) => image.file
        ? uploadedMainImageUrls[uploadedImageIndex++]
        : image.url || image.previewUrl);
      const finalImageUrl = finalImages[0] || '';

      const uploadedColorVariants = await Promise.all(colorVariants.map(async (variant) => {
        const uploaded = variant.files.length > 0 ? await api.uploadProductImages(variant.files) : { data: [] };
        const rawUploaded: string[] = ((uploaded as any).data || []).map((img: any) => typeof img === 'string' ? img : img.url).filter(Boolean);
        if (rawUploaded.length !== variant.files.length) {
          throw new Error(`Some images for ${getColorName(variant.color)} could not be uploaded. Please try again.`);
        }
        const detectedImages = finalImages.filter((_, imageIndex) => {
          const detectedColor = productImages[imageIndex]?.detectedColor;
          return typeof detectedColor === 'string'
            && getColorHex(detectedColor).toLowerCase() === getColorHex(variant.color).toLowerCase();
        });
        return {
          color: variant.color,
          sku: variant.sku.trim(),
          images: [...new Set([...variant.images, ...detectedImages, ...rawUploaded])],
        };
      }));
      const taxDetails = {
        hsnCode: hsnCode.trim(),
        cgst: cgst === '' ? null : Number(cgst),
        sgst: sgst === '' ? null : Number(sgst),
        igst: igst === '' ? null : Number(igst),
        priceIncludesTax,
        taxConfigured: Boolean(hsnCode.trim() || cgst !== '' || sgst !== '' || igst !== ''),
      };

      if (editingProduct) {
        await updateProduct(editingProduct.id, {
          title,
          sku,
          category: categoryName,
          categoryId,
          subcategoryId: level2CategoryId || null,
          subSubcategoryId: level3CategoryId || null,
          costPrice: numCostPrice,
          mrp: numMrp,
          sellingPrice: numSellingPrice,
          basePrice: numSellingPrice,
          stock: numStock,
          sizeStocks: productSizeStocks,
          minOrderQty: numMinOrder,
          unit: unit.trim(),
          imageUrl: finalImageUrl,
          images: finalImages.length ? finalImages : undefined,
          description,
          sizes,
          colors,
          colorVariants: uploadedColorVariants,
          ...taxDetails,
          additionalOptions: validOptions,
          pricingTiers,
          categoryAttributes: finalCategoryAttrs,
          status: nextStatus,
        });
        setEditingProduct(null);
        setShowAddModal(false);
        navigate('/dashboard/products');
      } else {
        await addProduct({
          title,
          sku: sku.trim(),
          category: categoryName,
          categoryId,
          subcategoryId: level2CategoryId || null,
          subSubcategoryId: level3CategoryId || null,
          costPrice: numCostPrice,
          mrp: numMrp,
          sellingPrice: numSellingPrice,
          basePrice: numSellingPrice,
          stock: numStock,
          sizeStocks: productSizeStocks,
          minOrderQty: numMinOrder,
          unit: unit.trim(),
          imageUrl: finalImageUrl,
          images: finalImages.length ? finalImages : undefined,
          description,
          sizes,
          colors,
          colorVariants: uploadedColorVariants,
          ...taxDetails,
          additionalOptions: validOptions,
          pricingTiers,
          categoryAttributes: finalCategoryAttrs,
          status: nextStatus,
        });
        setShowAddModal(false);
        navigate('/dashboard/products');
      }
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save product. Please check form fields.');
      setFormFieldErrors(Array.isArray(err?.errors) ? err.errors : []);
    }
  };

  return (
    <div className={isProductFormOpen ? 'min-h-screen bg-[#f7faf8] -m-4 p-4 sm:-m-6 sm:p-6' : 'space-y-6'}>
      {!isProductFormOpen && <>
      {/* Header & Wholesaler Ownership Badge */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-tradeflow-green-50 text-status-success border border-status-success/20 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              <span>{profile.businessName}</span>
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-tradeflow-navy">Products Catalog</h1>
        </div>

        <div className="flex items-center gap-3">
          {/* View Toggle */}
          <div className="flex items-center bg-white p-1 rounded-xl border border-tradeflow-gray-200">
            <button
              onClick={() => setViewMode('GRID')}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === 'GRID' ? 'bg-tradeflow-green-50 text-green-700' : 'text-gray-400 hover:text-gray-600'}`}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('TABLE')}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === 'TABLE' ? 'bg-tradeflow-green-50 text-green-700' : 'text-gray-400 hover:text-gray-600'}`}
              title="Table View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={handleOpenAddModal}
            disabled={!canCreateProducts}
            className="flex items-center gap-2 px-4 py-2.5 bg-tradeflow-green text-tradeflow-navy text-xs font-bold rounded-xl hover:bg-tradeflow-green-hover shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {profile.kycStatus === 'APPROVED' && (
        <BusinessActivationNotice
          kycStatus={profile.kycStatus}
          isProfileLoaded={isProfileLoaded}
        />
      )}
      {isProfileLoaded && profile.kycStatus !== 'APPROVED' && (
        <div className="flex flex-col gap-3 border border-amber-500/30 bg-amber-50 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="font-bold text-status-warning-foreground">Complete Your KYC</p>
          <Link
            to="/dashboard/profile?tab=kyc"
            className="inline-flex w-fit items-center rounded-md bg-tradeflow-green px-3 py-2 text-xs font-bold text-tradeflow-navy hover:bg-tradeflow-green-hover"
          >
            {profile.kycStatus === 'SUBMITTED' || profile.kycStatus === 'UNDER_REVIEW' || profile.kycStatus === 'PENDING'
              ? 'Check KYC Status'
              : profile.kycStatus === 'REJECTED' || profile.kycStatus === 'RESUBMISSION_REQUIRED'
                ? 'Resubmit KYC'
                : 'Complete KYC'}
          </Link>
        </div>
      )}

      <React.Suspense fallback={<div className="h-20 animate-pulse rounded-2xl bg-tradeflow-gray-50 border border-tradeflow-gray-200" />}>
        <BulkProductUpload
          canImport={canCreateProducts}
          onImported={async () => { await refreshData(true); }}
        />
      </React.Suspense>

      {/* Filter Bar */}
      <div className="p-4 bg-white rounded-2xl border border-tradeflow-gray-200 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by title or SKU..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs bg-tradeflow-gray-50 border border-tradeflow-gray-200 rounded-xl focus:outline-none focus:border-tradeflow-green"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto">
          <span className="text-xs font-bold text-gray-500 shrink-0">Categories:</span>
          <button
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
              selectedCategory === 'ALL'
                ? 'bg-tradeflow-green text-tradeflow-navy'
                : 'bg-tradeflow-gray-50 text-gray-600 hover:bg-tradeflow-gray-200'
            }`}
          >
            All ({products.length})
          </button>
          {categories.map((c, idx) => (
            <button
              key={c.id || `cat-btn-${c.name || idx}`}
              onClick={() => setSelectedCategory(c.name)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                selectedCategory === c.name
                  ? 'bg-tradeflow-green text-tradeflow-navy'
                  : 'bg-tradeflow-gray-50 text-gray-600 hover:bg-tradeflow-gray-200'
              }`}
            >
              {c.name} ({products.filter(p => p.category === c.name).length})
            </button>
          ))}
        </div>
      </div>

      {!isLoading && products.length === 0 && (
        <div className="rounded-2xl border border-dashed border-tradeflow-gray-200 bg-white p-10 text-center text-sm text-gray-500">
          No products added yet.
        </div>
      )}
      {!isLoading && products.length > 0 && filteredProducts.length === 0 && (
        <div className="rounded-2xl border border-dashed border-tradeflow-gray-200 bg-white p-10 text-center text-sm text-gray-500">
          No products match the current search or category filter.
        </div>
      )}

      {/* VIEW MODE 1: GRID VIEW */}
      {viewMode === 'GRID' && filteredProducts.length > 0 && (
        <div className="grid auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredProducts.slice(0, visibleCount).map((product, pIdx) => {
            const cost = product.costPrice ?? 0;
            const selling = product.sellingPrice ?? product.basePrice;
            const profitMargin = selling - cost;
            const categoryAttributes = Object.entries(product.categoryAttributes || {})
              .filter(([key]) => !isColorAttribute(key));
            const colorNames = getProductColorNames(product);

            return (
              <div
                key={product.id || (product as any)._id || `grid-p-${pIdx}`}
                className="flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-tradeflow-gray-200 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-tradeflow-green/35 hover:shadow-lg"
              >
                <div className="flex flex-1 flex-col">
                  <div className="relative h-56 w-full overflow-hidden bg-tradeflow-gray-50">
                    <ProductImage src={product.imageUrl || product.images?.[0]} alt={product.title} className="h-full w-full object-contain p-3 transition-transform duration-300 hover:scale-[1.03]" />
                    <div className="absolute right-3 top-3 flex items-center gap-1.5">
                      <span className={`rounded-sm px-2.5 py-1 text-[10px] font-extrabold uppercase ${
                        product.isLowStock
                          ? 'border border-amber-200 bg-amber-50 text-amber-700'
                          : 'border border-status-success/20 bg-tradeflow-green-50 text-status-success'
                      }`}>
                        {product.isLowStock ? 'Low stock' : 'In stock'} · {product.stock}
                      </span>
                    </div>
                    <div className="absolute bottom-3 left-3 rounded-sm bg-tradeflow-navy/80 px-2.5 py-1 font-mono text-[10px] text-white backdrop-blur-sm">
                      SKU: {product.sku}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col space-y-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold">
                      <span className="rounded-sm bg-tradeflow-gray-50 px-2 py-1 text-gray-600">{product.categoryPath || [product.category, product.subcategoryName, product.subSubcategoryName].filter(Boolean).join(' / ')}</span>
                      <span className="text-tradeflow-navy">MOQ {product.minOrderQty}</span>
                    </div>

                    <h3 className="min-h-12 line-clamp-2 text-base font-extrabold leading-snug text-tradeflow-navy">
                      {product.title}
                    </h3>

                    <div className="grid grid-cols-2 gap-3 border-t border-tradeflow-gray-200 pt-3">
                      <div>
                        <span className="block text-[10px] font-bold uppercase text-gray-400">Cost price</span>
                        <span className="font-mono text-xs font-bold text-gray-600">₹{cost.toLocaleString('en-IN')}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase text-tradeflow-navy">Wholesale price</span>
                        <span className="text-base font-extrabold text-tradeflow-navy">₹{selling.toLocaleString('en-IN')}</span>
                      </div>
                    </div>

                    {/* Dynamic Category Attributes Summary Badges */}
                    {(categoryAttributes.length > 0 || colorNames.length > 0) && (
                      <div className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 text-[10.5px] space-y-1">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-green-700" />
                          <span>Category Attributes:</span>
                        </span>
                        {categoryAttributes.map(([k, v], idx) => (
                          <div key={`attr-${k}-${idx}`} className="flex justify-between text-xs">
                            <span className="text-gray-500 capitalize">{k}:</span>
                            <span className="font-bold text-gray-800 truncate max-w-[150px]">
                              {hasColorAttribute(k)
                                ? formatColorAttributeValue(v)
                                : Array.isArray(v) ? v.join(', ') : String(v)}
                            </span>
                          </div>
                        ))}
                        {colorNames.length > 0 && (
                          <div className="flex justify-between text-xs">
                            <span className="text-gray-500">Colors:</span>
                            <span className="max-w-[150px] truncate font-bold text-gray-800">
                              {colorNames.join(', ')}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-auto flex items-center justify-between border-t border-tradeflow-gray-200 bg-tradeflow-gray-50 px-4 py-3">
                  <div className="text-xs">
                    <span className="text-gray-400 block text-[10px]">Estimated Margin</span>
                    <span className="font-extrabold text-status-success">₹{profitMargin} / unit</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleOpenEditModal(product)}
                      disabled={!canCreateProducts}
                      className="p-2 text-gray-500 hover:text-green-700 hover:bg-tradeflow-green-50 rounded-lg transition-colors"
                      title="Edit Product"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Are you sure you want to delete "${product.title}"?`)) {
                          deleteProduct(product.id);
                        }
                      }}
                      disabled={!canCreateProducts}
                      className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Delete Product"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW MODE 2: TABLE VIEW */}
      {viewMode === 'TABLE' && filteredProducts.length > 0 && (
        <div className="bg-white rounded-2xl border border-tradeflow-gray-200 p-6 shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead>
                <tr className="border-b border-tradeflow-gray-200 text-gray-400 font-bold uppercase tracking-wider">
                  <th className="pb-3">Product Item & SKU</th>
                  <th className="pb-3">Category</th>
                  <th className="pb-3">Cost Price</th>
                  <th className="pb-3">Wholesale Price</th>
                  <th className="pb-3">Stock Units</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tradeflow-gray-200">
                {filteredProducts.slice(0, visibleCount).map((product, pIdx) => {
                  const cost = product.costPrice ?? 0;
                  const selling = product.sellingPrice ?? product.basePrice;

                  return (
                    <tr key={product.id || (product as any)._id || `tbl-p-${pIdx}`} className="hover:bg-tradeflow-gray-50 transition-colors">
                      <td className="py-3.5 flex items-center gap-3">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-tradeflow-gray-200">
                          <ProductImage src={product.imageUrl || product.images?.[0]} alt={product.title} className="h-full w-full object-cover" />
                        </div>
                        <div>
                          <div className="font-bold text-tradeflow-navy max-w-xs truncate">{product.title}</div>
                          <div className="text-[10px] font-mono text-gray-400">SKU: {product.sku}</div>
                        </div>
                      </td>
                      <td className="py-3.5 text-gray-600 font-semibold">{product.categoryPath || [product.category, product.subcategoryName, product.subSubcategoryName].filter(Boolean).join(' / ')}</td>
                      <td className="py-3.5 font-mono text-gray-500 font-bold">₹{cost}</td>
                      <td className="py-3.5 font-bold text-tradeflow-navy text-sm">₹{selling}</td>
                      <td className="py-3.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          product.isLowStock ? 'bg-amber-50 text-amber-700' : 'bg-tradeflow-green-50 text-tradeflow-navy'
                        }`}>
                          {product.stock} units
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleOpenEditModal(product)}
                            disabled={!canCreateProducts}
                            className="px-2.5 py-1 bg-tradeflow-gray-50 border border-tradeflow-gray-200 hover:border-tradeflow-green hover:text-green-700 text-xs font-bold rounded-lg transition-colors flex items-center gap-1"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Delete "${product.title}"?`)) {
                                deleteProduct(product.id);
                              }
                            }}
                            disabled={!canCreateProducts}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {filteredProducts.length > visibleCount && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setVisibleCount((count) => count + 50)}
            className="rounded-xl border border-tradeflow-gray-200 bg-white px-4 py-2 text-sm font-bold text-tradeflow-navy hover:bg-tradeflow-gray-50"
          >
            Load more products
          </button>
        </div>
      )}
      </>}

      {isProductFormOpen && (
        <main className="mx-auto w-full max-w-5xl pb-24">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-tradeflow-gray-200 pb-4">
            <div>
              <button
                type="button"
                onClick={closeProductForm}
                className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-tradeflow-navy"
              >
                <span aria-hidden="true">←</span> Back to Products
              </button>
              <h1 className="text-2xl font-extrabold tracking-tight text-tradeflow-navy">
                {editingProduct ? 'Edit Product' : 'Add Product'}
              </h1>
              <p className="mt-1 text-xs text-gray-500">{editingProduct ? 'Update your product details.' : 'Add a product to your wholesale catalog.'}</p>
            </div>
            <span className="rounded-full border border-tradeflow-green/20 bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-tradeflow-navy">
              {profile.businessName}
            </span>
          </div>

          <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
            <section className="space-y-4 rounded-xl border border-tradeflow-gray-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between border-b border-tradeflow-gray-200 pb-2">
              <div>
                  <h2 className="text-sm font-extrabold text-tradeflow-navy">Product information</h2>
                  <p className="mt-0.5 text-[11px] text-gray-500">Name, category, SKU and product photos.</p>
              </div>
                <Tag className="size-4 text-tradeflow-green" />
              </div>

            {formError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs">
                <div className="font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{formError}</span>
                </div>
                {formFieldErrors.length > 0 && (
                  <ul className="mt-2 ml-6 list-disc space-y-1">
                    {formFieldErrors.map((error, index) => (
                      <li key={`${error.field}-${index}`}>
                        <span className="font-bold">{error.field}:</span> {error.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

              {/* Basic Details */}
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold text-tradeflow-navy">
                  Product details
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">Product Name <span className="required-marker" aria-hidden="true">*</span></label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Premium Cotton Formal Shirt"
                      className={`w-full px-3.5 py-2.5 border rounded-xl bg-tradeflow-gray-50 focus:outline-none ${getFieldError('title') || getFieldError('name') ? 'border-red-500 bg-red-50/20' : 'border-tradeflow-gray-200 focus:border-tradeflow-green'}`}
                    />
                    {(getFieldError('title') || getFieldError('name')) && (
                      <p className="text-[10.5px] text-red-600 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {getFieldError('title') || getFieldError('name')}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">Main Category <span className="required-marker" aria-hidden="true">*</span></label>
                    <select
                      required
                      value={categoryName}
                      onChange={(e) => handleCategoryChange(e.target.value)}
                      className={`w-full px-3.5 py-2.5 border rounded-xl bg-tradeflow-gray-50 focus:outline-none font-bold text-gray-800 ${getFieldError('category') || getFieldError('categoryId') ? 'border-red-500 bg-red-50/20' : 'border-tradeflow-gray-200 focus:border-tradeflow-green'}`}
                    >
                      <option value="">Choose category</option>
                      {categories.filter((category) => !category.parentId).map(c => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                    {(getFieldError('category') || getFieldError('categoryId')) && (
                      <p className="text-[10.5px] text-red-600 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {getFieldError('category') || getFieldError('categoryId')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Level 2 Subcategory (Department) */}
                  <div>
                    <label className="mb-1 block font-bold text-gray-700">Subcategory</label>
                    <select
                      value={level2CategoryId}
                      onChange={(event) => handleLevel2Change(event.target.value)}
                      disabled={!categoryName || availableLevel2Categories.length === 0}
                      className="w-full rounded-xl border border-tradeflow-gray-200 bg-tradeflow-gray-50 px-3.5 py-2.5 font-bold text-gray-800 focus:border-tradeflow-green focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <option value="">
                        {!categoryName
                          ? 'Choose category first'
                          : availableLevel2Categories.length > 0
                            ? 'Choose subcategory'
                            : 'None available'}
                      </option>
                      {availableLevel2Categories.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {sub.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Level 3 Specific Item Type */}
                  <div>
                    <label className="mb-1 block font-bold text-gray-700">Item Type</label>
                    <select
                      value={level3CategoryId}
                      onChange={(event) => handleLevel3Change(event.target.value)}
                      disabled={!level2CategoryId || availableLevel3Categories.length === 0}
                      className="w-full rounded-xl border border-tradeflow-gray-200 bg-tradeflow-gray-50 px-3.5 py-2.5 font-bold text-gray-800 focus:border-tradeflow-green focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <option value="">
                        {!level2CategoryId
                          ? 'Choose subcategory first'
                          : availableLevel3Categories.length > 0
                            ? 'Choose item type'
                            : 'None available'}
                      </option>
                      {availableLevel3Categories.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">SKU Number <span className="font-normal text-gray-500"></span></label>
                    <input
                      type="text"
                      value={sku}
                      onChange={(e) => setSku(e.target.value.toUpperCase())}
                      placeholder="e.g. SKU-9901"
                      className={`w-full px-3 py-2 border rounded-xl bg-tradeflow-gray-50 font-mono focus:outline-none ${getFieldError('sku') ? 'border-red-500 bg-red-50/20' : 'border-tradeflow-gray-200 focus:border-tradeflow-green'}`}
                    />
                    <p className="mt-1 text-[10.5px] text-gray-500">Leave blank to generate an SKU automatically.</p>
                    {getFieldError('sku') && (
                      <p className="text-[10.5px] text-red-600 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {getFieldError('sku')}
                      </p>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-2 block font-bold text-gray-700">Product Images <span className="required-marker" aria-hidden="true">*</span><span className="ml-1 font-normal text-gray-400">(up to 5)</span></label>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                      {productImages.map((image, index) => (
                        <div key={image.id} className="group relative aspect-square overflow-hidden rounded-lg border border-tradeflow-gray-200 bg-tradeflow-gray-50">
                          <img src={image.previewUrl} alt={`Product image ${index + 1}`} className="size-full object-contain p-1" />
                          {image.detectedColor && (
                            <span className="absolute bottom-1 left-1 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-1 text-[9px] font-semibold shadow">
                              <span className="size-3 rounded-full border border-black/10" style={{ backgroundColor: image.detectedColor }} />
                              {getColorName(image.detectedColor)}
                            </span>
                          )}
                          <div className="absolute inset-x-1 top-1 flex justify-end gap-1 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
                            <label className="cursor-pointer rounded-md bg-white/95 px-2 py-1 text-[9px] font-bold text-gray-700 shadow hover:text-tradeflow-navy">
                              Replace
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="hidden"
                                onChange={(event) => {
                                  const files = Array.from(event.target.files || []);
                                  if (files.length) void handleProductImageSelection(files, index);
                                  event.target.value = '';
                                }}
                              />
                            </label>
                            <button type="button" aria-label={`Remove product image ${index + 1}`} onClick={() => removeProductImage(index)} className="rounded-md bg-white/95 p-1 text-gray-500 shadow hover:text-red-600">
                              <X className="size-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                      {productImages.length < 5 && (
                    <div
                      className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-tradeflow-green/60 bg-tradeflow-green/5 p-3 text-center transition hover:bg-tradeflow-green/10"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                          void handleProductImageSelection(Array.from(e.dataTransfer.files));
                        }
                      }}
                      onClick={() => document.getElementById('product-image-upload')?.click()}
                    >
                      <input
                        id="product-image-upload"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files) void handleProductImageSelection(Array.from(e.target.files));
                          e.target.value = '';
                        }}
                      />
                      <Plus className="mb-1 size-5 text-tradeflow-green" />
                      <span className="text-[10px] font-bold text-tradeflow-navy">Add image</span>
                      <span className="mt-1 text-[9px] text-gray-500">{productImages.length}/5</span>
                    </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>

              {/* Universal Section 2: Dynamic Category-Specific Attributes Section */}
              {(() => {
                if (!categoryName) return null; // DO NOT render any category-specific section before a category is selected
                if (availableLevel2Categories.length > 0 && !level2CategoryId) return null;

                const selectedSubcategory = selectedFormSubcategory;
                const currentSchema = currentAttributeSchema;
                if (currentSchema.length === 0) return null;
                const attributeCategoryName = selectedSubcategory?.name || categoryName;

                return (
                  <div className="p-4 bg-tradeflow-gray-50 rounded-2xl border border-tradeflow-gray-200 space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-tradeflow-gray-200">
                      <div>
                        <h4 className="font-extrabold text-tradeflow-navy text-xs uppercase tracking-wider flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-green-700" />
                          <span>Product Options ({attributeCategoryName})</span>
                        </h4>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {currentSchema.filter((field) => field.key !== 'color').map((field) => {
                        const val = categoryAttributes[field.key];

                        return (
                          <div key={field.key} className={field.type === 'multiselect' ? 'sm:col-span-2' : ''}>
                            <label className="block font-bold text-gray-700 mb-1 text-xs">
                              {field.label} {field.required && <span className="required-marker" aria-hidden="true">*</span>}
                            </label>

                            {field.type === 'select' && (
                              <select
                                value={val || ''}
                                onChange={(e) => setCategoryAttributes({ ...categoryAttributes, [field.key]: e.target.value })}
                                className="w-full px-3 py-2 border border-tradeflow-gray-200 rounded-xl bg-white text-xs focus:border-tradeflow-green focus:outline-none font-medium text-gray-800"
                              >
                                <option value="">Choose {field.label.toLowerCase()}</option>
                                {field.options?.map((opt) => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            )}

                            {field.type === 'text' && (
                              <input
                                type="text"
                                value={val || ''}
                                onChange={(e) => setCategoryAttributes({ ...categoryAttributes, [field.key]: e.target.value })}
                                placeholder={field.placeholder || `Enter ${field.label}`}
                                className="w-full px-3 py-2 border border-tradeflow-gray-200 rounded-xl bg-white text-xs focus:border-tradeflow-green focus:outline-none"
                              />
                            )}

                            {field.type === 'number' && (
                              <input
                                type="number"
                                value={val !== undefined && val !== null ? val : ''}
                                onChange={(e) => setCategoryAttributes({ ...categoryAttributes, [field.key]: e.target.value === '' ? '' : Number(e.target.value) })}
                                placeholder={field.placeholder || `Enter ${field.label}`}
                                className="w-full px-3 py-2 border border-tradeflow-gray-200 rounded-xl bg-white text-xs font-mono focus:border-tradeflow-green focus:outline-none"
                              />
                            )}

                            {field.type === 'date' && (
                              <input
                                type="date"
                                value={val || ''}
                                onChange={(e) => setCategoryAttributes({ ...categoryAttributes, [field.key]: e.target.value })}
                                className="w-full px-3 py-2 border border-tradeflow-gray-200 rounded-xl bg-white text-xs focus:border-tradeflow-green focus:outline-none"
                              />
                            )}

                            {field.type === 'multiselect' && field.key !== 'color' && (
                              <div className="p-3 bg-white rounded-xl border border-tradeflow-gray-200 space-y-2">
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    value={dynamicTagInputs[field.key] || ''}
                                    onChange={(e) => setDynamicTagInputs({ ...dynamicTagInputs, [field.key]: e.target.value })}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        const inputVal = (dynamicTagInputs[field.key] || '').trim();
                                        if (inputVal) {
                                          const existingArr = Array.isArray(val) ? val : [];
                                          if (!existingArr.includes(inputVal)) {
                                            const updatedArr = [...existingArr, inputVal];
                                            setCategoryAttributes({ ...categoryAttributes, [field.key]: updatedArr });
                                            if (field.key === 'size') updateSelectedSizes(updatedArr);
                                            if (field.key === 'color') { setColors(updatedArr); syncColorVariants(updatedArr); }
                                          }
                                          setDynamicTagInputs({ ...dynamicTagInputs, [field.key]: '' });
                                        }
                                      }
                                    }}
                                    placeholder={field.placeholder || `Add ${field.label} tag and press Enter`}
                                    className="w-full px-3 py-1.5 bg-tradeflow-gray-50 border border-tradeflow-gray-200 rounded-xl text-xs"
                                  />
                                  {field.options && field.options.length > 0 && (
                                    <select
                                      onChange={(e) => {
                                        if (e.target.value) {
                                          const existingArr = Array.isArray(val) ? val : [];
                                          if (!existingArr.includes(e.target.value)) {
                                            const updatedArr = [...existingArr, e.target.value];
                                            setCategoryAttributes({ ...categoryAttributes, [field.key]: updatedArr });
                                            if (field.key === 'size') updateSelectedSizes(updatedArr);
                                            if (field.key === 'color') { setColors(updatedArr); syncColorVariants(updatedArr); }
                                          }
                                          e.target.value = '';
                                        }
                                      }}
                                      className="px-2 py-1.5 bg-tradeflow-gray-50 border border-tradeflow-gray-200 rounded-xl text-xs"
                                    >
                                      <option value="">Preset Tags...</option>
                                      {field.options.map((opt) => (
                                        <option key={opt} value={opt}>{opt}</option>
                                      ))}
                                    </select>
                                  )}
                                </div>

                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {(Array.isArray(val) ? val : (field.key === 'size' ? sizes : field.key === 'color' ? colors : [])).map((tagItem: string, idx: number) => (
                                    <span key={`tag-${field.key}-${tagItem}-${idx}`} className="px-2.5 py-1 bg-tradeflow-green-50 border border-tradeflow-green/20 rounded-lg text-xs font-bold text-green-700 flex items-center gap-1">
                                      <span>{tagItem}</span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const existingArr = Array.isArray(val) ? val : (field.key === 'size' ? sizes : field.key === 'color' ? colors : []);
                                          const updatedArr = existingArr.filter((item: string) => item !== tagItem);
                                          setCategoryAttributes({
                                            ...categoryAttributes,
                                            [field.key]: updatedArr,
                                          });
                                          if (field.key === 'size') updateSelectedSizes(updatedArr);
                                          if (field.key === 'color') { setColors(updatedArr); syncColorVariants(updatedArr); }
                                        }}
                                        className="text-gray-400 hover:text-red-700"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {sizes.length > 0 && (
                <section className="space-y-2 rounded-xl border border-tradeflow-gray-200 bg-white p-4 shadow-sm">
                  <div>
                    <h3 className="text-sm font-extrabold text-tradeflow-navy">Stock by size</h3>
                    <p className="mt-1 text-[10px] text-gray-500">Optional. Leave all blank to use overall stock.</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {sizes.map((size) => (
                      <label key={size} className="flex items-center justify-between gap-2 rounded-lg border border-tradeflow-gray-200 bg-white px-2.5 py-2 text-xs font-semibold">
                        <span className="truncate">{size}</span>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          inputMode="numeric"
                          aria-label={`Stock for size ${size}`}
                          placeholder="—"
                          value={sizeStocks.find((entry) => entry.size === size)?.stock ?? ''}
                          onChange={(event) => handleSizeStockChange(size, event.target.value === '' ? '' : Number(event.target.value))}
                          className="w-16 rounded border border-tradeflow-gray-200 px-2 py-1 text-right font-mono"
                        />
                      </label>
                    ))}
                  </div>
                </section>
              )}

              <section className="space-y-3 rounded-xl border border-tradeflow-gray-200 bg-white p-4 shadow-sm">
                  <div className="border-b border-tradeflow-gray-200 pb-2">
                    <h3 className="text-sm font-extrabold text-tradeflow-navy">Product colors</h3>
                    <p className="mt-0.5 text-[11px] text-gray-500">Detected image colors are added automatically. Add or adjust colors as needed.</p>
                  </div>
                  <ColorPicker
                    colors={colors}
                    onChange={(updatedColors) => {
                      setColors(updatedColors);
                      setCategoryAttributes((previous) => ({ ...previous, color: updatedColors }));
                      syncColorVariants(updatedColors);
                    }}
                  />
              </section>

              {colorVariants.length > 0 && (
                <section className="space-y-2 rounded-xl border border-tradeflow-gray-200 bg-white p-4 shadow-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="text-sm font-extrabold text-tradeflow-navy">Color-wise images</h3>
                  </div>
                  {colorVariants.map((variant, index) => (
                    <div key={`${variant.color}-${index}`} className="grid grid-cols-1 items-center gap-2 rounded-lg border border-tradeflow-gray-200 bg-white p-2 sm:grid-cols-[minmax(150px,1fr)_auto]">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="size-6 shrink-0 rounded-full border border-gray-300"
                          style={{ backgroundColor: getColorHex(variant.color) }}
                          title={getColorName(variant.color)}
                        />
                        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-gray-700">{getColorName(variant.color)}</span>
                        <input
                          type="color"
                          aria-label={`Custom color for variant ${index + 1}`}
                          value={getColorHex(variant.color)}
                          onChange={(event) => updateVariantColor(index, event.target.value.toUpperCase())}
                          className="size-7 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                      </div>
                      <label className="inline-flex cursor-pointer items-center justify-center rounded-md border border-tradeflow-gray-200 px-2.5 py-1.5 text-[10.5px] font-bold text-gray-700 hover:bg-gray-50">
                        {variant.files.length || variant.images.length ? 'Replace images' : 'Add images'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          className="hidden"
                          onChange={async (event) => {
                            const selectedFiles = Array.from(event.target.files || []);
                            const files = selectedFiles
                              .filter((file) => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 5 * 1024 * 1024)
                              .slice(0, 4);
                            if (files.length !== selectedFiles.length) {
                              setFormError('Color images must be JPG, JPEG, PNG or WEBP, no larger than 5 MB, and limited to 4 images.');
                            }
                            updateColorVariant(index, {
                              files,
                              ...(selectedFiles.length > 0 ? { images: [] } : {}),
                            });
                            if (files[0]) {
                              try {
                                const detectedColor = await detectImageColor(files[0]);
                                if (detectedColor) updateVariantColor(index, detectedColor);
                              } catch {
                                setFormError('Could not detect a color from the image. Please select the color manually.');
                              }
                            }
                            event.target.value = '';
                          }}
                        />
                      </label>
                      {(variant.images.length > 0 || variant.files.length > 0) && (
                        <div className="flex flex-wrap gap-1.5 sm:col-span-2">
                          {variant.images.map((image) => (
                            <div key={image} className="relative">
                              <img src={image} alt={`${variant.color} product`} className="size-10 rounded border object-cover" />
                              <button type="button" aria-label="Remove image" onClick={() => updateColorVariant(index, { images: variant.images.filter((item) => item !== image) })} className="absolute -right-1 -top-1 rounded-full bg-white text-gray-600 shadow hover:text-red-600">
                                <X className="size-3.5" />
                              </button>
                            </div>
                          ))}
                          {variant.files.map((file, fileIndex) => (
                            <div key={`${file.name}-${fileIndex}`} className="relative">
                              <img src={URL.createObjectURL(file)} alt={file.name} className="size-10 rounded border object-cover" />
                              <button type="button" aria-label="Remove image" onClick={() => updateColorVariant(index, { files: variant.files.filter((_, currentIndex) => currentIndex !== fileIndex) })} className="absolute -right-1 -top-1 rounded-full bg-white text-gray-600 shadow hover:text-red-600">
                                <X className="size-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </section>
              )}

              {/* Pricing & Stock Inventory */}
              <section className="space-y-4 rounded-xl border border-tradeflow-gray-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="border-b border-tradeflow-gray-200 pb-2">
                  <h3 className="text-sm font-extrabold text-tradeflow-navy">Pricing & inventory</h3>
                  <p className="mt-0.5 text-[11px] text-gray-500">Set your price, stock availability and product status.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1 flex items-center justify-between">
                      <span>Cost Price (₹) <span className="required-marker" aria-hidden="true">*</span></span>
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={costPrice}
                      onChange={(e) => setCostPrice(e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="Cost price"
                      className={`w-full px-3 py-2 border rounded-xl bg-tradeflow-gray-50 font-mono focus:outline-none ${getFieldError('costPrice') ? 'border-red-500 bg-red-50/20' : 'border-tradeflow-gray-200 focus:border-tradeflow-green'}`}
                    />
                    {getFieldError('costPrice') && (
                      <p className="text-[10.5px] text-red-600 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {getFieldError('costPrice')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block font-bold text-tradeflow-navy mb-1">Selling Price (₹) <span className="required-marker" aria-hidden="true">*</span></label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={sellingPrice}
                      onChange={(e) => setSellingPrice(e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="Selling price"
                      className={`w-full px-3 py-2 border rounded-xl bg-white font-mono font-bold text-tradeflow-navy focus:outline-none ${getFieldError('sellingPrice') ? 'border-red-500 bg-red-50/20' : 'border-tradeflow-green/40 focus:border-tradeflow-green'}`}
                    />
                    {getFieldError('sellingPrice') && (
                      <p className="text-[10.5px] text-red-600 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {getFieldError('sellingPrice')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1">Maximum Retail Price (MRP ₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={mrp}
                      onChange={(e) => setMrp(e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="MRP"
                      className={`w-full px-3 py-2 border rounded-xl bg-tradeflow-gray-50 font-mono focus:outline-none ${getFieldError('mrp') ? 'border-red-500 bg-red-50/20' : 'border-tradeflow-gray-200 focus:border-tradeflow-green'}`}
                    />
                    {getFieldError('mrp') && (
                      <p className="text-[10.5px] text-red-600 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {getFieldError('mrp')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1">Stock Quantity <span className="required-marker" aria-hidden="true">*</span></label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={sizeStockConfigured ? sizeStockTotal : stock}
                      readOnly={sizeStockConfigured}
                      onChange={(e) => setStock(e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="Stock quantity"
                      className={`w-full px-3 py-2 border rounded-xl bg-tradeflow-gray-50 focus:outline-none ${getFieldError('stock') ? 'border-red-500 bg-red-50/20' : 'border-tradeflow-gray-200 focus:border-tradeflow-green'}`}
                    />
                    {getFieldError('stock') && (
                      <p className="text-[10.5px] text-red-600 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {getFieldError('stock')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1">Minimum Order Quantity <span className="required-marker" aria-hidden="true">*</span></label>
                    <input
                      type="number"
                      required
                      min={1}
                      step={1}
                      value={minOrderQty}
                      onChange={(e) => setMinOrderQty(e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="MOQ"
                      className={`w-full px-3 py-2 border rounded-xl bg-tradeflow-gray-50 font-mono focus:outline-none ${getFieldError('minOrderQty') ? 'border-red-500 bg-red-50/20' : 'border-tradeflow-gray-200 focus:border-tradeflow-green'}`}
                    />
                    {getFieldError('minOrderQty') && (
                      <p className="text-[10.5px] text-red-600 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {getFieldError('minOrderQty')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1">Order Unit <span className="required-marker" aria-hidden="true">*</span></label>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      placeholder="e.g. piece or set"
                      className={`w-full px-3 py-2 border rounded-xl bg-tradeflow-gray-50 focus:outline-none ${getFieldError('unit') ? 'border-red-500 bg-red-50/20' : 'border-tradeflow-gray-200 focus:border-tradeflow-green'}`}
                    />
                    {getFieldError('unit') && (
                      <p className="text-[10.5px] text-red-600 font-semibold mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {getFieldError('unit')}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-gray-700">Product Status</label>
                    <select
                      value={productStatus}
                      onChange={(event) => setProductStatus(event.target.value as 'ACTIVE' | 'INACTIVE' | 'DRAFT')}
                      className="w-full rounded-xl border border-tradeflow-gray-200 bg-tradeflow-gray-50 px-3 py-2 font-semibold text-gray-800 focus:border-tradeflow-green focus:outline-none"
                    >
                      <option value="ACTIVE">Active</option>
                      <option value="INACTIVE">Inactive</option>
                      <option value="DRAFT">Draft</option>
                    </select>
                  </div>
                </div>
              </section>

              <section className="space-y-3 rounded-xl border border-tradeflow-gray-200 bg-white p-4 shadow-sm sm:p-5">
                <div>
                  <h3 className="text-sm font-extrabold text-tradeflow-navy">Tax details (GST)</h3>
                  <p className="mt-1 text-[10px] text-gray-500">Optional HSN code and GST rates for this product.</p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <input value={hsnCode} onChange={(event) => setHsnCode(event.target.value)} placeholder="HSN Code" aria-label="HSN Code" className="rounded-xl border border-tradeflow-gray-200 bg-white px-3 py-2" />
                  <input type="number" min={0} step="any" inputMode="decimal" value={cgst} onChange={(event) => handleSplitTaxChange('cgst', event.target.value === '' ? '' : Number(event.target.value))} placeholder="CGST %" className="rounded-xl border border-tradeflow-gray-200 bg-white px-3 py-2" />
                  <input type="number" min={0} step="any" inputMode="decimal" value={sgst} onChange={(event) => handleSplitTaxChange('sgst', event.target.value === '' ? '' : Number(event.target.value))} placeholder="SGST %" className="rounded-xl border border-tradeflow-gray-200 bg-white px-3 py-2" />
                  <input type="number" min={0} step="any" inputMode="decimal" value={igst} onChange={(event) => handleIgstChange(event.target.value === '' ? '' : Number(event.target.value))} placeholder="IGST %" aria-label="IGST rate percentage" className="rounded-xl border border-tradeflow-gray-200 bg-white px-3 py-2" />
                  <label className="flex items-center gap-2 rounded-xl border border-tradeflow-gray-200 bg-white px-3 py-2 font-bold text-gray-700"><input type="checkbox" checked={priceIncludesTax} onChange={(event) => setPriceIncludesTax(event.target.checked)} /> Prices include tax</label>
                </div>
              </section>

              {/* Description */}
              <section className="space-y-3 rounded-xl border border-tradeflow-gray-200 bg-white p-4 shadow-sm sm:p-5">
                <label className="block text-sm font-extrabold text-tradeflow-navy">Product description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Product specifications or packaging details..."
                  className="w-full rounded-lg border border-tradeflow-gray-200 bg-tradeflow-gray-50 px-3 py-2.5 text-xs focus:border-tradeflow-green focus:outline-none"
                />
              </section>

              {/* Repeatable Bulk Pricing Tiers */}
              <section className="space-y-3 rounded-xl border border-tradeflow-gray-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-tradeflow-navy">
                      <Tag className="w-4 h-4 text-tradeflow-green" />
                      <span>Bulk Pricing Tiers</span>
                    </h4>
                    <p className="text-[10px] text-gray-600">
                      Optional volume discounts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddPricingTier}
                    className="flex items-center gap-1 rounded-lg border border-tradeflow-gray-200 px-3 py-1.5 text-[10.5px] font-bold text-tradeflow-navy transition-colors hover:bg-tradeflow-gray-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Tier</span>
                  </button>
                </div>

                {pricingTiers.length === 0 ? (
                  <div className="text-[10.5px] text-gray-500 italic">No bulk tiers added. Standard wholesale price applies.</div>
                ) : (
                  <div className="space-y-2">
                    {pricingTiers.map((tier, tIdx) => (
                      <div key={tier.id || (tier as any)._id || `tier-${tIdx}-${tier.minQty}`} className="flex items-center gap-2">
                        <span className="text-gray-500 font-bold shrink-0">Min Qty:</span>
                        <input
                          type="number"
                          min={1}
                          value={tier.minQty}
                          onChange={(e) => handleUpdatePricingTier(tier.id, 'minQty', Number(e.target.value))}
                          className="w-24 px-3 py-1.5 bg-white border border-amber-200 rounded-xl text-xs font-mono font-bold"
                        />
                        <span className="text-gray-500 font-bold shrink-0">Price/Unit (₹):</span>
                        <input
                          type="number"
                          min={0}
                          value={tier.pricePerUnit}
                          onChange={(e) => handleUpdatePricingTier(tier.id, 'pricePerUnit', Number(e.target.value))}
                          className="w-32 px-3 py-1.5 bg-white border border-amber-200 rounded-xl text-xs font-mono font-bold text-tradeflow-navy"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemovePricingTier(tier.id)}
                          className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg shrink-0"
                          title="Remove Tier"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t border-tradeflow-gray-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur sm:-mx-5 sm:px-5">
                <button type="button" onClick={closeProductForm} disabled={isUploading} className="rounded-lg border border-tradeflow-gray-200 bg-white px-4 py-2.5 font-bold text-gray-600 transition-colors hover:bg-tradeflow-gray-50">
                  Cancel
                </button>
                <button type="submit" name="action" value="DRAFT" disabled={isUploading} className="rounded-lg border border-tradeflow-gray-200 bg-white px-4 py-2.5 font-bold text-tradeflow-navy transition-colors hover:bg-tradeflow-gray-50">
                  Save as Draft
                </button>
                <button type="submit" disabled={isUploading} className="inline-flex items-center gap-1.5 rounded-lg bg-tradeflow-green px-5 py-2.5 font-bold text-tradeflow-navy shadow-sm transition-colors hover:bg-tradeflow-green-hover">
                  <Plus className="w-4 h-4" />
                  <span>{isUploading ? 'Saving...' : editingProduct ? 'Save Product' : 'Add Product'}</span>
                </button>
              </div>
            </form>
        </main>
      )}
    </div>
  );
}
