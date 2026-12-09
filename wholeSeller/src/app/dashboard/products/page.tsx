'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  return COLOR_PALETTE.reduce((closest, color) => {
    const hex = color.hex.slice(1);
    const rgb = [0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
    const distance = rgb.reduce((total, value, index) => total + (value - detected[index]) ** 2, 0);
    return distance < closest.distance ? { hex: color.hex, distance } : closest;
  }, { hex: COLOR_PALETTE[0].hex, distance: Number.POSITIVE_INFINITY }).hex;
}

function ColorPicker({
  colors,
  onChange,
  multiple = true,
}: {
  colors: string[];
  onChange: (colors: string[]) => void;
  multiple?: boolean;
}) {
  const toggleColor = (color: string) => {
    if (!multiple) {
      onChange([color]);
      return;
    }
    onChange(colors.includes(color) ? colors.filter((item) => item !== color) : [...colors, color]);
  };

  return (
    <div className="space-y-3 rounded-xl border border-tradeflow-gray-200 bg-white p-3">
      <div className="flex flex-wrap gap-2">
        {COLOR_PALETTE.map((color) => (
          <button
            key={color.hex}
            type="button"
            title={color.name}
            aria-label={`Select ${color.name}`}
            aria-pressed={colors.some((selected) => getColorHex(selected).toLowerCase() === color.hex.toLowerCase())}
            onClick={() => toggleColor(color.hex)}
            className={`h-8 w-8 rounded-full border shadow-sm transition ${colors.some((selected) => getColorHex(selected).toLowerCase() === color.hex.toLowerCase()) ? 'ring-2 ring-tradeflow-green ring-offset-2' : 'border-gray-300'}`}
            style={{ backgroundColor: color.hex }}
          />
        ))}
        <label className="flex h-8 cursor-pointer items-center gap-2 rounded-full border border-tradeflow-gray-200 px-2 text-[10.5px] font-bold text-gray-700">
          <input
            aria-label="Choose custom RGB color"
            type="color"
            value={getColorHex(colors[colors.length - 1] || '#800000')}
            onChange={(event) => toggleColor(event.target.value.toUpperCase())}
            className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
          />
          Custom RGB
        </label>
      </div>
      {colors.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {colors.map((color, index) => (
            <span key={`${color}-${index}`} className="inline-flex items-center gap-2 rounded-lg border border-tradeflow-gray-200 bg-tradeflow-gray-50 px-2 py-1 text-[10.5px]">
              <span className="h-4 w-4 rounded-full border border-black/15" style={{ backgroundColor: getColorHex(color) }} />
              <span className="font-semibold">{getColorName(color)}</span>
              {multiple && (
                <button type="button" aria-label={`Remove ${getColorName(color)}`} onClick={() => onChange(colors.filter((_, colorIndex) => colorIndex !== index))} className="text-gray-500 hover:text-red-600">
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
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

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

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
  const [imageUrl, setImageUrl] = useState('');
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imageDetectedColors, setImageDetectedColors] = useState<Array<string | null>>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [description, setDescription] = useState('');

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
    setImageUrl('');
    setImageFiles([]);
    setImageDetectedColors([]);
    setDescription('');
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
  }, [canCreateProducts]);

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
    setImageUrl(product.imageUrl);
    setImageFiles([]);
    setImageDetectedColors([]);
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

  const handleProductImageSelection = async (selectedFiles: File[]) => {
    const validFiles = selectedFiles.filter((file) => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
        setFormError(`Image ${file.name} must be JPG, PNG or WEBP and no larger than 5 MB.`);
        return false;
      }
      return true;
    }).slice(0, 5);
    if (!validFiles.length) return;

    setImageFiles(validFiles);
    setImageUrl('');
    const detections = await Promise.all(validFiles.map(async (file) => {
      try {
        return await detectImageColor(file);
      } catch {
        return null;
      }
    }));
    setImageDetectedColors(detections);

    const detectedColors = [...new Set(detections.filter((color): color is string => Boolean(color)))];
    if (!detectedColors.length) {
      setFormError('Could not detect a product color from these images. You can add colors manually.');
      return;
    }

    const nextColors = [...colors];
    detectedColors.forEach((color) => {
      if (!nextColors.some((existing) => getColorHex(existing).toLowerCase() === color.toLowerCase())) {
        nextColors.push(color);
      }
    });
    setColors(nextColors);
    syncColorVariants(nextColors);
    const failedDetectionCount = detections.filter((color) => !color).length;
    setFormError(failedDetectionCount
      ? `Detected colors were added, but detection failed for ${failedDetectionCount} image(s). You can add those colors manually.`
      : null);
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
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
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
      let finalImages: string[] = editingProduct?.images?.length ? [...editingProduct.images] : (imageUrl ? [imageUrl] : []);
      let finalImageUrl = finalImages[0] || imageUrl;
      let uploadedMainImageUrls: string[] = [];

      if (imageFiles.length > 0) {
        setIsUploading(true);
        try {
          const res = await api.uploadProductImages(imageFiles);
          if (res.data && res.data.length > 0) {
            uploadedMainImageUrls = (res.data || []).map((image: any) => typeof image === 'string' ? image : image.url).filter(Boolean);
            finalImages = [...new Set([...finalImages, ...uploadedMainImageUrls])];
            finalImageUrl = finalImages[0] || imageUrl;
          }
        } catch (err: any) {
          setIsUploading(false);
          setFormError('Failed to upload images: ' + err.message);
          return;
        }
        setIsUploading(false);
      }

      const uploadedColorVariants = await Promise.all(colorVariants.map(async (variant) => {
        const uploaded = variant.files.length > 0 ? await api.uploadProductImages(variant.files) : { data: [] };
        const rawUploaded: string[] = ((uploaded as any).data || []).map((img: any) => typeof img === 'string' ? img : img.url).filter(Boolean);
        const detectedImages = uploadedMainImageUrls.filter((_, imageIndex) => {
          const detectedColor = imageDetectedColors[imageIndex];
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
          colors: colors.map(getColorName),
          colorVariants: uploadedColorVariants.map((variant) => ({ ...variant, color: getColorName(variant.color) })),
          ...taxDetails,
          additionalOptions: validOptions,
          pricingTiers,
          categoryAttributes: finalCategoryAttrs,
        });
        setEditingProduct(null);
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
          colors: colors.map(getColorName),
          colorVariants: uploadedColorVariants.map((variant) => ({ ...variant, color: getColorName(variant.color) })),
          ...taxDetails,
          additionalOptions: validOptions,
          pricingTiers,
          categoryAttributes: finalCategoryAttrs,
        });
        setShowAddModal(false);
      }
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save product. Please check form fields.');
      setFormFieldErrors(Array.isArray(err?.errors) ? err.errors : []);
    }
  };

  return (
    <div className="space-y-6">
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

      {/* DYNAMIC CATEGORY-DRIVEN ADD / EDIT PRODUCT MODAL FORM */}
      {(showAddModal || editingProduct) && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto border border-tradeflow-gray-200 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-tradeflow-gray-200">
              <div>
                <h2 className="text-lg font-extrabold text-tradeflow-navy">
                  {editingProduct ? 'Edit Product' : 'Add Product'}
                </h2>
                <p className="text-xs text-gray-500">Enter product details and pricing</p>
              </div>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setEditingProduct(null);
                  setFormError(null);
                  setFormFieldErrors([]);
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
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

            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              {/* Basic Details */}
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold text-gray-500 uppercase tracking-wider pb-1 border-b border-gray-200">
                  Product Details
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
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">Product Image <span className="required-marker" aria-hidden="true">*</span></label>
                    <div 
                      className="border-2 border-dashed border-tradeflow-green rounded-xl bg-tradeflow-gray-50 p-4 text-center cursor-pointer hover:bg-red-50 transition"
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
                        accept="image/jpeg, image/png, image/webp"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files) void handleProductImageSelection(Array.from(e.target.files));
                          e.target.value = '';
                        }}
                      />
                      {imageFiles.length > 0 ? (
                        <div className="flex flex-wrap gap-2 justify-center mt-2">
                          {imageFiles.map((f, i) => (
                            <img key={i} src={URL.createObjectURL(f)} alt="preview" className="w-16 h-16 object-cover rounded-md border" />
                          ))}
                        </div>
                      ) : imageUrl ? (
                        <img src={imageUrl} alt="preview" className="w-16 h-16 object-cover rounded-md border mx-auto mt-2" />
                      ) : (
                        <span className="text-sm text-gray-500">Upload images (max 5)</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {currentSchema.map((field) => {
                        const val = categoryAttributes[field.key];

                        return (
                          <div key={field.key} className={field.type === 'multiselect' ? 'sm:col-span-2' : ''}>
                            <label className="block font-bold text-gray-700 mb-1 text-xs">
                              {field.label} {field.required && <span className="required-marker" aria-hidden="true">*</span>}
                            </label>

                            {field.key === 'color' && (
                              <ColorPicker
                                colors={Array.isArray(val) && val.length > 0 ? val : colors}
                                onChange={(updatedColors) => {
                                  setColors(updatedColors);
                                  setCategoryAttributes({ ...categoryAttributes, color: updatedColors });
                                  syncColorVariants(updatedColors);
                                }}
                              />
                            )}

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
                <div className="space-y-2 rounded-xl border border-tradeflow-gray-200 bg-tradeflow-gray-50 p-3">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-500">Stock by size</h3>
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
                </div>
              )}

              {categoryName && !currentAttributeSchema.some((field) => field.key === 'color') && (
                <div className="space-y-2 rounded-xl border border-tradeflow-gray-200 bg-tradeflow-gray-50 p-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-500">Product colors</h3>
                  <ColorPicker
                    colors={colors}
                    onChange={(updatedColors) => {
                      setColors(updatedColors);
                      syncColorVariants(updatedColors);
                    }}
                  />
                </div>
              )}

              {colorVariants.length > 0 && (
                <div className="space-y-2 rounded-xl border border-tradeflow-gray-200 bg-tradeflow-gray-50 p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-500">Color-wise images</h3>
                  </div>
                  {colorVariants.map((variant, index) => (
                    <div key={`${variant.color}-${index}`} className="grid grid-cols-1 items-center gap-2 rounded-lg border border-tradeflow-gray-200 bg-white p-2 sm:grid-cols-[minmax(150px,1fr)_auto]">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="size-6 shrink-0 rounded-full border border-gray-300"
                          style={{ backgroundColor: getColorHex(variant.color) }}
                          title={getColorName(variant.color)}
                        />
                        <select
                          aria-label={`Color for variant ${index + 1}`}
                          value={COLOR_PALETTE.some((color) => color.hex.toLowerCase() === getColorHex(variant.color).toLowerCase()) ? getColorHex(variant.color) : ''}
                          onChange={(event) => event.target.value && updateVariantColor(index, event.target.value)}
                          className="min-w-0 flex-1 rounded-md border border-tradeflow-gray-200 bg-white px-2 py-1.5 text-xs font-semibold"
                        >
                          {!COLOR_PALETTE.some((color) => color.hex.toLowerCase() === getColorHex(variant.color).toLowerCase()) && (
                            <option value="">{getColorName(variant.color)}</option>
                          )}
                          {COLOR_PALETTE.map((color) => (
                            <option key={color.hex} value={color.hex}>{color.name}</option>
                          ))}
                        </select>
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
                </div>
              )}

              {/* Pricing & Stock Inventory */}
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold text-gray-500 uppercase tracking-wider pb-1 border-b border-gray-200">
                  Pricing & Inventory
                </h3>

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
                    <label className="block font-bold text-tradeflow-navy mb-1">Wholesale Price (₹) <span className="required-marker" aria-hidden="true">*</span></label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={sellingPrice}
                      onChange={(e) => setSellingPrice(e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="Wholesale price"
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
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-tradeflow-gray-200 bg-tradeflow-gray-50 p-4">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-500">Tax Details (GST)</h3>
                  <p className="mt-1 text-[10px] text-gray-500">Optional HSN code and GST rates for this product.</p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <input value={hsnCode} onChange={(event) => setHsnCode(event.target.value)} placeholder="HSN Code" aria-label="HSN Code" className="rounded-xl border border-tradeflow-gray-200 bg-white px-3 py-2" />
                  <input type="number" min={0} step="any" inputMode="decimal" value={cgst} onChange={(event) => handleSplitTaxChange('cgst', event.target.value === '' ? '' : Number(event.target.value))} placeholder="CGST %" className="rounded-xl border border-tradeflow-gray-200 bg-white px-3 py-2" />
                  <input type="number" min={0} step="any" inputMode="decimal" value={sgst} onChange={(event) => handleSplitTaxChange('sgst', event.target.value === '' ? '' : Number(event.target.value))} placeholder="SGST %" className="rounded-xl border border-tradeflow-gray-200 bg-white px-3 py-2" />
                  <input type="number" min={0} step="any" inputMode="decimal" value={igst} onChange={(event) => handleIgstChange(event.target.value === '' ? '' : Number(event.target.value))} placeholder="IGST %" aria-label="IGST rate percentage" className="rounded-xl border border-tradeflow-gray-200 bg-white px-3 py-2" />
                  <label className="flex items-center gap-2 rounded-xl border border-tradeflow-gray-200 bg-white px-3 py-2 font-bold text-gray-700"><input type="checkbox" checked={priceIncludesTax} onChange={(event) => setPriceIncludesTax(event.target.checked)} /> Prices include tax</label>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block font-bold text-gray-700 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Product specifications or packaging details..."
                  className="w-full px-3.5 py-2 border border-tradeflow-gray-200 rounded-xl bg-tradeflow-gray-50 focus:border-tradeflow-green focus:outline-none"
                />
              </div>

              {/* Repeatable Bulk Pricing Tiers */}
              <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-extrabold text-amber-500 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <Tag className="w-4 h-4 text-amber-500" />
                      <span>Bulk Pricing Tiers</span>
                    </h4>
                    <p className="text-[10px] text-gray-600">
                      Optional volume discounts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddPricingTier}
                    className="px-3 py-1.5 bg-amber-500 text-white text-[10.5px] font-bold rounded-xl hover:bg-amber-600 transition-colors flex items-center gap-1"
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
              </div>

              {/* Submit Buttons */}
              <div className="pt-3 border-t border-tradeflow-gray-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setEditingProduct(null);
                    setFormError(null);
                    setFormFieldErrors([]);
                  }}
                  disabled={isUploading}
                  className="px-4 py-2.5 bg-tradeflow-gray-50 text-gray-600 font-bold rounded-xl hover:bg-tradeflow-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploading}
                  className="px-5 py-2.5 bg-tradeflow-green text-tradeflow-navy font-bold rounded-xl hover:bg-tradeflow-green-hover shadow-md transition-all flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isUploading ? 'Saving...' : editingProduct ? 'Save' : 'Add Product'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
