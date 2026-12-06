import { useState, useEffect, useRef, useMemo } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Image as ImageIcon,
  Palette,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { resolveImageUrl, storeApi } from "../api/client";
import { MARKETPLACE_META } from "../utils/marketplaces";
import { formatRupees } from "../utils/currency";
import {
  clearNewProductDraft,
  dataUrlToFile,
  fileToDraftDataUrl,
  hasMeaningfulProductDraft,
  loadNewProductDraft,
  saveNewProductDraft,
} from "../utils/productDraftStorage";

const UNASSIGNED_TAB = "__UNASSIGNED__";

function makeLocalId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function isValidHttpUrl(raw) {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidExternalImageRef(raw) {
  const clean = raw.trim();
  if (!clean) return false;
  if (clean.startsWith("/images/")) return true;
  return isValidHttpUrl(clean);
}

function buildInitialState(product, categories) {
  const isNew = !product?.id;
  if (isNew) {
    const saved = loadNewProductDraft();
    const productColorIds = Array.isArray(saved?.productColorIds)
      ? saved.productColorIds
      : [];
    const savedImages = Array.isArray(saved?.images)
      ? saved.images.map((img, idx) => ({
          ...img,
          localId: img.localId || makeLocalId("draft-img"),
          previewUrl: img.dataUrl || resolveImageUrl(img.externalUrl) || "",
          sort_order: img.sort_order ?? idx,
          isExisting: false,
        }))
      : [];
    const savedVariants = Array.isArray(saved?.variants)
      ? saved.variants.map((v) => ({
          ...v,
          localId: v.localId || makeLocalId("draft-var"),
          isExisting: false,
        }))
      : [];

    const activeColorTab =
      saved?.activeColorTab &&
      (saved.activeColorTab === UNASSIGNED_TAB ||
        productColorIds.includes(saved.activeColorTab))
        ? saved.activeColorTab
        : productColorIds[0] || UNASSIGNED_TAB;

    return {
      name: saved?.name || "",
      productType: saved?.productType || "HANDBAG",
      categoryId: saved?.categoryId || categories[0]?.id || "",
      basePrice: saved?.basePrice ?? "",
      material: saved?.material || "",
      description: saved?.description || "",
      careInstructions: saved?.careInstructions || "",
      dimensions: saved?.dimensions || "",
      closureType: saved?.closureType || "",
      fillMaterial: saved?.fillMaterial || "",
      warmthRating: saved?.warmthRating || "",
      threadCount: saved?.threadCount ?? "",
      isActive: saved?.isActive ?? true,
      isFeatured: saved?.isFeatured ?? false,
      showcaseOrder: String(saved?.showcaseOrder ?? 0),
      marketplaceUrls: {
        amazon_url: saved?.marketplaceUrls?.amazon_url || "",
        flipkart_url: saved?.marketplaceUrls?.flipkart_url || "",
        myntra_url: saved?.marketplaceUrls?.myntra_url || "",
      },
      draftCategories: Array.isArray(saved?.draftCategories) ? saved.draftCategories : [],
      draftColors: Array.isArray(saved?.draftColors) ? saved.draftColors : [],
      draftSizes: Array.isArray(saved?.draftSizes) ? saved.draftSizes : [],
      productColorIds,
      activeColorTab,
      images: savedImages,
      variants: savedVariants,
    };
  }

  const existingImages = (product.images || []).map((img, idx) => ({
    localId: String(img.id),
    serverId: img.id,
    colorId: img.color || null,
    previewUrl: resolveImageUrl(img.image_url) || "/images/bag-tote-cognac.jpg",
    alt_text: img.alt_text || "",
    is_primary: Boolean(img.is_primary),
    sort_order: img.sort_order ?? idx,
    isExisting: true,
  }));

  const existingVariants = (product.variants || []).map((v) => ({
    localId: String(v.id),
    serverId: v.id,
    colorId: v.color_detail?.id || v.color,
    sizeId: v.size_detail?.id || v.size,
    sku: v.sku || "",
    price_override: v.price_override ?? "",
    stock: v.stock ?? 0,
    is_active: v.is_active ?? true,
    isExisting: true,
  }));

  const orderedColorIds = [];
  const pushColorId = (cid) => {
    if (cid && !orderedColorIds.includes(cid)) orderedColorIds.push(cid);
  };
  existingVariants.forEach((v) => pushColorId(v.colorId));
  existingImages.forEach((img) => pushColorId(img.colorId));

  return {
    name: product.name || "",
    productType: product.product_type || "HANDBAG",
    categoryId: product.category?.id || categories[0]?.id || "",
    basePrice: product.base_price ?? "",
    material: product.material || "",
    description: product.description || "",
    careInstructions: product.care_instructions || "",
    dimensions: product.dimensions || "",
    closureType: product.closure_type || "",
    fillMaterial: product.fill_material || "",
    warmthRating: product.warmth_rating || "",
    threadCount: product.thread_count ? String(product.thread_count) : "",
    isActive: product.is_active ?? true,
    isFeatured: product.is_featured ?? false,
    showcaseOrder: String(product.showcase_order ?? 0),
    marketplaceUrls: {
      amazon_url: product.amazon_url || "",
      flipkart_url: product.flipkart_url || "",
      myntra_url: product.myntra_url || "",
    },
    draftCategories: [],
    draftColors: [],
    draftSizes: [],
    productColorIds: orderedColorIds,
    activeColorTab: orderedColorIds[0] || UNASSIGNED_TAB,
    images: existingImages,
    variants: existingVariants,
  };
}

export default function AdminProductEditor({
  product,
  categories,
  colors,
  sizes,
  onPublished,
  onCancel,
  onDraftStatusChange,
  onNotify,
}) {
  const isNew = !product?.id;
  const initial = useMemo(
    () => buildInitialState(product, categories),
    // Initialized once per mounted editor (parent passes key={product?.id || "new-product"})
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Core Product Fields
  const [name, setName] = useState(initial.name);
  const [productType, setProductType] = useState(initial.productType);
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [basePrice, setBasePrice] = useState(initial.basePrice);
  const [material, setMaterial] = useState(initial.material);
  const [description, setDescription] = useState(initial.description);
  const [careInstructions, setCareInstructions] = useState(initial.careInstructions);
  const [dimensions, setDimensions] = useState(initial.dimensions);
  const [closureType, setClosureType] = useState(initial.closureType);
  const [fillMaterial, setFillMaterial] = useState(initial.fillMaterial);
  const [warmthRating, setWarmthRating] = useState(initial.warmthRating);
  const [threadCount, setThreadCount] = useState(initial.threadCount);
  const [isActive, setIsActive] = useState(initial.isActive);
  const [isFeatured, setIsFeatured] = useState(initial.isFeatured);
  const [showcaseOrder, setShowcaseOrder] = useState(initial.showcaseOrder);
  const [marketplaceUrls, setMarketplaceUrls] = useState(initial.marketplaceUrls);

  // Staged local taxonomy (categories / colors / sizes created while drafting)
  const [draftCategories, setDraftCategories] = useState(initial.draftCategories);
  const [draftColors, setDraftColors] = useState(initial.draftColors);
  const [draftSizes, setDraftSizes] = useState(initial.draftSizes);

  // Color Studio state
  const [productColorIds, setProductColorIds] = useState(initial.productColorIds);
  const [activeColorTab, setActiveColorTab] = useState(initial.activeColorTab);
  const [images, setImages] = useState(initial.images);
  const [variants, setVariants] = useState(initial.variants);
  const [deletedImageIds, setDeletedImageIds] = useState([]);
  const [deletedVariantIds, setDeletedVariantIds] = useState([]);

  // Inline UI controls
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [showAddColorPanel, setShowAddColorPanel] = useState(
    () => initial.productColorIds.length === 0
  );
  const [existingColorPickId, setExistingColorPickId] = useState("");
  const [newColorName, setNewColorName] = useState("");
  const [newColorHex, setNewColorHex] = useState("#A66D4F");

  const [showNewSize, setShowNewSize] = useState(false);
  const [newSizeName, setNewSizeName] = useState("");
  const [newSizeOrder, setNewSizeOrder] = useState("1");

  const [varSizeId, setVarSizeId] = useState("");
  const [varSku, setVarSku] = useState("");
  const [varPriceOverride, setVarPriceOverride] = useState("");
  const [varStock, setVarStock] = useState("10");

  const [externalImageUrl, setExternalImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [imagePrimary, setImagePrimary] = useState(false);

  const [publishing, setPublishing] = useState(false);
  const [processingFiles, setProcessingFiles] = useState(false);
  const [error, setError] = useState("");

  // Holds raw File blobs for instant upload without re-decoding if still in memory
  const pendingFilesRef = useRef({});
  const skipInitialPersistRef = useRef(true);
  const quotaWarnedRef = useRef(false);

  const allCategories = useMemo(() => {
    const merged = [...categories, ...draftCategories];
    return merged;
  }, [categories, draftCategories]);

  const allColors = useMemo(() => [...colors, ...draftColors], [colors, draftColors]);
  const allSizes = useMemo(
    () => [...sizes, ...draftSizes].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [sizes, draftSizes]
  );

  // Persist new product draft automatically to localStorage (no backend calls until Done)
  const draftSnapshot = useMemo(
    () => ({
      name,
      productType,
      categoryId,
      basePrice,
      material,
      description,
      careInstructions,
      dimensions,
      closureType,
      fillMaterial,
      warmthRating,
      threadCount,
      isActive,
      isFeatured,
      showcaseOrder,
      marketplaceUrls,
      draftCategories,
      draftColors,
      draftSizes,
      productColorIds,
      activeColorTab,
      images: images.map((img) => ({
        localId: img.localId,
        colorId: img.colorId,
        dataUrl: img.dataUrl || null,
        externalUrl: img.externalUrl || "",
        fileName: img.fileName || "",
        mimeType: img.mimeType || "",
        alt_text: img.alt_text || "",
        is_primary: Boolean(img.is_primary),
        sort_order: img.sort_order ?? 0,
      })),
      variants: variants.map((v) => ({
        localId: v.localId,
        colorId: v.colorId,
        sizeId: v.sizeId,
        sku: v.sku || "",
        price_override: v.price_override ?? "",
        stock: v.stock ?? 0,
        is_active: v.is_active ?? true,
      })),
    }),
    [
      name,
      productType,
      categoryId,
      basePrice,
      material,
      description,
      careInstructions,
      dimensions,
      closureType,
      fillMaterial,
      warmthRating,
      threadCount,
      isActive,
      isFeatured,
      showcaseOrder,
      marketplaceUrls,
      draftCategories,
      draftColors,
      draftSizes,
      productColorIds,
      activeColorTab,
      images,
      variants,
    ]
  );

  useEffect(() => {
    if (!isNew) return;
    if (skipInitialPersistRef.current) {
      skipInitialPersistRef.current = false;
      onDraftStatusChange?.(hasMeaningfulProductDraft(draftSnapshot));
      return;
    }

    if (hasMeaningfulProductDraft(draftSnapshot)) {
      const result = saveNewProductDraft(draftSnapshot);
      if (result.quotaExceeded && !quotaWarnedRef.current) {
        quotaWarnedRef.current = true;
        onNotify("Photo is large; kept in active tab memory (may exceed browser draft quota)");
      }
      onDraftStatusChange?.(true);
    } else {
      clearNewProductDraft();
      onDraftStatusChange?.(false);
    }
  }, [isNew, draftSnapshot, onDraftStatusChange, onNotify]);

  const draftHasContent = isNew && hasMeaningfulProductDraft(draftSnapshot);

  const handleResetDraft = () => {
    clearNewProductDraft();
    pendingFilesRef.current = {};
    quotaWarnedRef.current = false;
    skipInitialPersistRef.current = true;
    setName("");
    setProductType("HANDBAG");
    setCategoryId(categories[0]?.id || "");
    setBasePrice("");
    setMaterial("");
    setDescription("");
    setCareInstructions("");
    setDimensions("");
    setClosureType("");
    setFillMaterial("");
    setWarmthRating("");
    setThreadCount("");
    setIsActive(true);
    setIsFeatured(false);
    setShowcaseOrder("0");
    setMarketplaceUrls({ amazon_url: "", flipkart_url: "", myntra_url: "" });
    setDraftCategories([]);
    setDraftColors([]);
    setDraftSizes([]);
    setProductColorIds([]);
    setActiveColorTab(UNASSIGNED_TAB);
    setImages([]);
    setVariants([]);
    setShowAddColorPanel(true);
    setError("");
    onDraftStatusChange?.(false);
    onNotify("Cleared local draft");
  };

  // Instant Local Category Creation
  const handleStageQuickCategory = () => {
    const clean = newCatName.trim();
    if (!clean) return;
    const existing = allCategories.find(
      (c) => c.name.toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      setCategoryId(existing.id);
      setNewCatName("");
      setShowNewCat(false);
      return;
    }
    const tempId = makeLocalId("draft-cat");
    setDraftCategories((prev) => [...prev, { temp_id: tempId, id: tempId, name: clean }]);
    setCategoryId(tempId);
    setNewCatName("");
    setShowNewCat(false);
    onNotify(`Category "${clean}" staged`);
  };

  // Color Studio Tabs Logic
  const availableUnusedColors = allColors.filter(
    (c) => !productColorIds.includes(c.id)
  );
  const resolvedExistingPick =
    (existingColorPickId &&
      availableUnusedColors.some((c) => c.id === existingColorPickId) &&
      existingColorPickId) ||
    availableUnusedColors[0]?.id ||
    "";

  const addColorTabToProduct = (cid) => {
    setProductColorIds((prev) => (prev.includes(cid) ? prev : [...prev, cid]));
    setActiveColorTab(cid);
    setShowAddColorPanel(false);
    setError("");
  };

  const handleAddExistingColorTab = () => {
    if (!resolvedExistingPick) return;
    addColorTabToProduct(resolvedExistingPick);
  };

  const handleStageNewColorAndTab = () => {
    const clean = newColorName.trim();
    if (!clean) return;
    const existing = allColors.find(
      (c) => c.name.toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      addColorTabToProduct(existing.id);
      setNewColorName("");
      onNotify(`Added "${existing.name}" to product`);
      return;
    }
    const tempId = makeLocalId("draft-color");
    const hex_code = newColorHex || "#A66D4F";
    setDraftColors((prev) => [
      ...prev,
      { temp_id: tempId, id: tempId, name: clean, hex_code },
    ]);
    setNewColorName("");
    addColorTabToProduct(tempId);
    onNotify(`Color "${clean}" added`);
  };

  const handleRemoveColorTab = (cid) => {
    const colorName = allColors.find((c) => c.id === cid)?.name || "color";
    const removedVariantServerIds = variants
      .filter((v) => v.colorId === cid && v.isExisting && v.serverId)
      .map((v) => v.serverId);
    if (removedVariantServerIds.length > 0) {
      setDeletedVariantIds((prev) => [...new Set([...prev, ...removedVariantServerIds])]);
    }
    setVariants((prev) => prev.filter((v) => v.colorId !== cid));
    setImages((prev) =>
      prev.map((img) => (img.colorId === cid ? { ...img, colorId: null } : img))
    );
    const nextColorIds = productColorIds.filter((id) => id !== cid);
    setProductColorIds(nextColorIds);
    if (activeColorTab === cid) {
      setActiveColorTab(nextColorIds[0] || UNASSIGNED_TAB);
    }
    onNotify(`Removed ${colorName} tab`);
  };

  // Image Actions (all instant in local state!)
  const activeColorForPhotos = activeColorTab === UNASSIGNED_TAB ? null : activeColorTab;

  const appendStagedImages = (createdItems) => {
    setImages((prev) => {
      const wantsCover = createdItems.some((item) => item.is_primary) || prev.length === 0;
      const base = wantsCover ? prev.map((img) => ({ ...img, is_primary: false })) : prev;
      const merged = [...base, ...createdItems];
      if (merged.length > 0 && !merged.some((img) => img.is_primary)) {
        merged[0] = { ...merged[0], is_primary: true };
      }
      return merged;
    });
  };

  const handleStageFiles = async (e) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = "";
    if (fileList.length === 0) return;

    setProcessingFiles(true);
    setError("");
    try {
      const staged = [];
      for (let i = 0; i < fileList.length; i += 1) {
        const file = fileList[i];
        const localId = makeLocalId("draft-img");
        pendingFilesRef.current[localId] = file;
        const dataUrl = await fileToDraftDataUrl(file);
        const makePrimary =
          (images.length === 0 && i === 0) ||
          (imagePrimary && i === 0);

        staged.push({
          localId,
          colorId: activeColorForPhotos,
          dataUrl,
          previewUrl: dataUrl,
          fileName: file.name,
          mimeType: file.type,
          alt_text: imageAlt.trim() || name.trim() || file.name,
          is_primary: makePrimary,
          sort_order: images.length + i,
          isExisting: false,
        });
      }
      appendStagedImages(staged);
      setImageAlt("");
      setImagePrimary(false);
      onNotify(`Added ${staged.length} ${staged.length === 1 ? "photo" : "photos"}`);
    } catch (err) {
      setError(err?.message || "Failed to read selected image file.");
    } finally {
      setProcessingFiles(false);
    }
  };

  const handleStageExternalUrl = () => {
    const clean = externalImageUrl.trim();
    if (!clean) return;
    if (!isValidExternalImageRef(clean)) {
      setError("Image URL must begin with https://, http://, or /images/.");
      return;
    }
    setError("");
    const localId = makeLocalId("draft-url");
    const makePrimary = images.length === 0 || imagePrimary;
    appendStagedImages([
      {
        localId,
        colorId: activeColorForPhotos,
        externalUrl: clean,
        previewUrl: resolveImageUrl(clean) || clean,
        alt_text: imageAlt.trim() || name.trim() || "Product photo",
        is_primary: makePrimary,
        sort_order: images.length,
        isExisting: false,
      },
    ]);
    setExternalImageUrl("");
    setImageAlt("");
    setImagePrimary(false);
    onNotify("Added image URL");
  };

  const handleSetPrimaryImage = (localId) => {
    setImages((prev) =>
      prev.map((img) => ({
        ...img,
        is_primary: img.localId === localId,
      }))
    );
    onNotify("Updated cover image");
  };

  const handleMoveImageColor = (localId, nextColorId) => {
    const cleanColorId = nextColorId || null;
    setImages((prev) =>
      prev.map((img) =>
        img.localId === localId ? { ...img, colorId: cleanColorId } : img
      )
    );
    if (cleanColorId && !productColorIds.includes(cleanColorId)) {
      setProductColorIds((prev) => [...prev, cleanColorId]);
    }
    const targetName =
      allColors.find((c) => c.id === cleanColorId)?.name || "General Gallery";
    onNotify(`Moved photo to ${targetName}`);
  };

  const handleRemoveImage = (targetImg) => {
    delete pendingFilesRef.current[targetImg.localId];
    if (targetImg.isExisting && targetImg.serverId) {
      setDeletedImageIds((prev) => [...new Set([...prev, targetImg.serverId])]);
    }
    setImages((prev) => {
      const remaining = prev.filter((img) => img.localId !== targetImg.localId);
      if (remaining.length > 0 && !remaining.some((img) => img.is_primary)) {
        remaining[0] = { ...remaining[0], is_primary: true };
      }
      return remaining;
    });
  };

  // Inline Size Creation & Variant Actions (instant in local state!)
  const handleStageQuickSize = () => {
    const clean = newSizeName.trim();
    if (!clean) return;
    const existing = allSizes.find((s) => s.name.toLowerCase() === clean.toLowerCase());
    if (existing) {
      setVarSizeId(existing.id);
      setNewSizeName("");
      setShowNewSize(false);
      return;
    }
    const tempId = makeLocalId("draft-size");
    setDraftSizes((prev) => [
      ...prev,
      {
        temp_id: tempId,
        id: tempId,
        name: clean,
        sort_order: Math.max(0, Number(newSizeOrder) || 0),
      },
    ]);
    setVarSizeId(tempId);
    setNewSizeName("");
    setShowNewSize(false);
    onNotify(`Size "${clean}" staged`);
  };

  const activeColorVariants =
    activeColorTab !== UNASSIGNED_TAB
      ? variants.filter((v) => v.colorId === activeColorTab)
      : [];

  const takenSizeIdsForActiveColor = new Set(activeColorVariants.map((v) => v.sizeId));
  const resolvedVarSizeId =
    (varSizeId &&
      allSizes.some((s) => s.id === varSizeId) &&
      !takenSizeIdsForActiveColor.has(varSizeId) &&
      varSizeId) ||
    allSizes.find((s) => !takenSizeIdsForActiveColor.has(s.id))?.id ||
    allSizes[0]?.id ||
    "";

  const handleAddVariantForActiveColor = () => {
    if (activeColorTab === UNASSIGNED_TAB) return;
    if (!resolvedVarSizeId) {
      setError("Please add or create a size first.");
      return;
    }
    if (takenSizeIdsForActiveColor.has(resolvedVarSizeId)) {
      const szName = allSizes.find((s) => s.id === resolvedVarSizeId)?.name || "size";
      setError(`${szName} is already added for this color.`);
      return;
    }
    setError("");
    const colorName = allColors.find((c) => c.id === activeColorTab)?.name || "CLR";
    const sizeName = allSizes.find((s) => s.id === resolvedVarSizeId)?.name || "SZ";
    const cleanSlug = (name.trim() || "ZYL").replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase() || "ZYL";
    const autoSku =
      varSku.trim() ||
      `ZYL-${cleanSlug}-${colorName.slice(0, 3).toUpperCase()}-${sizeName.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;

    setVariants((prev) => [
      ...prev,
      {
        localId: makeLocalId("draft-var"),
        colorId: activeColorTab,
        sizeId: resolvedVarSizeId,
        sku: autoSku,
        price_override: varPriceOverride.trim(),
        stock: Math.max(0, Number(varStock) || 0),
        is_active: true,
        isExisting: false,
      },
    ]);
    setVarSku("");
    setVarPriceOverride("");
    setVarStock("10");
  };

  const handleVariantFieldChange = (localId, field, value) => {
    setVariants((prev) =>
      prev.map((v) => (v.localId === localId ? { ...v, [field]: value } : v))
    );
  };

  const handleRemoveVariant = (targetVariant) => {
    if (targetVariant.isExisting && targetVariant.serverId) {
      setDeletedVariantIds((prev) => [...new Set([...prev, targetVariant.serverId])]);
    }
    setVariants((prev) => prev.filter((v) => v.localId !== targetVariant.localId));
  };

  // Single "Done" Publish -> Sends everything to backend atomically
  const handlePublishDone = async () => {
    if (!name.trim()) {
      setError("Product Name is required.");
      return;
    }
    if (!categoryId) {
      setError("Please select or create a category.");
      return;
    }
    const parsedPrice = Number(basePrice);
    if (basePrice === "" || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setError("Please enter a valid non-negative base price.");
      return;
    }
    for (const mp of MARKETPLACE_META) {
      const val = (marketplaceUrls[mp.field] || "").trim();
      if (val && !isValidHttpUrl(val)) {
        setError(`${mp.label} URL must be a valid http:// or https:// link.`);
        return;
      }
    }

    setError("");
    setPublishing(true);

    try {
      const formData = new FormData();

      // Include only referenced draft taxonomy rows so DB stays clean
      const referencedCategoryIds = new Set([categoryId]);
      const referencedColorIds = new Set([
        ...productColorIds,
        ...images.map((i) => i.colorId).filter(Boolean),
        ...variants.map((v) => v.colorId).filter(Boolean),
      ]);
      const referencedSizeIds = new Set(variants.map((v) => v.sizeId).filter(Boolean));

      const productPayload = {
        name: name.trim(),
        product_type: productType,
        category: categoryId,
        base_price: parsedPrice.toFixed(2),
        material: material.trim(),
        description: description.trim(),
        care_instructions: careInstructions.trim(),
        is_active: isActive,
        is_featured: isFeatured,
        showcase_order: Number(showcaseOrder) || 0,
        amazon_url: (marketplaceUrls.amazon_url || "").trim(),
        flipkart_url: (marketplaceUrls.flipkart_url || "").trim(),
        myntra_url: (marketplaceUrls.myntra_url || "").trim(),
        dimensions: productType === "HANDBAG" ? dimensions.trim() : "",
        closure_type: productType === "HANDBAG" ? closureType.trim() : "",
        fill_material: productType === "COMFORTER" ? fillMaterial.trim() : "",
        warmth_rating: productType === "COMFORTER" ? warmthRating.trim() : "",
        thread_count:
          productType === "COMFORTER" && String(threadCount).trim()
            ? Number(threadCount)
            : null,
      };

      const updateImages = [];
      const newImages = [];

      images.forEach((img, idx) => {
        if (img.isExisting && img.serverId) {
          updateImages.push({
            id: img.serverId,
            color_id: img.colorId || null,
            alt_text: img.alt_text || name.trim(),
            is_primary: Boolean(img.is_primary),
            sort_order: idx,
          });
          return;
        }

        const memFile = pendingFilesRef.current[img.localId];
        const restoredFile =
          !memFile && img.dataUrl
            ? dataUrlToFile(img.dataUrl, img.fileName, img.mimeType)
            : null;
        const uploadFile = memFile || restoredFile;

        if (uploadFile) {
          const fileKey = `image_file_${idx}`;
          formData.append(fileKey, uploadFile);
          newImages.push({
            file_key: fileKey,
            color_id: img.colorId || null,
            alt_text: img.alt_text || name.trim(),
            is_primary: Boolean(img.is_primary),
            sort_order: idx,
          });
        } else if (img.externalUrl) {
          newImages.push({
            external_url: img.externalUrl.trim(),
            color_id: img.colorId || null,
            alt_text: img.alt_text || name.trim(),
            is_primary: Boolean(img.is_primary),
            sort_order: idx,
          });
        }
      });

      const updateVariants = [];
      const newVariants = [];

      variants.forEach((v) => {
        if (v.isExisting && v.serverId) {
          updateVariants.push({
            id: v.serverId,
            stock: Math.max(0, Number(v.stock) || 0),
            price_override:
              String(v.price_override ?? "").trim() !== ""
                ? Number(v.price_override).toFixed(2)
                : null,
            is_active: v.is_active ?? true,
          });
        } else {
          newVariants.push({
            color_id: v.colorId,
            size_id: v.sizeId,
            sku: (v.sku || "").trim(),
            price_override:
              String(v.price_override ?? "").trim() !== ""
                ? Number(v.price_override).toFixed(2)
                : null,
            stock: Math.max(0, Number(v.stock) || 0),
            is_active: true,
          });
        }
      });

      const bodyPayload = {
        draft_categories: draftCategories.filter((c) =>
          referencedCategoryIds.has(c.temp_id)
        ),
        draft_colors: draftColors.filter((c) => referencedColorIds.has(c.temp_id)),
        draft_sizes: draftSizes.filter((s) => referencedSizeIds.has(s.temp_id)),
        product: productPayload,
        ...(isNew
          ? {
              images: newImages,
              variants: newVariants,
            }
          : {
              deleted_image_ids: deletedImageIds,
              update_images: updateImages,
              new_images: newImages,
              deleted_variant_ids: deletedVariantIds,
              update_variants: updateVariants,
              new_variants: newVariants,
            }),
      };

      formData.append("payload", JSON.stringify(bodyPayload));

      const response = isNew
        ? await storeApi.publishNewProduct(formData)
        : await storeApi.publishUpdateProduct(product.id, formData);

      if (isNew) {
        clearNewProductDraft();
        pendingFilesRef.current = {};
        onDraftStatusChange?.(false);
      }

      onPublished({
        product: response.product,
        categories: response.categories,
        colors: response.colors,
        sizes: response.sizes,
        isNew,
      });
    } catch (err) {
      setError(err?.message || "Failed to publish product changes.");
    } finally {
      setPublishing(false);
    }
  };

  const unassignedCount = images.filter((img) => !img.colorId).length;
  const showUnassignedTab = productColorIds.length === 0 || unassignedCount > 0;
  const activeColorObj =
    activeColorTab === UNASSIGNED_TAB
      ? null
      : allColors.find((c) => c.id === activeColorTab) || null;
  const activeColorImages = images.filter((img) =>
    activeColorTab === UNASSIGNED_TAB ? !img.colorId : img.colorId === activeColorTab
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {/* Top Action Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexWrap: "wrap" }}>
            <h3 style={{ fontSize: "1.55rem", fontWeight: 400 }}>
              {isNew ? "Add New Product" : `Editing: ${product.name}`}
            </h3>
            <span
              style={{
                fontSize: "0.68rem",
                fontWeight: 600,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                padding: "0.2rem 0.6rem",
                borderRadius: "999px",
                backgroundColor: isNew
                  ? "rgba(94, 107, 92, 0.14)"
                  : "rgba(166, 109, 79, 0.14)",
                color: isNew ? "var(--accent-sage)" : "var(--accent-cognac)",
              }}
            >
              {isNew ? "Stored in LocalStorage • Syncs on Done" : "Staged • Saves on Done"}
            </span>
          </div>
          <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", marginTop: "0.18rem" }}>
            {isNew
              ? "Add product info, colors, per-color photos, and sizes seamlessly — backend request runs once when you hit Done."
              : "Switch colors below to manage each color's dedicated photos and stock cleanly."}
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
          {draftHasContent && (
            <button
              type="button"
              disabled={publishing}
              onClick={handleResetDraft}
              className="btn-secondary"
              style={{ padding: "0.52rem 0.9rem", fontSize: "0.74rem", color: "#b54b4b" }}
            >
              <RotateCcw size={13} />
              <span>Discard Draft</span>
            </button>
          )}
          <button
            type="button"
            disabled={publishing}
            onClick={onCancel}
            className="btn-secondary"
            style={{ padding: "0.52rem 1rem", fontSize: "0.74rem" }}
          >
            Back to Products
          </button>
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            disabled={publishing || processingFiles}
            onClick={handlePublishDone}
            className="btn-primary btn-sheen"
            style={{ padding: "0.55rem 1.25rem", fontSize: "0.76rem" }}
          >
            <Check size={15} />
            <span>
              {publishing
                ? isNew
                  ? "Publishing..."
                  : "Saving..."
                : "Done"}
            </span>
          </motion.button>
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: "0.75rem 1rem",
            borderRadius: "10px",
            backgroundColor: "rgba(181, 75, 75, 0.1)",
            color: "#b54b4b",
            fontSize: "0.84rem",
          }}
        >
          {error}
        </div>
      )}

      {/* Section 1: Core Product Details & Purchase Link */}
      <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <div className="admin-form-grid">
          <div>
            <label className="admin-label">Product Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Le Petit Atelier Bag"
              className="admin-input"
            />
          </div>

          <div>
            <label className="admin-label">Product Type *</label>
            <select
              value={productType}
              onChange={(e) => setProductType(e.target.value)}
              className="admin-select"
            >
              <option value="HANDBAG">Handbag</option>
              <option value="COMFORTER">Comforter</option>
            </select>
          </div>

          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label className="admin-label">Category *</label>
              <button
                type="button"
                onClick={() => setShowNewCat((p) => !p)}
                style={{ fontSize: "0.7rem", color: "var(--accent-cognac)", fontWeight: 600 }}
              >
                {showNewCat ? "Cancel" : "+ New Category"}
              </button>
            </div>
            {showNewCat ? (
              <div style={{ display: "flex", gap: "0.4rem" }}>
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleStageQuickCategory();
                    }
                  }}
                  placeholder="Category name"
                  className="admin-input"
                />
                <button
                  type="button"
                  onClick={handleStageQuickCategory}
                  className="btn-primary"
                  style={{ padding: "0.5rem 0.9rem", fontSize: "0.74rem" }}
                >
                  Add
                </button>
              </div>
            ) : (
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="admin-select"
              >
                {allCategories.length === 0 && <option value="">No categories yet</option>}
                {allCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="admin-label">Base Price (₹ INR) *</label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={basePrice}
              onChange={(e) => setBasePrice(e.target.value)}
              placeholder="2499.00"
              className="admin-input"
            />
          </div>

          <div>
            <label className="admin-label">Material / Shell</label>
            <input
              type="text"
              value={material}
              onChange={(e) => setMaterial(e.target.value)}
              placeholder={
                productType === "COMFORTER"
                  ? "100% Austrian Cotton Batiste"
                  : "Full-Grain Italian Calfskin"
              }
              className="admin-input"
            />
          </div>

          <div>
            <label className="admin-label">Showcase Position Order</label>
            <input
              type="number"
              min="0"
              value={showcaseOrder}
              onChange={(e) => setShowcaseOrder(e.target.value)}
              className="admin-input"
            />
          </div>

          {productType === "HANDBAG" ? (
            <>
              <div>
                <label className="admin-label">Dimensions</label>
                <input
                  type="text"
                  value={dimensions}
                  onChange={(e) => setDimensions(e.target.value)}
                  placeholder='12.5" W × 9" H × 4.5" D'
                  className="admin-input"
                />
              </div>
              <div>
                <label className="admin-label">Closure Type</label>
                <input
                  type="text"
                  value={closureType}
                  onChange={(e) => setClosureType(e.target.value)}
                  placeholder="Brushed Brass Turn-Lock"
                  className="admin-input"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="admin-label">Fill Material</label>
                <input
                  type="text"
                  value={fillMaterial}
                  onChange={(e) => setFillMaterial(e.target.value)}
                  placeholder="750 Fill Power European White Goose Down"
                  className="admin-input"
                />
              </div>
              <div>
                <label className="admin-label">Warmth Rating</label>
                <select
                  value={warmthRating}
                  onChange={(e) => setWarmthRating(e.target.value)}
                  className="admin-select"
                >
                  <option value="">Select Warmth Rating</option>
                  <option value="Lightweight / Summer">Lightweight / Summer</option>
                  <option value="All-Season">All-Season</option>
                  <option value="Heavyweight / Winter">Heavyweight / Winter</option>
                </select>
              </div>
              <div>
                <label className="admin-label">Thread Count</label>
                <input
                  type="number"
                  min="0"
                  value={threadCount}
                  onChange={(e) => setThreadCount(e.target.value)}
                  placeholder="450"
                  className="admin-input"
                />
              </div>
            </>
          )}
        </div>

        <div>
          <label className="admin-label">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe craftsmanship, tactile feel, and interior details..."
            className="admin-textarea"
          />
        </div>

        <div>
          <label className="admin-label">Care Instructions</label>
          <input
            type="text"
            value={careInstructions}
            onChange={(e) => setCareInstructions(e.target.value)}
            placeholder="Condition with neutral beeswax balm or delicate cold wash..."
            className="admin-input"
          />
        </div>

        <div
          style={{
            paddingTop: "0.55rem",
            borderTop: "1px solid var(--border-subtle)",
            display: "flex",
            flexDirection: "column",
            gap: "0.65rem",
          }}
        >
          <div
            style={{
              fontSize: "0.78rem",
              fontWeight: 600,
              color: "var(--accent-cognac)",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            Product Purchase Link (Amazon, Flipkart, or Myntra)
          </div>
          <div className="admin-form-grid">
            {MARKETPLACE_META.map((mp) => (
              <div key={mp.id}>
                <label className="admin-label">{mp.label} URL</label>
                <input
                  type="url"
                  value={marketplaceUrls[mp.field] || ""}
                  onChange={(e) =>
                    setMarketplaceUrls((prev) => ({ ...prev, [mp.field]: e.target.value }))
                  }
                  placeholder={`https://www.${
                    mp.id === "amazon" ? "amazon.in/dp/..." : `${mp.id}.com/...`
                  }`}
                  className="admin-input"
                />
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "1.25rem", paddingTop: "0.35rem" }}>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", fontSize: "0.84rem", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            <span>Visible on Website</span>
          </label>

          <label style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", fontSize: "0.84rem", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
            />
            <span>Feature in Homepage Showcase</span>
          </label>
        </div>
      </div>

      {/* Section 2: Unified Color-First Media & Variants Studio */}
      <div className="admin-card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: "0.75rem",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <Palette size={17} color="var(--accent-cognac)" />
              <h4 style={{ fontSize: "1.28rem", fontWeight: 500 }}>
                Colors, Photos &amp; Sizes
              </h4>
            </div>
            <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: "0.18rem" }}>
              Pick a color below to upload only its photos and set its sizes — shoppers will see only photos of the color they select.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddColorPanel((p) => !p)}
            className="btn-secondary"
            style={{ padding: "0.48rem 0.9rem", fontSize: "0.74rem" }}
          >
            <Plus size={14} />
            <span>{showAddColorPanel ? "Hide Color Picker" : "Add Color to Product"}</span>
          </button>
        </div>

        {/* Inline Add Existing or Brand New Color Panel */}
        {showAddColorPanel && (
          <div className="admin-color-add-box">
            {availableUnusedColors.length > 0 && (
              <div style={{ display: "flex", gap: "0.45rem", alignItems: "center", flex: "1 1 220px" }}>
                <select
                  aria-label="Pick existing color"
                  value={resolvedExistingPick}
                  onChange={(e) => setExistingColorPickId(e.target.value)}
                  className="admin-select"
                >
                  {availableUnusedColors.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddExistingColorTab}
                  className="btn-primary"
                  style={{ padding: "0.55rem 0.9rem", fontSize: "0.73rem", flexShrink: 0 }}
                >
                  Add Color
                </button>
              </div>
            )}

            <div style={{ display: "flex", gap: "0.45rem", alignItems: "center", flex: "1.3 1 260px" }}>
              <input
                type="color"
                value={newColorHex}
                onChange={(e) => setNewColorHex(e.target.value)}
                aria-label="Pick new swatch hex color"
                style={{
                  width: "38px",
                  height: "38px",
                  borderRadius: "8px",
                  border: "1px solid var(--border-strong)",
                  background: "none",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              />
              <input
                type="text"
                value={newColorName}
                onChange={(e) => setNewColorName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleStageNewColorAndTab();
                  }
                }}
                placeholder="Or create new color (e.g. Olive Sage)"
                className="admin-input"
              />
              <button
                type="button"
                disabled={!newColorName.trim()}
                onClick={handleStageNewColorAndTab}
                className="btn-primary"
                style={{ padding: "0.55rem 0.9rem", fontSize: "0.73rem", flexShrink: 0 }}
              >
                Create &amp; Select
              </button>
            </div>
          </div>
        )}

        {/* Color Selector Tabs */}
        <div className="admin-color-tabs">
          {productColorIds.map((cid) => {
            const col = allColors.find((c) => c.id === cid);
            if (!col) return null;
            const photoCount = images.filter((i) => i.colorId === cid).length;
            const sizeCount = variants.filter((v) => v.colorId === cid).length;
            const active = activeColorTab === cid;

            return (
              <div
                key={cid}
                className={`admin-color-tab-wrap ${active ? "active" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => setActiveColorTab(cid)}
                  className="admin-color-tab-btn"
                >
                  <span
                    style={{
                      width: "12px",
                      height: "12px",
                      borderRadius: "50%",
                      backgroundColor: col.hex_code || "#A66D4F",
                      border: "1px solid rgba(0,0,0,0.2)",
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontWeight: 600 }}>{col.name}</span>
                  <span style={{ fontSize: "0.68rem", opacity: 0.72 }}>
                    ({photoCount}p · {sizeCount}s)
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveColorTab(cid)}
                  aria-label={`Remove color ${col.name}`}
                  className="admin-color-tab-remove"
                  title="Remove color from product"
                >
                  <X size={11} />
                </button>
              </div>
            );
          })}

          {showUnassignedTab && (
            <button
              type="button"
              onClick={() => setActiveColorTab(UNASSIGNED_TAB)}
              className={`admin-color-tab-btn admin-color-tab-wrap ${
                activeColorTab === UNASSIGNED_TAB ? "active" : ""
              }`}
              style={{ paddingRight: "0.85rem" }}
            >
              <span>
                {productColorIds.length === 0
                  ? `General Photos (${unassignedCount})`
                  : `Unassigned Photos (${unassignedCount})`}
              </span>
            </button>
          )}
        </div>

        {/* Active Color Split Studio */}
        <div className="admin-split-grid">
          {/* Left Panel: Dedicated Photos for Selected Color Only */}
          <div
            style={{
              padding: "1rem",
              borderRadius: "14px",
              backgroundColor: "var(--bg-primary)",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: "0.9rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                <ImageIcon size={16} color="var(--accent-cognac)" />
                <h5 style={{ fontSize: "1.08rem", fontWeight: 500 }}>
                  {activeColorObj
                    ? `${activeColorObj.name} Photos (${activeColorImages.length})`
                    : `General Photos (${activeColorImages.length})`}
                </h5>
              </div>
              {activeColorObj && (
                <span
                  style={{
                    width: "14px",
                    height: "14px",
                    borderRadius: "50%",
                    backgroundColor: activeColorObj.hex_code,
                    border: "1px solid rgba(0,0,0,0.2)",
                  }}
                />
              )}
            </div>

            {activeColorImages.length > 0 ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(124px, 1fr))",
                  gap: "0.75rem",
                }}
              >
                {activeColorImages.map((img) => (
                  <div
                    key={img.localId}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      borderRadius: "12px",
                      overflow: "hidden",
                      border: img.is_primary
                        ? "2px solid var(--accent-cognac)"
                        : "1px solid var(--border-subtle)",
                      backgroundColor: "var(--bg-card)",
                    }}
                  >
                    <div style={{ position: "relative", aspectRatio: "1" }}>
                      <img
                        src={img.previewUrl || "/images/bag-tote-cognac.jpg"}
                        alt={img.alt_text || name || "Product photo"}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                      <div
                        style={{
                          position: "absolute",
                          insetInline: "4px",
                          bottom: "4px",
                          display: "flex",
                          justifyContent: "space-between",
                          gap: "4px",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleSetPrimaryImage(img.localId)}
                          title="Set as main card cover"
                          style={{
                            padding: "3px 7px",
                            borderRadius: "999px",
                            fontSize: "0.64rem",
                            fontWeight: 600,
                            backgroundColor: img.is_primary
                              ? "var(--accent-cognac)"
                              : "rgba(27,25,23,0.78)",
                            color: "#fff",
                          }}
                        >
                          {img.is_primary ? "★ Cover" : "Make Cover"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(img)}
                          aria-label="Remove photo"
                          style={{
                            width: "24px",
                            height: "24px",
                            borderRadius: "50%",
                            backgroundColor: "rgba(181,75,75,0.92)",
                            color: "#fff",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>

                    {productColorIds.length > 0 && (
                      <div
                        style={{
                          padding: "0.3rem 0.45rem",
                          backgroundColor: "var(--bg-elevated)",
                          borderTop: "1px solid var(--border-subtle)",
                        }}
                      >
                        <select
                          aria-label="Move photo to another color"
                          value={img.colorId || ""}
                          onChange={(e) => handleMoveImageColor(img.localId, e.target.value)}
                          style={{
                            width: "100%",
                            fontSize: "0.68rem",
                            background: "transparent",
                            border: "none",
                            color: "var(--text-primary)",
                            outline: "none",
                            cursor: "pointer",
                          }}
                        >
                          <option value="">General (Unassigned)</option>
                          {allColors
                            .filter((c) => productColorIds.includes(c.id) || c.id === img.colorId)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", lineHeight: 1.5 }}>
                {activeColorObj
                  ? `No photos uploaded for ${activeColorObj.name} yet. Upload one or more angles below — they automatically belong to ${activeColorObj.name}.`
                  : "Upload photos below or add a color tab first to organize photos per color."}
              </p>
            )}

            {/* Add Photo Controls scoped to Active Color */}
            <div
              style={{
                borderTop: "1px solid var(--border-subtle)",
                paddingTop: "0.75rem",
                display: "flex",
                flexDirection: "column",
                gap: "0.6rem",
              }}
            >
              <input
                type="text"
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                placeholder={`Optional alt text for ${activeColorObj?.name || "photo"}...`}
                className="admin-input"
              />
              <label style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", fontSize: "0.79rem", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={imagePrimary}
                  onChange={(e) => setImagePrimary(e.target.checked)}
                />
                <span>Use next added photo as main catalog cover</span>
              </label>

              <label
                className="btn-secondary"
                style={{ width: "100%", padding: "0.62rem 1rem", fontSize: "0.74rem", cursor: "pointer" }}
              >
                <Upload size={15} />
                <span>
                  {processingFiles
                    ? "Reading photos..."
                    : activeColorObj
                    ? `Upload ${activeColorObj.name} Photo(s)`
                    : "Upload Photo File(s)"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={processingFiles}
                  onChange={handleStageFiles}
                  style={{ display: "none" }}
                />
              </label>

              <div style={{ display: "flex", gap: "0.45rem" }}>
                <input
                  type="text"
                  value={externalImageUrl}
                  onChange={(e) => setExternalImageUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleStageExternalUrl();
                    }
                  }}
                  placeholder="Or paste https://... or /images/..."
                  className="admin-input"
                />
                <button
                  type="button"
                  disabled={!externalImageUrl.trim()}
                  onClick={handleStageExternalUrl}
                  className="btn-primary"
                  style={{ padding: "0.52rem 0.9rem", fontSize: "0.73rem", flexShrink: 0 }}
                >
                  Add URL
                </button>
              </div>
            </div>
          </div>

          {/* Right Panel: Sizes & Stock for Selected Color */}
          <div
            style={{
              padding: "1rem",
              borderRadius: "14px",
              backgroundColor: "var(--bg-primary)",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: "0.85rem",
            }}
          >
            <h5 style={{ fontSize: "1.08rem", fontWeight: 500 }}>
              {activeColorObj
                ? `${activeColorObj.name} Sizes & Stock (${activeColorVariants.length})`
                : "Sizes & Stock"}
            </h5>

            {activeColorTab === UNASSIGNED_TAB ? (
              <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: 1.55 }}>
                Click <strong>Add Color to Product</strong> above to create or select a color swatch (like Chalk Ivory or Olive Sage). Then you can attach sizes, stock, and per-color images cleanly for each color.
              </p>
            ) : (
              <>
                {activeColorVariants.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    {activeColorVariants.map((v) => {
                      const sizeObj = allSizes.find((s) => s.id === v.sizeId);
                      const effPrice =
                        String(v.price_override ?? "").trim() !== ""
                          ? v.price_override
                          : basePrice || "0";

                      return (
                        <div
                          key={v.localId}
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "0.5rem",
                            padding: "0.55rem 0.7rem",
                            borderRadius: "10px",
                            backgroundColor: "var(--bg-elevated)",
                            border: "1px solid var(--border-subtle)",
                            fontSize: "0.8rem",
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600 }}>
                              {sizeObj?.name || "Size"} · {formatRupees(effPrice, { alwaysDecimals: true })}
                            </div>
                            <div style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>
                              SKU: {v.sku || "Auto"}
                            </div>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                            <label style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>
                              Price ₹
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="Base"
                                value={v.price_override ?? ""}
                                onChange={(e) =>
                                  handleVariantFieldChange(v.localId, "price_override", e.target.value)
                                }
                                style={{
                                  width: "70px",
                                  marginLeft: "4px",
                                  padding: "0.22rem 0.35rem",
                                  borderRadius: "6px",
                                  border: "1px solid var(--border-strong)",
                                  fontSize: "0.76rem",
                                }}
                              />
                            </label>

                            <label style={{ fontSize: "0.7rem", color: "var(--text-secondary)" }}>
                              Stock
                              <input
                                type="number"
                                min="0"
                                value={v.stock}
                                onChange={(e) =>
                                  handleVariantFieldChange(
                                    v.localId,
                                    "stock",
                                    Math.max(0, Number(e.target.value) || 0)
                                  )
                                }
                                style={{
                                  width: "54px",
                                  marginLeft: "4px",
                                  padding: "0.22rem 0.35rem",
                                  borderRadius: "6px",
                                  border: "1px solid var(--border-strong)",
                                  fontSize: "0.76rem",
                                  textAlign: "center",
                                }}
                              />
                            </label>

                            <button
                              type="button"
                              onClick={() => handleRemoveVariant(v)}
                              aria-label="Delete variant"
                              style={{ color: "#b54b4b", padding: "0.2rem" }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ fontSize: "0.81rem", color: "var(--text-muted)" }}>
                    No sizes added for {activeColorObj?.name} yet — add a size below so shoppers can select this color.
                  </p>
                )}

                <div
                  style={{
                    borderTop: "1px solid var(--border-subtle)",
                    paddingTop: "0.75rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.6rem",
                  }}
                >
                  <div className="admin-form-grid">
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <label className="admin-label">Size</label>
                        <button
                          type="button"
                          onClick={() => setShowNewSize((p) => !p)}
                          style={{ fontSize: "0.68rem", color: "var(--accent-cognac)", fontWeight: 600 }}
                        >
                          {showNewSize ? "Cancel" : "+ New Size"}
                        </button>
                      </div>
                      {showNewSize ? (
                        <div style={{ display: "flex", gap: "0.35rem" }}>
                          <input
                            type="text"
                            value={newSizeName}
                            onChange={(e) => setNewSizeName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleStageQuickSize();
                              }
                            }}
                            placeholder="Size name"
                            className="admin-input"
                          />
                          <input
                            type="number"
                            min="0"
                            value={newSizeOrder}
                            onChange={(e) => setNewSizeOrder(e.target.value)}
                            aria-label="Size sort order"
                            style={{ width: "54px" }}
                            className="admin-input"
                          />
                          <button
                            type="button"
                            onClick={handleStageQuickSize}
                            className="btn-primary"
                            style={{ padding: "0.45rem 0.75rem", fontSize: "0.72rem" }}
                          >
                            Add
                          </button>
                        </div>
                      ) : (
                        <select
                          value={resolvedVarSizeId}
                          onChange={(e) => setVarSizeId(e.target.value)}
                          className="admin-select"
                        >
                          {allSizes.map((s) => (
                            <option
                              key={s.id}
                              value={s.id}
                              disabled={takenSizeIdsForActiveColor.has(s.id)}
                            >
                              {s.name}
                              {takenSizeIdsForActiveColor.has(s.id) ? " (Added)" : ""}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div>
                      <label className="admin-label">Stock Quantity</label>
                      <input
                        type="number"
                        min="0"
                        value={varStock}
                        onChange={(e) => setVarStock(e.target.value)}
                        className="admin-input"
                      />
                    </div>

                    <div>
                      <label className="admin-label">Price Override (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={varPriceOverride}
                        onChange={(e) => setVarPriceOverride(e.target.value)}
                        placeholder="Optional"
                        className="admin-input"
                      />
                    </div>

                    <div>
                      <label className="admin-label">SKU (optional auto)</label>
                      <input
                        type="text"
                        value={varSku}
                        onChange={(e) => setVarSku(e.target.value)}
                        placeholder="Auto-generated"
                        className="admin-input"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!resolvedVarSizeId || takenSizeIdsForActiveColor.has(resolvedVarSizeId)}
                    onClick={handleAddVariantForActiveColor}
                    className="btn-primary"
                    style={{ width: "100%", paddingBlock: "0.62rem", fontSize: "0.74rem" }}
                  >
                    <Plus size={15} />
                    <span>Add Size to {activeColorObj?.name}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Summary & Done Bar */}
      <div
        className="admin-card"
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.85rem",
        }}
      >
        <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
          <strong style={{ color: "var(--text-primary)" }}>{productColorIds.length}</strong> colors ·{" "}
          <strong style={{ color: "var(--text-primary)" }}>{images.length}</strong> photos ·{" "}
          <strong style={{ color: "var(--text-primary)" }}>{variants.length}</strong> variants
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexWrap: "wrap" }}>
          <button
            type="button"
            disabled={publishing}
            onClick={onCancel}
            className="btn-secondary"
            style={{ padding: "0.58rem 1.05rem", fontSize: "0.75rem" }}
          >
            Back
          </button>
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            disabled={publishing || processingFiles}
            onClick={handlePublishDone}
            className="btn-primary btn-sheen"
          >
            <Check size={16} />
            <span>
              {publishing
                ? isNew
                  ? "Publishing Product..."
                  : "Saving Changes..."
                : isNew
                ? "Done — Publish Product"
                : "Done — Save Changes"}
            </span>
          </motion.button>
        </div>
      </div>
    </div>
  );
}
