import { authenticatedFetch } from '../services/authenticatedFetch';
import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Package, LogOut, DollarSign, Plus, Edit2, Trash2, Box, Search, Filter, ChevronDown, X, LayoutDashboard, Eye, MapPin, CreditCard, UserRound, AlertTriangle, Activity, RefreshCw, Truck, ExternalLink, BarChart3 } from 'lucide-react';
import { isUsableTrackingUrl } from '../utils/trackingUrl';
import AdminProductVariants from '../components/AdminProductVariants';
import AdminInventoryLots from '../components/AdminInventoryLots';
import { useToast } from '../context/ToastContext';

export default function AdminDashboard() {
  const { notify } = useToast();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'orders' | 'products' | 'reports' | 'coupons' | 'promotions' | 'users'>('dashboard');
  const [managedUsers, setManagedUsers] = useState<any[]>([]);
  const [roleSearch, setRoleSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [roleSavingId, setRoleSavingId] = useState<number | null>(null);
  const [roleMessage, setRoleMessage] = useState('');
  const [roleError, setRoleError] = useState('');
  const [adminForm, setAdminForm] = useState<'product' | 'coupon' | 'combo' | 'category' | null>(null);
  const [reportFrom, setReportFrom] = useState(`${new Date().getFullYear()}-01-01`);
  const [reportTo, setReportTo] = useState(new Date().toISOString().slice(0, 10));
  const [reportData, setReportData] = useState<any>(null);
  const [reportError, setReportError] = useState('');
  const [activeRevenueDate, setActiveRevenueDate] = useState('');
  const [coupons, setCoupons] = useState<any[]>([]);
  const [couponForm, setCouponForm] = useState({ code: '', discountType: 'PERCENT', discountValue: '', minimumOrderAmount: '0', maxUses: '', expiresAt: '' });
  const [couponMessage, setCouponMessage] = useState('');
  const [promotions, setPromotions] = useState<any>({ combos: [], category_promotions: [] });
  const [promotionMessage, setPromotionMessage] = useState('');
  const [comboForm, setComboForm] = useState({ name: '', productIds: [] as string[], discountType: 'PERCENT', discountValue: '', maxUses: '', expiresAt: '' });
  const [groupForm, setGroupForm] = useState({ name: '', categoryId: '', minimumQuantity: '2', discountType: 'PERCENT', discountValue: '', maxUses: '', expiresAt: '' });
  const [comboSearch, setComboSearch] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string>('5');
  const [selectedYear, setSelectedYear] = useState<string>('2026');

  const [orders, setOrders] = useState<any[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [adminDetail, setAdminDetail] = useState<{ title: string; fields: Array<{ label: string; value: string }> } | null>(null);
  const [orderDetailLoading, setOrderDetailLoading] = useState(false);
  const [orderDetailError, setOrderDetailError] = useState('');
  const [trackingSaving, setTrackingSaving] = useState(false);
  const [trackingSaveMessage, setTrackingSaveMessage] = useState('');
  const [showOrderFilters, setShowOrderFilters] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderDateOrder, setOrderDateOrder] = useState<'desc' | 'asc'>('desc');
  const [products, setProducts] = useState<any[]>([]);
  const [lowStockProducts, setLowStockProducts] = useState<any[]>([]);
  const [inventoryMovements, setInventoryMovements] = useState<any[]>([]);
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [inventoryError, setInventoryError] = useState('');
  const [movementSearch, setMovementSearch] = useState('');
  const [movementTypeFilter, setMovementTypeFilter] = useState('all');
  const [adminPage, setAdminPage] = useState(1);
  const [inventorySearch, setInventorySearch] = useState('');
  const [showInventoryFilters, setShowInventoryFilters] = useState(false);
  const [inventoryCategory, setInventoryCategory] = useState('All');
  const [inventoryStock, setInventoryStock] = useState<'all' | 'in_stock' | 'out_of_stock'>('all');
  const [inventoryDateOrder, setInventoryDateOrder] = useState<'desc' | 'asc'>('desc');
  const ADMIN_ITEMS_PER_PAGE = 12;

  const openAdminDetail = (title: string, values: Record<string, unknown>) => {
    setAdminDetail({ title, fields: Object.entries(values).map(([label, value]) => ({ label, value: value == null || value === '' ? '—' : String(value) })) });
  };

  const filteredAdminOrders = orders
    .filter(order => orderStatusFilter === 'all' || order.status === orderStatusFilter)
    .sort((first, second) => {
      const firstDate = new Date(first.created_at || 0).getTime();
      const secondDate = new Date(second.created_at || 0).getTime();
      return orderDateOrder === 'asc' ? firstDate - secondDate : secondDate - firstDate;
    });

  const activeOrderFilterCount = Number(orderStatusFilter !== 'all') + Number(orderDateOrder !== 'desc');

  const orderSummaryCards = [
    { label: 'Total orders', count: orders.length, status: 'all', icon: Package },
    { label: 'Pending', count: orders.filter(order => String(order.status).toLowerCase() === 'pending').length, status: 'pending', icon: Activity },
    { label: 'Paid', count: orders.filter(order => String(order.status).toLowerCase() === 'paid').length, status: 'paid', icon: DollarSign },
    { label: 'Shipped', count: orders.filter(order => String(order.status).toLowerCase() === 'shipped').length, status: 'shipped', icon: Truck },
    { label: 'Delivered', count: orders.filter(order => String(order.status).toLowerCase() === 'delivered').length, status: 'delivered', icon: Box },
    { label: 'Cancelled', count: orders.filter(order => String(order.status).toLowerCase() === 'cancelled').length, status: 'cancelled', icon: AlertTriangle }
  ];

  const activeRevenueValue = activeRevenueDate && reportData?.daily_revenue?.[activeRevenueDate] !== undefined
    ? Number(reportData.daily_revenue[activeRevenueDate])
    : null;
  const activeRevenueOrderCount = activeRevenueDate ? Number(reportData?.daily_paid_orders?.[activeRevenueDate] || 0) : 0;
  const formatReportDate = (date: string) => {
    const [year, month, day] = date.split('-').map(Number);
    return new Intl.DateTimeFormat('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day)));
  };

  const clearOrderFilters = () => {
    setOrderStatusFilter('all');
    setOrderDateOrder('desc');
  };

  const filteredAdminProducts = products
    .filter(product => {
      const keyword = inventorySearch.trim().toLowerCase();
      const productName = String(product.name || '').toLowerCase();
      const categoryName = String(product.category_name || product.category?.name || '').toLowerCase();
      const matchesSearch = !keyword || productName.includes(keyword) || categoryName.includes(keyword);
      const matchesCategory = inventoryCategory === 'All' || categoryName === inventoryCategory.toLowerCase();
      const parsedStock = Number(product.stock_quantity);
      const stock = Number.isFinite(parsedStock) ? parsedStock : 0;
      const matchesStock = inventoryStock === 'all' || (inventoryStock === 'in_stock' ? stock > 0 : stock === 0);
      return matchesSearch && matchesCategory && matchesStock;
    })
    .sort((first, second) => {
      const firstDate = new Date(first.created_at || 0).getTime();
      const secondDate = new Date(second.created_at || 0).getTime();
      return inventoryDateOrder === 'asc' ? firstDate - secondDate : secondDate - firstDate;
    });

  const filteredInventoryMovements = inventoryMovements.filter(movement => {
    const keyword = movementSearch.trim().toLowerCase();
    const searchable = [movement.product_name, movement.movement_type, movement.reference_type, movement.reference_id]
      .filter(value => value !== null && value !== undefined).join(' ').toLowerCase();
    return (!keyword || searchable.includes(keyword))
      && (movementTypeFilter === 'all' || movement.movement_type === movementTypeFilter);
  });

  const outOfStockCount = products.filter(product => Number(product.stock_quantity) <= 0).length;
  const totalUnitsInStock = products.reduce((total, product) => total + Math.max(0, Number(product.stock_quantity) || 0), 0);

  const totalAdminPages = Math.max(1, Math.ceil(filteredAdminProducts.length / ADMIN_ITEMS_PER_PAGE));
  const paginatedAdminProducts = filteredAdminProducts.slice(
    (adminPage - 1) * ADMIN_ITEMS_PER_PAGE,
    adminPage * ADMIN_ITEMS_PER_PAGE
  );

  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [productToDelete, setProductToDelete] = useState<any>(null);
  const [productSaveError, setProductSaveError] = useState('');
  const [stockReason, setStockReason] = useState('');
  const [imageUploading, setImageUploading] = useState(false);
  const [imageUploadMessage, setImageUploadMessage] = useState('');
  const productFormRef = useRef<HTMLDivElement>(null);
  const stockInputRef = useRef<HTMLInputElement>(null);
  const [productForm, setProductForm] = useState({
    name: '', description: '', price: '', category_id: '1', stock_quantity: '', image_url: ''
  });

  useEffect(() => {
    fetchOrders();
    fetchProducts();
  }, []);

  const fetchOrders = async () => {
    const token = localStorage.getItem('token');
    try {
      const res = await authenticatedFetch('/api/admin/orders', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setOrders(await res.json());
    } catch (error) { console.error(error); }
  };

  const fetchReport = async () => {
    setReportError('');
    try {
      const response = await authenticatedFetch(`/api/admin/reports?from=${reportFrom}&to=${reportTo}`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'Unable to load report.');
      setReportData(data);
      setActiveRevenueDate('');
    } catch (error) { setReportError(error instanceof Error ? error.message : 'Unable to load report.'); }
  };

  const fetchCoupons = async () => {
    const response = await authenticatedFetch('/api/admin/coupons', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
    if (response.ok) setCoupons(await response.json());
  };

  const fetchPromotions = async () => {
    const response = await authenticatedFetch('/api/admin/promotions', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
    if (response.ok) setPromotions(await response.json());
  };

  const fetchManagedUsers = async () => {
    setRoleError('');
    try {
      const response = await authenticatedFetch('/api/admin/users', { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'Unable to load users.');
      setManagedUsers(data);
    } catch (error) {
      setRoleError(error instanceof Error ? error.message : 'Unable to load users.');
    }
  };

  const updateManagedUserRole = async (id: number, role: string) => {
    setRoleSavingId(id);
    setRoleMessage('');
    setRoleError('');
    try {
      const response = await authenticatedFetch(`/api/admin/users/${id}/role`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ role })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || data.error || 'Unable to update role.');
      setManagedUsers(current => current.map(item => item.id === id ? data : item));
      setRoleMessage(`Role updated for ${data.email}.`);
    } catch (error) {
      setRoleError(error instanceof Error ? error.message : 'Unable to update role.');
      fetchManagedUsers();
    } finally {
      setRoleSavingId(null);
    }
  };

  const filteredManagedUsers = managedUsers.filter(item => {
    const query = roleSearch.trim().toLowerCase();
    const searchable = `${item.fullName || ''} ${item.email || ''}`.toLowerCase();
    return (!query || searchable.includes(query)) && (roleFilter === 'all' || item.role === roleFilter);
  });
  const activeRoleFilterCount = Number(roleSearch.trim().length > 0) + Number(roleFilter !== 'all');
  const clearRoleFilters = () => {
    setRoleSearch('');
    setRoleFilter('all');
  };

  const createPromotion = async (event: React.FormEvent, kind: 'combos' | 'category') => {
    event.preventDefault(); setPromotionMessage('');
    const isCombo = kind === 'combos';
    if (isCombo && comboForm.productIds.length < 2) {
      setPromotionMessage('Choose at least two different products for this combo.');
      return;
    }
    const body = isCombo
      ? { name: comboForm.name, product_ids: comboForm.productIds.map(Number), discount_type: comboForm.discountType, discount_value: Number(comboForm.discountValue), max_uses: comboForm.maxUses ? Number(comboForm.maxUses) : null, expires_at: comboForm.expiresAt || null }
      : { name: groupForm.name, category_id: Number(groupForm.categoryId), minimum_quantity: Number(groupForm.minimumQuantity), discount_type: groupForm.discountType, discount_value: Number(groupForm.discountValue), max_uses: groupForm.maxUses ? Number(groupForm.maxUses) : null, expires_at: groupForm.expiresAt || null };
    const response = await authenticatedFetch(`/api/admin/promotions/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` }, body: JSON.stringify(body) });
    const data = await response.json();
    if (!response.ok) { setPromotionMessage(data.message || data.error || 'Unable to create promotion.'); return; }
    setPromotionMessage(`${data.name} created.`); fetchPromotions();
    if (isCombo) { setComboForm({ name: '', productIds: [], discountType: 'PERCENT', discountValue: '', maxUses: '', expiresAt: '' }); setComboSearch(''); }
    else setGroupForm({ name: '', categoryId: '', minimumQuantity: '2', discountType: 'PERCENT', discountValue: '', maxUses: '', expiresAt: '' });
    setAdminForm(null);
  };

  const createCoupon = async (event: React.FormEvent) => {
    event.preventDefault(); setCouponMessage('');
    const response = await authenticatedFetch('/api/admin/coupons', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
      body: JSON.stringify({ code: couponForm.code, discount_type: couponForm.discountType, discount_value: Number(couponForm.discountValue), minimum_order_amount: Number(couponForm.minimumOrderAmount), max_uses: couponForm.maxUses ? Number(couponForm.maxUses) : null, expires_at: couponForm.expiresAt || null })
    });
    const data = await response.json();
    if (!response.ok) { setCouponMessage(data.error || 'Unable to create coupon.'); return; }
    setCouponMessage(`Coupon ${data.code} created.`); setCouponForm({ code: '', discountType: 'PERCENT', discountValue: '', minimumOrderAmount: '0', maxUses: '', expiresAt: '' }); fetchCoupons(); setAdminForm(null);
  };

  const fetchProducts = async () => {
    const token = localStorage.getItem('token');
    setInventoryLoading(true);
    setInventoryError('');
    try {
      const [productsRes, lowStockRes, movementsRes] = await Promise.all([
        authenticatedFetch('/api/products'),
        authenticatedFetch('/api/admin/inventory/low-stock', { headers: { 'Authorization': `Bearer ${token}` } }),
        authenticatedFetch('/api/admin/inventory/movements', { headers: { 'Authorization': `Bearer ${token}` } })
      ]);
      if (!productsRes.ok || !lowStockRes.ok || !movementsRes.ok) throw new Error('Unable to load inventory data.');
      const [productData, lowStockData, movementData] = await Promise.all([productsRes.json(), lowStockRes.json(), movementsRes.json()]);
      setProducts(productData);
      setLowStockProducts(lowStockData);
      setInventoryMovements(movementData);
    } catch (error) {
      console.error(error);
      setInventoryError('Inventory data could not be loaded. Check the connection and try again.');
    } finally {
      setInventoryLoading(false);
    }
  };

  const handleInventorySearch = (value: string) => {
    setInventorySearch(value);
    setAdminPage(1);
  };

  const inventoryCategories = ['All', ...Array.from(new Set(products.map(product => product.category_name || product.category?.name).filter(Boolean)))];
  const promotionCategories: Array<{ id: number; name: string }> = Array.from(new Map<number, { id: number; name: string }>(products.filter(product => product.category?.id).map(product => [product.category.id, { id: product.category.id, name: product.category.name }] as [number, { id: number; name: string }])).values());
  const matchingComboProducts = products.filter(product => String(product.name || '').toLowerCase().includes(comboSearch.trim().toLowerCase()));
  const activeInventoryFilterCount = Number(inventoryCategory !== 'All') + Number(inventoryStock !== 'all') + Number(inventoryDateOrder !== 'desc');

  const clearInventoryFilters = () => {
    setInventoryCategory('All');
    setInventoryStock('all');
    setInventoryDateOrder('desc');
    setAdminPage(1);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleStatusChange = async (id: number, newStatus: string) => {
    const token = localStorage.getItem('token');
    try {
      const res = await authenticatedFetch(`/api/admin/orders/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        fetchOrders();
        fetchProducts();
      } else {
        const message = await res.text();
        notify(message || 'Unable to update the order status.', 'error');
        fetchOrders();
      }
    } catch (error) {
      console.error(error);
      notify('Unable to connect to the server.', 'error');
      fetchOrders();
    }
  };

  const openOrderDetail = async (id: number) => {
    setSelectedOrder(null);
    setOrderDetailError('');
    setTrackingSaveMessage('');
    setOrderDetailLoading(true);
    const token = localStorage.getItem('token');
    try {
      const res = await authenticatedFetch(`/api/admin/orders/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error();
      setSelectedOrder(await res.json());
    } catch {
      setOrderDetailError('Unable to load order details.');
    } finally {
      setOrderDetailLoading(false);
    }
  };

  const closeOrderDetail = () => {
    setSelectedOrder(null);
    setOrderDetailError('');
    setOrderDetailLoading(false);
    setTrackingSaveMessage('');
  };

  const handleSaveTracking = async () => {
    if (!selectedOrder) return;
    const carrier = String(selectedOrder.tracking_carrier || '').trim();
    const trackingNumber = String(selectedOrder.tracking_number || '').trim();
    if (!carrier || !trackingNumber) {
      setTrackingSaveMessage('Carrier and tracking number are required.');
      return;
    }
    setTrackingSaving(true);
    setTrackingSaveMessage('');
    const token = localStorage.getItem('token');
    try {
      const response = await authenticatedFetch(`/api/admin/orders/${selectedOrder.id}/tracking`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          carrier,
          tracking_number: trackingNumber,
          tracking_url: selectedOrder.tracking_url || ''
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Unable to save tracking details.');
      setSelectedOrder((current: any) => current ? ({
        ...current,
        tracking_carrier: data.tracking_carrier || '',
        tracking_number: data.tracking_number || '',
        tracking_url: data.tracking_url || ''
      }) : current);
      setTrackingSaveMessage('Tracking details saved.');
    } catch (error: any) {
      setTrackingSaveMessage(error.message || 'Unable to save tracking details.');
    } finally {
      setTrackingSaving(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setProductSaveError('');
    const token = localStorage.getItem('token');
    const url = editingProduct ? `/api/admin/products/${editingProduct.id}` : '/api/admin/products';
    const method = editingProduct ? 'PUT' : 'POST';

    try {
      const res = await authenticatedFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          name: productForm.name,
          description: productForm.description,
          price: Number(productForm.price),
          category_id: Number(productForm.category_id),
          stock_quantity: Number(productForm.stock_quantity),
          image_url: productForm.image_url,
          stock_reason: stockReason
        })
      });
      if (!res.ok) {
        const responseText = await res.text();
        let message = responseText;
        try {
          const errorData = JSON.parse(responseText);
          message = errorData.error || errorData.message || responseText;
        } catch {}
        setProductSaveError(message || 'Unable to save the product.');
        return;
      }
      setProductForm({ name: '', description: '', price: '', category_id: '1', stock_quantity: '', image_url: '' });
      setEditingProduct(null);
      setStockReason('');
      fetchProducts();
      setAdminForm(null);
    } catch (error) {
      console.error(error);
      setProductSaveError('Unable to connect to the server.');
    }
  };

  const handleImageUpload = async (file?: File) => {
    if (!file) return;
    setImageUploading(true);
    setImageUploadMessage('Uploading image…');
    setProductSaveError('');
    const formData = new FormData();
    formData.append('file', file);
    try {
      const response = await authenticatedFetch('/api/admin/products/images', {
        method: 'POST', headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }, body: formData
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Image upload failed.');
      setProductForm(current => ({ ...current, image_url: data.url }));
      setImageUploadMessage('Image uploaded and ready to save.');
    } catch (error) {
      setImageUploadMessage('');
      setProductSaveError(error instanceof Error ? error.message : 'Image upload failed.');
    } finally { setImageUploading(false); }
  };

  const handleDeleteProduct = async (id: number) => {
    setProductToDelete(null);
    const token = localStorage.getItem('token');
    try {
      const res = await authenticatedFetch(`/api/admin/products/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchProducts();
      } else {
        const errorData = await res.json().catch(() => ({}));
        notify(`Unable to delete product: ${errorData.error || errorData.message || 'System error'}`, 'error');
      }
    } catch (error) {
      console.error(error);
      notify('A connection error occurred while deleting the product.', 'error');
    }
  };

  const startEditProduct = (product: any) => {
    setProductSaveError('');
    setEditingProduct(product);
    setStockReason('');
    setProductForm({
      name: product.name,
      description: product.description || '',
      price: product.price.toString(),
      category_id: product.category?.id?.toString() || '1',
      stock_quantity: product.stock_quantity.toString(),
      image_url: product.image_url
    });
    setAdminForm('product');
    window.setTimeout(() => stockInputRef.current?.focus({ preventScroll: true }), 100);
  };

  const startNewProduct = () => {
    setProductSaveError('');
    setImageUploadMessage('');
    setEditingProduct(null);
    setStockReason('');
    setProductForm({ name: '', description: '', price: '', category_id: '1', stock_quantity: '', image_url: '' });
    setAdminForm('product');
  };

  const showLowStockAlert = () => {
    document.getElementById('low-stock-alert')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // Group revenue by Month/Year
  const revenueByMonth = orders.reduce((acc: any, order) => {
    if (order.status !== 'cancelled' && order.status !== 'pending') {
      const date = new Date(order.created_at);
      const monthYear = `${date.getMonth() + 1}/${date.getFullYear()}`;
      if (!acc[monthYear]) acc[monthYear] = 0;
      acc[monthYear] += Number(order.total_amount);
    }
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      {/* Admin Header */}
      <header className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/10 bg-white px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-black tracking-tight text-[#1A237E] sm:text-2xl">STILO <span className="text-primary">{user?.role === 'manager' ? 'MANAGEMENT' : 'ADMIN'}</span></h1>
        </div>
        <div className="flex items-center gap-3 sm:gap-6">
          <span className="max-w-[42vw] truncate text-sm font-bold sm:max-w-none">Welcome, {user?.full_name}</span>
          <button type="button" onClick={() => navigate('/shop')} className="inline-flex items-center gap-2 rounded-xl border border-primary/20 bg-white px-3 py-2 text-sm font-bold text-primary transition hover:bg-primary/5 sm:px-4">
            <ExternalLink className="h-4 w-4" /> <span className="hidden sm:inline">View storefront</span><span className="sm:hidden">Store</span>
          </button>
          <button onClick={handleLogout} className="flex items-center gap-2 text-sm font-bold text-red-600 hover:text-red-800 transition-colors">
            <LogOut className="w-4 h-4" /> Log Out
          </button>
        </div>
      </header>

      <div className="flex-grow flex min-w-0 flex-col lg:flex-row">
        {/* Admin Sidebar */}
        <aside aria-label="Admin sections" className="flex w-full shrink-0 flex-row gap-2 overflow-x-auto border-b border-outline-variant/10 bg-white p-3 lg:w-56 lg:flex-col lg:overflow-visible lg:border-b-0 lg:border-r lg:p-4 xl:w-64 xl:p-6">
          <button onClick={() => setActiveTab('dashboard')} className={`flex shrink-0 items-center gap-3 whitespace-nowrap rounded-2xl p-3 text-left font-bold transition-all lg:p-4 ${activeTab === 'dashboard' ? 'bg-primary text-on-primary shadow-lg shadow-primary/20' : 'text-on-surface-variant hover:bg-surface'}`}>
            <LayoutDashboard className="w-5 h-5" /> Dashboard
          </button>
          <button onClick={() => setActiveTab('orders')} className={`flex shrink-0 items-center gap-3 whitespace-nowrap rounded-2xl p-3 text-left font-bold transition-all lg:p-4 ${activeTab === 'orders' ? 'bg-primary text-on-primary shadow-lg shadow-primary/20' : 'text-on-surface-variant hover:bg-surface'}`}>
            <Package className="w-5 h-5" /> Orders
          </button>
          <button onClick={() => setActiveTab('products')} className={`flex shrink-0 items-center gap-3 whitespace-nowrap rounded-2xl p-3 text-left font-bold transition-all lg:p-4 ${activeTab === 'products' ? 'bg-primary text-on-primary shadow-lg shadow-primary/20' : 'text-on-surface-variant hover:bg-surface'}`}>
            <Box className="w-5 h-5" /> Inventory
          </button>
          {user?.role === 'admin' && <button onClick={() => { setActiveTab('reports'); fetchReport(); }} className={`flex shrink-0 items-center gap-3 whitespace-nowrap rounded-2xl p-3 text-left font-bold transition-all lg:p-4 ${activeTab === 'reports' ? 'bg-primary text-on-primary shadow-lg shadow-primary/20' : 'text-on-surface-variant hover:bg-surface'}`}>
            <BarChart3 className="w-5 h-5" /> Reports
          </button>}
          {user?.role === 'admin' && <button onClick={() => { setActiveTab('coupons'); fetchCoupons(); }} className={`flex shrink-0 items-center gap-3 whitespace-nowrap rounded-2xl p-3 text-left font-bold transition-all lg:p-4 ${activeTab === 'coupons' ? 'bg-primary text-on-primary shadow-lg shadow-primary/20' : 'text-on-surface-variant hover:bg-surface'}`}>
            <DollarSign className="w-5 h-5" /> Coupons
          </button>}
          {user?.role === 'admin' && <button onClick={() => { setActiveTab('promotions'); fetchPromotions(); }} className={`flex shrink-0 items-center gap-3 whitespace-nowrap rounded-2xl p-3 text-left font-bold transition-all lg:p-4 ${activeTab === 'promotions' ? 'bg-primary text-on-primary shadow-lg shadow-primary/20' : 'text-on-surface-variant hover:bg-surface'}`}>
            <Package className="w-5 h-5" /> Combos & Offers
          </button>}
          {user?.role === 'admin' && <button onClick={() => { setActiveTab('users'); fetchManagedUsers(); }} className={`flex shrink-0 items-center gap-3 whitespace-nowrap rounded-2xl p-3 text-left font-bold transition-all lg:p-4 ${activeTab === 'users' ? 'bg-primary text-on-primary shadow-lg shadow-primary/20' : 'text-on-surface-variant hover:bg-surface'}`}>
            <UserRound className="w-5 h-5" /> Users & roles
          </button>}
        </aside>

        {/* Admin Content */}
        <main className="mx-auto w-full min-w-0 max-w-7xl flex-grow p-4 sm:p-6 xl:p-8">
          {activeTab === 'users' && user?.role === 'admin' && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-3xl font-black text-[#1A237E]">Users &amp; roles</h2>
                  <p className="mt-1 text-on-surface-variant">Assign customer, sales manager, or administrator access.</p>
                </div>
                <p className="text-sm font-semibold text-on-surface-variant" aria-live="polite">
                  Showing {filteredManagedUsers.length} of {managedUsers.length} users
                </p>
              </div>

              <div className="flex flex-col gap-3 rounded-2xl border border-outline-variant/15 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
                <label className="relative min-w-0 flex-1">
                  <span className="sr-only">Search users by name or email</span>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant" />
                  <input
                    type="search"
                    value={roleSearch}
                    onChange={event => setRoleSearch(event.target.value)}
                    placeholder="Search by name or email"
                    className="w-full rounded-xl border border-outline-variant/20 bg-surface-container-low py-3 pl-10 pr-10 text-sm text-on-surface outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                  />
                  {roleSearch && <button type="button" onClick={() => setRoleSearch('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-on-surface-variant hover:bg-white hover:text-primary"><X className="h-4 w-4" /></button>}
                </label>
                <label className="flex items-center gap-2 text-sm font-semibold text-on-surface-variant sm:w-56">
                  <Filter className="h-4 w-4 shrink-0 text-primary" />
                  <span className="sr-only">Filter by role</span>
                  <select value={roleFilter} onChange={event => setRoleFilter(event.target.value)} className="w-full rounded-xl border border-outline-variant/20 bg-surface-container-low px-3 py-3 text-on-surface outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15">
                    <option value="all">All roles</option>
                    <option value="user">Customers</option>
                    <option value="manager">Sales managers</option>
                    <option value="admin">Administrators</option>
                  </select>
                </label>
                {activeRoleFilterCount > 0 && <button type="button" onClick={clearRoleFilters} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-outline-variant/20 px-4 py-3 text-sm font-bold text-on-surface-variant transition hover:border-primary/30 hover:bg-primary/5 hover:text-primary">
                  <X className="h-4 w-4" /> Clear filters <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">{activeRoleFilterCount}</span>
                </button>}
              </div>

              {roleMessage && <p role="status" className="rounded-xl bg-secondary/10 p-4 font-semibold text-secondary">{roleMessage}</p>}
              {roleError && <p role="alert" className="rounded-xl bg-red-50 p-4 font-semibold text-red-700">{roleError}</p>}

              <div className="overflow-hidden rounded-2xl border border-outline-variant/15 bg-white shadow-sm">
                <div className="hidden grid-cols-[minmax(0,1fr)_minmax(150px,220px)] gap-4 border-b border-outline-variant/15 bg-surface-container-low px-5 py-3 text-xs font-bold uppercase tracking-wide text-on-surface-variant sm:grid">
                  <span>Account</span><span>Role</span>
                </div>
                {filteredManagedUsers.map(item => <div key={item.id} role="group" tabIndex={0} aria-label={`View details for ${item.fullName || item.email}`} onClick={() => openAdminDetail('User account', { Name: item.fullName || 'Customer', Email: item.email, Role: item.role, 'Clerk user ID': item.clerkUserId || item.clerk_user_id, 'Account ID': item.id })} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openAdminDetail('User account', { Name: item.fullName || 'Customer', Email: item.email, Role: item.role, 'Clerk user ID': item.clerkUserId || item.clerk_user_id, 'Account ID': item.id }); } }} className="grid cursor-pointer grid-cols-1 items-center gap-3 border-b border-outline-variant/10 px-5 py-4 transition hover:bg-surface/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary last:border-0 sm:grid-cols-[minmax(0,1fr)_minmax(150px,220px)] sm:gap-4">
                  <div className="min-w-0"><p className="truncate font-bold text-on-surface">{item.fullName || 'Customer'}</p><p className="truncate text-sm text-on-surface-variant">{item.email}</p></div>
                  <select aria-label={`Role for ${item.email}`} value={item.role} disabled={roleSavingId === item.id} onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()} onChange={event => updateManagedUserRole(item.id, event.target.value)} className="w-full rounded-xl border border-outline-variant/20 bg-white px-3 py-2.5 text-sm font-semibold text-on-surface disabled:opacity-60"><option value="user">Customer</option><option value="manager">Sales manager</option><option value="admin">Administrator</option></select>
                </div>)}
                {filteredManagedUsers.length === 0 && <div className="px-6 py-12 text-center"><p className="font-bold text-on-surface">{managedUsers.length === 0 ? 'No linked user accounts found.' : 'No users match these filters.'}</p><p className="mt-1 text-sm text-on-surface-variant">{managedUsers.length > 0 && 'Try a different search or clear the filters.'}</p>{activeRoleFilterCount > 0 && <button type="button" onClick={clearRoleFilters} className="mt-4 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary">Clear filters</button>}</div>}
              </div>
            </section>
          )}          {activeTab === 'promotions' && <section className="space-y-6"><div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-3xl font-black text-[#1A237E]">Product combos & group offers</h2><p className="mt-1 text-on-surface-variant">Discounts are revalidated and counted when the order is placed.</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => { setPromotionMessage(''); setAdminForm('combo'); }} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-on-primary shadow-md shadow-primary/15 hover:bg-primary-dim"><Plus className="h-4 w-4" /> Create combo</button><button type="button" onClick={() => { setPromotionMessage(''); setAdminForm('category'); }} className="inline-flex items-center gap-2 rounded-xl border border-primary/20 bg-white px-4 py-3 text-sm font-bold text-primary hover:bg-primary/5"><Plus className="h-4 w-4" /> Create category offer</button></div></div>
            {promotionMessage && <p role="status" className="rounded-xl bg-secondary/10 p-4 font-semibold text-secondary">{promotionMessage}</p>}
            {adminForm === 'combo' && <div onClick={() => setAdminForm(null)} className="fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto bg-[#10143b]/45 p-4 pt-[6vh] backdrop-blur-sm sm:p-8"><form role="dialog" aria-modal="true" aria-labelledby="combo-form-title" onClick={event => event.stopPropagation()} onSubmit={event => createPromotion(event, 'combos')} className="grid w-full max-w-3xl gap-4 rounded-3xl bg-white p-6 shadow-2xl sm:grid-cols-2 md:p-8"><div className="flex items-start justify-between gap-4 sm:col-span-2"><div><p className="text-xs font-bold uppercase tracking-widest text-primary">New promotion</p><h3 id="combo-form-title" className="mt-1 text-2xl font-black text-[#1A237E]">Create a product combo</h3><p className="mt-1 text-sm font-normal normal-case tracking-normal text-on-surface-variant">Choose products and set discount rules.</p></div><button type="button" onClick={() => setAdminForm(null)} aria-label="Close combo form" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant hover:bg-surface"><X className="h-5 w-5" /></button></div>
                <label className="text-xs font-bold uppercase text-primary sm:col-span-2">Name<input required maxLength={120} value={comboForm.name} onChange={e => setComboForm({ ...comboForm, name: e.target.value })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case" /></label>
                <div className="text-xs font-bold uppercase text-primary sm:col-span-2"><label htmlFor="combo-product-search">Products (choose at least two)</label><div className="relative mt-2"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant" /><input id="combo-product-search" type="search" value={comboSearch} onChange={event => setComboSearch(event.target.value)} placeholder="Search products by name" className="w-full rounded-xl border border-outline-variant/15 bg-surface-container-low py-3 pl-10 pr-4 text-sm font-medium normal-case text-on-surface" /></div><div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-xl border border-outline-variant/15 bg-white p-2">{matchingComboProducts.map(product => <label key={product.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium normal-case text-on-surface hover:bg-surface"><input type="checkbox" checked={comboForm.productIds.includes(String(product.id))} onChange={event => setComboForm(current => ({ ...current, productIds: event.target.checked ? [...current.productIds, String(product.id)] : current.productIds.filter(id => id !== String(product.id)) }))} className="h-4 w-4 accent-primary" /><span className="min-w-0 flex-1 truncate">{product.name}</span><span className="shrink-0 text-xs text-on-surface-variant">${Number(product.price).toFixed(2)}</span></label>)}{matchingComboProducts.length === 0 && <p className="px-3 py-5 text-center text-sm font-normal normal-case text-on-surface-variant">No matching products.</p>}</div><p className="mt-2 font-normal normal-case text-on-surface-variant">{comboForm.productIds.length} selected · at least 2 required</p></div>
                <label className="text-xs font-bold uppercase text-primary">Discount type<select value={comboForm.discountType} onChange={e => setComboForm({ ...comboForm, discountType: e.target.value })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case"><option value="PERCENT">Percent</option><option value="FIXED">Fixed amount</option></select></label>
                <label className="text-xs font-bold uppercase text-primary">Discount value<input required type="number" min="0.01" step="0.01" max={comboForm.discountType === 'PERCENT' ? 100 : undefined} value={comboForm.discountValue} onChange={e => setComboForm({ ...comboForm, discountValue: e.target.value })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case" /></label>
                <label className="text-xs font-bold uppercase text-primary">Maximum uses<input type="number" min="1" value={comboForm.maxUses} onChange={e => setComboForm({ ...comboForm, maxUses: e.target.value })} placeholder="Unlimited" className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case" /></label>
                <label className="text-xs font-bold uppercase text-primary">Expires at (optional)<input type="datetime-local" value={comboForm.expiresAt} onChange={e => setComboForm({ ...comboForm, expiresAt: e.target.value })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case" /></label>
                <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" onClick={() => setAdminForm(null)} className="rounded-xl border border-outline-variant/20 px-5 py-3 font-bold text-on-surface-variant hover:bg-surface">Cancel</button><button className="rounded-xl bg-primary px-6 py-3 font-bold text-on-primary">Create combo</button></div>
              </form></div>}
            {adminForm === 'category' && <div onClick={() => setAdminForm(null)} className="fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto bg-[#10143b]/45 p-4 pt-[8vh] backdrop-blur-sm sm:p-8"><form role="dialog" aria-modal="true" aria-labelledby="category-offer-form-title" onClick={event => event.stopPropagation()} onSubmit={event => createPromotion(event, 'category')} className="grid w-full max-w-3xl gap-4 rounded-3xl bg-white p-6 shadow-2xl sm:grid-cols-2 md:p-8"><div className="flex items-start justify-between gap-4 sm:col-span-2"><div><p className="text-xs font-bold uppercase tracking-widest text-primary">New promotion</p><h3 id="category-offer-form-title" className="mt-1 text-2xl font-black text-[#1A237E]">Create a category offer</h3><p className="mt-1 text-sm font-normal normal-case tracking-normal text-on-surface-variant">Set a quantity threshold and discount for a category.</p></div><button type="button" onClick={() => setAdminForm(null)} aria-label="Close category offer form" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant hover:bg-surface"><X className="h-5 w-5" /></button></div>
                <label className="text-xs font-bold uppercase text-primary sm:col-span-2">Name<input required maxLength={120} value={groupForm.name} onChange={e => setGroupForm({ ...groupForm, name: e.target.value })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case" /></label>
                <label className="text-xs font-bold uppercase text-primary sm:col-span-2">Category<select required value={groupForm.categoryId} onChange={e => setGroupForm({ ...groupForm, categoryId: e.target.value })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case"><option value="">Choose a category</option>{promotionCategories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
                <label className="text-xs font-bold uppercase text-primary">Minimum quantity<input required type="number" min="2" value={groupForm.minimumQuantity} onChange={e => setGroupForm({ ...groupForm, minimumQuantity: e.target.value })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case" /></label>
                <label className="text-xs font-bold uppercase text-primary">Discount type<select value={groupForm.discountType} onChange={e => setGroupForm({ ...groupForm, discountType: e.target.value })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case"><option value="PERCENT">Percent</option><option value="FIXED">Fixed amount</option></select></label>
                <label className="text-xs font-bold uppercase text-primary">Discount value<input required type="number" min="0.01" step="0.01" max={groupForm.discountType === 'PERCENT' ? 100 : undefined} value={groupForm.discountValue} onChange={e => setGroupForm({ ...groupForm, discountValue: e.target.value })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case" /></label>
                <label className="text-xs font-bold uppercase text-primary">Maximum uses<input type="number" min="1" value={groupForm.maxUses} onChange={e => setGroupForm({ ...groupForm, maxUses: e.target.value })} placeholder="Unlimited" className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case" /></label>
                <label className="text-xs font-bold uppercase text-primary">Expires at (optional)<input type="datetime-local" value={groupForm.expiresAt} onChange={e => setGroupForm({ ...groupForm, expiresAt: e.target.value })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case" /></label>
                <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" onClick={() => setAdminForm(null)} className="rounded-xl border border-outline-variant/20 px-5 py-3 font-bold text-on-surface-variant hover:bg-surface">Cancel</button><button className="rounded-xl bg-primary px-6 py-3 font-bold text-on-primary">Create category offer</button></div>
              </form></div>}
            <div className="grid gap-6 xl:grid-cols-2"><div className="rounded-2xl bg-white p-6 shadow-sm"><h3 className="mb-4 text-xl font-bold text-primary">Combos</h3>{promotions.combos.map((combo: any) => <button type="button" key={combo.id} onClick={() => openAdminDetail('Combo details', { Name: combo.name, Products: combo.product_names.join(' + '), Discount: combo.discount_type === 'PERCENT' ? `${combo.discount_value}%` : `$${combo.discount_value}`, Uses: `${combo.used_count}${combo.max_uses ? ` / ${combo.max_uses}` : ' / unlimited'}`, 'Expires at': combo.expires_at ? new Date(combo.expires_at).toLocaleString('en-US') : 'No expiry' })} className="block w-full border-b py-3 text-left transition hover:bg-surface/60 last:border-0"><p className="font-bold">{combo.name} · {combo.discount_type === 'PERCENT' ? `${combo.discount_value}%` : `$${combo.discount_value}`}</p><p className="text-sm text-on-surface-variant">{combo.product_names.join(' + ')} · {combo.used_count}{combo.max_uses ? ` / ${combo.max_uses}` : ' uses'}{combo.expires_at ? ` · Expires ${new Date(combo.expires_at).toLocaleString('en-US')}` : ''}</p><span className="mt-1 inline-block text-xs font-bold text-primary">View details</span></button>)}{promotions.combos.length === 0 && <p className="text-sm text-on-surface-variant">No combos yet.</p>}</div>
              <div className="rounded-2xl bg-white p-6 shadow-sm"><h3 className="mb-4 text-xl font-bold text-primary">Category offers</h3>{promotions.category_promotions.map((offer: any) => <button type="button" key={offer.id} onClick={() => openAdminDetail('Category offer details', { Name: offer.name, Category: offer.category_name, 'Minimum quantity': offer.minimum_quantity, Discount: offer.discount_type === 'PERCENT' ? `${offer.discount_value}%` : `$${offer.discount_value}`, Uses: `${offer.used_count}${offer.max_uses ? ` / ${offer.max_uses}` : ' / unlimited'}`, 'Expires at': offer.expires_at ? new Date(offer.expires_at).toLocaleString('en-US') : 'No expiry' })} className="block w-full border-b py-3 text-left transition hover:bg-surface/60 last:border-0"><p className="font-bold">{offer.name} · {offer.discount_type === 'PERCENT' ? `${offer.discount_value}%` : `$${offer.discount_value}`}</p><p className="text-sm text-on-surface-variant">{offer.category_name} · Buy {offer.minimum_quantity}+ · {offer.used_count}{offer.max_uses ? ` / ${offer.max_uses}` : ' uses'}{offer.expires_at ? ` · Expires ${new Date(offer.expires_at).toLocaleString('en-US')}` : ''}</p><span className="mt-1 inline-block text-xs font-bold text-primary">View details</span></button>)}{promotions.category_promotions.length === 0 && <p className="text-sm text-on-surface-variant">No category offers yet.</p>}</div></div>
          </section>}
          {activeTab === 'coupons' && <section className="space-y-6"><div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-3xl font-black text-[#1A237E]">Coupons</h2><p className="mt-1 text-on-surface-variant">Create percentage or fixed discounts with minimum spend, expiry and usage limits.</p></div><button type="button" onClick={() => { setCouponMessage(''); setAdminForm('coupon'); }} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-bold text-on-primary shadow-md shadow-primary/15 hover:bg-primary-dim"><Plus className="h-4 w-4" /> Create coupon</button></div>
            {adminForm === 'coupon' && <div onClick={() => setAdminForm(null)} className="fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto bg-[#10143b]/45 p-4 pt-[8vh] backdrop-blur-sm sm:p-8"><form role="dialog" aria-modal="true" aria-labelledby="coupon-form-title" onClick={event => event.stopPropagation()} onSubmit={createCoupon} className="grid w-full max-w-3xl gap-5 rounded-3xl bg-white p-6 shadow-2xl md:grid-cols-2 md:p-8">
              <div className="flex items-start justify-between gap-4 md:col-span-2"><div><p className="text-xs font-bold uppercase tracking-widest text-primary">New coupon</p><h3 id="coupon-form-title" className="mt-1 text-2xl font-black text-[#1A237E]">Coupon details</h3><p className="mt-1 text-sm text-on-surface-variant">Set the discount, minimum order, usage limit and expiry.</p></div><button type="button" onClick={() => setAdminForm(null)} aria-label="Close coupon form" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant hover:bg-surface"><X className="h-5 w-5" /></button></div>
              <label className="text-xs font-bold uppercase text-primary">Code<input required maxLength={50} value={couponForm.code} onChange={e => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case" /></label>
              <label className="text-xs font-bold uppercase text-primary">Discount type<select value={couponForm.discountType} onChange={e => setCouponForm({ ...couponForm, discountType: e.target.value })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case"><option value="PERCENT">Percent</option><option value="FIXED">Fixed amount</option></select></label>
              <label className="text-xs font-bold uppercase text-primary">Discount value<input required type="number" min="0.01" step="0.01" max={couponForm.discountType === 'PERCENT' ? 100 : undefined} value={couponForm.discountValue} onChange={e => setCouponForm({ ...couponForm, discountValue: e.target.value })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case" /></label>
              <label className="text-xs font-bold uppercase text-primary">Minimum order<input required type="number" min="0" step="0.01" value={couponForm.minimumOrderAmount} onChange={e => setCouponForm({ ...couponForm, minimumOrderAmount: e.target.value })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case" /></label>
              <label className="text-xs font-bold uppercase text-primary">Maximum uses<input type="number" min="1" value={couponForm.maxUses} onChange={e => setCouponForm({ ...couponForm, maxUses: e.target.value })} placeholder="Unlimited" className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case" /></label>
              <label className="text-xs font-bold uppercase text-primary">Expires at<input type="datetime-local" value={couponForm.expiresAt} onChange={e => setCouponForm({ ...couponForm, expiresAt: e.target.value })} className="mt-2 w-full rounded-xl bg-surface-container-low px-4 py-3 text-sm normal-case" /></label>
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-outline-variant/10 pt-4 md:col-span-2"><button type="button" onClick={() => setAdminForm(null)} className="rounded-xl border border-outline-variant/20 px-5 py-3 font-bold text-on-surface-variant hover:bg-surface">Cancel</button><div className="flex items-center gap-4"><button className="rounded-xl bg-primary px-6 py-3 font-bold text-on-primary">Create coupon</button>{couponMessage && <p role="status" className="text-sm font-semibold text-secondary">{couponMessage}</p>}</div></div>
            </form></div>}
            <div className="overflow-x-auto rounded-2xl bg-white shadow-sm"><table className="w-full min-w-[720px] text-left text-sm"><thead><tr className="border-b text-xs uppercase text-on-surface-variant"><th className="p-4">Code</th><th className="p-4">Discount</th><th className="p-4">Minimum</th><th className="p-4">Uses</th><th className="p-4">Expires</th><th className="p-4">Status</th></tr></thead><tbody>{coupons.map(coupon => <tr key={coupon.id} tabIndex={0} onClick={() => openAdminDetail('Coupon details', { Code: coupon.code, Discount: coupon.discount_type === 'PERCENT' ? `${coupon.discount_value}%` : `$${coupon.discount_value}`, 'Minimum order': `$${coupon.minimum_order_amount}`, Uses: `${coupon.used_count}${coupon.max_uses ? ` / ${coupon.max_uses}` : ' / unlimited'}`, 'Expires at': coupon.expires_at ? new Date(coupon.expires_at).toLocaleString('en-US') : 'No expiry', Status: coupon.active ? 'Active' : 'Inactive' })} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openAdminDetail('Coupon details', { Code: coupon.code, Discount: coupon.discount_type === 'PERCENT' ? `${coupon.discount_value}%` : `$${coupon.discount_value}`, 'Minimum order': `$${coupon.minimum_order_amount}`, Uses: `${coupon.used_count}${coupon.max_uses ? ` / ${coupon.max_uses}` : ' / unlimited'}`, 'Expires at': coupon.expires_at ? new Date(coupon.expires_at).toLocaleString('en-US') : 'No expiry', Status: coupon.active ? 'Active' : 'Inactive' }); } }} className="cursor-pointer border-b transition hover:bg-surface/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary last:border-0"><td className="p-4 font-bold">{coupon.code}</td><td className="p-4">{coupon.discount_type === 'PERCENT' ? `${coupon.discount_value}%` : `$${coupon.discount_value}`}</td><td className="p-4">${coupon.minimum_order_amount}</td><td className="p-4">{coupon.used_count}{coupon.max_uses ? ` / ${coupon.max_uses}` : ' / ∞'}</td><td className="p-4">{coupon.expires_at ? new Date(coupon.expires_at).toLocaleDateString('en-US') : 'No expiry'}</td><td className="p-4">{coupon.active ? 'Active' : 'Inactive'}</td></tr>)}</tbody></table>{coupons.length === 0 && <p className="p-8 text-center text-on-surface-variant">No coupons created yet.</p>}</div>
          </section>}
          {activeTab === 'reports' && <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-3xl font-black text-[#1A237E]">Sales reports</h2><p className="mt-1 text-on-surface-variant">Revenue is based on recorded payments minus refunds.</p></div>
              <div className="flex flex-wrap items-end gap-3"><label className="text-xs font-bold text-primary">From<input type="date" value={reportFrom} onChange={e => setReportFrom(e.target.value)} className="mt-1 block rounded-xl border border-outline-variant/20 bg-white px-3 py-2 text-sm text-on-surface" /></label><label className="text-xs font-bold text-primary">To<input type="date" value={reportTo} onChange={e => setReportTo(e.target.value)} className="mt-1 block rounded-xl border border-outline-variant/20 bg-white px-3 py-2 text-sm text-on-surface" /></label><button onClick={fetchReport} className="rounded-xl bg-primary px-5 py-2.5 font-bold text-on-primary">Apply dates</button></div></div>
            {reportError && <p role="alert" className="rounded-xl bg-red-50 p-4 font-semibold text-red-700">{reportError}</p>}
            {reportData && <><div className="grid gap-4 sm:grid-cols-3"><article className="rounded-2xl bg-white p-6 shadow-sm"><p className="text-xs font-bold uppercase text-on-surface-variant">Revenue</p><p className="mt-2 text-3xl font-black text-[#1A237E]">${Number(reportData.revenue).toFixed(2)}</p></article><article className="rounded-2xl bg-white p-6 shadow-sm"><p className="text-xs font-bold uppercase text-on-surface-variant">Successful orders</p><p className="mt-2 text-3xl font-black text-[#1A237E]">{reportData.successful_orders}</p></article><article className="rounded-2xl bg-white p-6 shadow-sm"><p className="text-xs font-bold uppercase text-on-surface-variant">Average order value</p><p className="mt-2 text-3xl font-black text-[#1A237E]">${Number(reportData.average_order_value).toFixed(2)}</p></article></div>
              <div className="rounded-2xl bg-white p-6 shadow-sm"><div className="mb-5 flex flex-wrap items-end justify-between gap-2"><div><h3 className="text-xl font-bold text-[#1A237E]">Daily revenue</h3><p className="mt-1 text-sm text-on-surface-variant">Revenue by payment date · hover or focus a bar for the exact amount</p></div>{Object.keys(reportData.daily_revenue || {}).length > 0 && <p className="text-xs font-semibold text-on-surface-variant">Peak day: ${Math.max(...Object.values(reportData.daily_revenue as Record<string, number>).map(Number)).toFixed(2)}</p>}</div>
              {activeRevenueDate && activeRevenueValue !== null ? <div role="status" aria-live="polite" className="mb-4 grid grid-cols-2 gap-3 rounded-xl border border-primary/10 bg-primary/[0.035] p-4 sm:grid-cols-4">
                <div className="col-span-2 sm:col-span-1"><p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Selected day</p><p className="mt-1 text-sm font-bold text-[#1A237E]">{formatReportDate(activeRevenueDate)}</p></div>
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Revenue</p><p className="mt-1 text-lg font-black text-primary">${activeRevenueValue.toFixed(2)}</p></div>
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Successful orders</p><p className="mt-1 text-lg font-black text-[#1A237E]">{activeRevenueOrderCount} {activeRevenueOrderCount === 1 ? 'order' : 'orders'}</p></div>
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Share of period</p><p className="mt-1 text-lg font-black text-[#1A237E]">{Number(reportData.revenue) > 0 ? (activeRevenueValue / Number(reportData.revenue) * 100).toFixed(1) : '0.0'}%</p></div>
              </div> : <p className="mb-4 rounded-xl bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant">Hover over or focus a bar to see its daily breakdown.</p>}
              {Object.keys(reportData.daily_revenue || {}).length === 0 ? <p className="rounded-xl bg-surface-container-low px-4 py-8 text-center text-on-surface-variant">No successful sales in this date range.</p> : (() => { const entries = Object.entries(reportData.daily_revenue as Record<string, number>).slice(-30); const max = Math.max(...entries.map(([, value]) => Number(value)), 1); return <div className="overflow-x-auto rounded-xl border border-outline-variant/10 bg-surface-container-low/30 px-4 pt-4"><div role="group" aria-label="Daily revenue bar chart" className="flex h-64 min-w-max items-stretch gap-2 border-b border-outline-variant/20" style={{ backgroundImage: 'linear-gradient(to bottom, rgba(100, 116, 139, 0.12) 1px, transparent 1px)', backgroundSize: '100% 25%' }}>{entries.map(([date, value]) => <div key={date} tabIndex={0} title={`${formatReportDate(date)} · $${Number(value).toFixed(2)} · ${reportData.daily_paid_orders?.[date] || 0} successful orders`} onMouseEnter={() => setActiveRevenueDate(date)} onFocus={() => setActiveRevenueDate(date)} aria-label={`${formatReportDate(date)}: $${Number(value).toFixed(2)}, ${reportData.daily_paid_orders?.[date] || 0} successful orders`} className="group flex h-full w-12 shrink-0 flex-col items-center outline-none"><div className="flex w-full flex-1 items-end justify-center px-1"><div className="w-full rounded-t-md bg-primary/80 shadow-sm transition-colors group-hover:bg-primary group-focus:bg-primary" style={{ height: `${Math.max(4, Number(value) / max * 100)}%`, minHeight: 8 }} /></div><span className="mt-2 h-5 whitespace-nowrap text-[10px] font-medium text-on-surface-variant">{date.slice(5)}</span></div>)}</div><div className="flex justify-between py-2 text-[10px] text-on-surface-variant"><span>$0</span><span>${max.toFixed(2)} peak</span></div></div>; })()}</div>
              <div className="rounded-2xl bg-white p-6 shadow-sm"><h3 className="mb-4 text-xl font-bold text-[#1A237E]">Best-selling products</h3>{reportData.best_sellers.length === 0 ? <p className="text-on-surface-variant">No successful sales in this date range.</p> : <div className="space-y-4">{reportData.best_sellers.map((item: any) => { const max = Math.max(...reportData.best_sellers.map((v: any) => Number(v.units_sold))); return <button type="button" key={item.product_id} onClick={() => openAdminDetail('Best-selling product', { Product: item.product_name, 'Product ID': item.product_id, 'Units sold': item.units_sold, Sales: `$${Number(item.sales).toFixed(2)}` })} className="block w-full rounded-xl p-2 text-left transition hover:bg-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><div className="mb-1 flex justify-between gap-4 text-sm"><span className="font-semibold">{item.product_name}</span><span>{item.units_sold} units · ${Number(item.sales).toFixed(2)}</span></div><div className="h-2 overflow-hidden rounded-full bg-surface-container-low"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(4, Number(item.units_sold) / max * 100)}%` }} /></div><span className="mt-1 block text-xs font-bold text-primary">View details</span></button>})}</div>}</div></>}
          </section>}
          {activeTab === 'orders' && (
            <div className="bg-white rounded-3xl border border-outline-variant/10 shadow-lg shadow-primary/5 overflow-hidden">
              <div className="grid grid-cols-2 gap-3 border-b border-outline-variant/10 bg-surface-container-low/50 p-4 sm:grid-cols-3 sm:p-6 xl:grid-cols-6">
                {orderSummaryCards.map(({ label, count, status, icon: Icon }) => {
                  const selected = orderStatusFilter === status;
                  return <button key={status} type="button" onClick={() => setOrderStatusFilter(status)} aria-pressed={selected} aria-label={`${count} ${label.toLowerCase()}`} className={`min-w-0 rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary/30 sm:p-5 ${selected ? 'border-primary bg-primary text-on-primary shadow-md shadow-primary/15' : 'border-outline-variant/10 bg-white text-on-surface hover:border-primary/30'}`}>
                    <span className="flex items-center justify-between gap-2"><span className={`truncate text-[11px] font-bold uppercase tracking-wider ${selected ? 'text-on-primary/80' : 'text-on-surface-variant'}`}>{label}</span><Icon className={`h-4 w-4 shrink-0 ${selected ? 'text-on-primary' : 'text-primary'}`} /></span>
                    <span className="mt-3 block text-3xl font-black leading-none">{count}</span>
                    <span className={`mt-2 block text-xs ${selected ? 'text-on-primary/75' : 'text-on-surface-variant'}`}>{label === 'Total orders' ? 'In the system' : 'Orders'}</span>
                  </button>;
                })}
              </div>
              <div className="p-6 border-b border-outline-variant/10 flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-xl font-bold text-[#1A237E]">All Orders ({filteredAdminOrders.length}/{orders.length})</h2>
                <button onClick={() => setShowOrderFilters(value => !value)} className={`px-5 py-2.5 rounded-full border font-bold flex items-center gap-2 transition-all ${showOrderFilters || activeOrderFilterCount > 0 ? 'bg-primary text-on-primary border-primary' : 'bg-white text-on-surface border-outline-variant/20 hover:bg-surface'}`}>
                  <Filter className="w-4 h-4" /> Filter
                  {activeOrderFilterCount > 0 && <span className="w-5 h-5 rounded-full bg-white text-primary text-xs flex items-center justify-center">{activeOrderFilterCount}</span>}
                  <ChevronDown className={`w-4 h-4 transition-transform ${showOrderFilters ? 'rotate-180' : ''}`} />
                </button>
              </div>
              {showOrderFilters && (
                <div className="p-6 bg-surface-container-low border-b border-outline-variant/10 grid grid-cols-1 md:grid-cols-3 gap-5 items-end">
                  <label className="text-xs font-bold uppercase tracking-widest text-primary">Status
                    <select value={orderStatusFilter} onChange={event => setOrderStatusFilter(event.target.value)} className="block w-full mt-2 px-4 py-3 rounded-xl bg-white border border-outline-variant/10 text-on-surface normal-case tracking-normal font-medium">
                      <option value="all">All Statuses</option>
                      <option value="pending">Pending</option>
                      <option value="paid">Paid</option>
                      <option value="shipped">Shipped</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </label>
                  <label className="text-xs font-bold uppercase tracking-widest text-primary">Order Date
                    <select value={orderDateOrder} onChange={event => setOrderDateOrder(event.target.value as typeof orderDateOrder)} className="block w-full mt-2 px-4 py-3 rounded-xl bg-white border border-outline-variant/10 text-on-surface normal-case tracking-normal font-medium">
                      <option value="desc">Newest First</option>
                      <option value="asc">Oldest First</option>
                    </select>
                  </label>
                  <button onClick={clearOrderFilters} className="px-5 py-3 rounded-xl border border-outline-variant/20 bg-white font-bold hover:bg-surface transition-colors">Clear Filters</button>
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-surface-container-low text-on-surface-variant text-sm uppercase tracking-widest">
                    <tr>
                      <th className="p-6 font-bold">Order ID</th>
                      <th className="p-6 font-bold">Customer</th>
                      <th className="p-6 font-bold">Total</th>
                      <th className="p-6 font-bold">Order Date</th>
                      <th className="p-6 font-bold">Status</th>
                      <th className="p-6 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/10 text-sm">
                    {filteredAdminOrders.map(order => (
                      <tr
                        key={order.id}
                        onClick={() => openOrderDetail(order.id)}
                        onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openOrderDetail(order.id); } }}
                        tabIndex={0}
                        aria-label={`Open order ${order.id} details`}
                        className="hover:bg-surface/50 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <td className="p-6 font-bold text-[#1A237E]">#{order.id}</td>
                        <td className="p-6">
                          <p className="font-bold text-on-surface">{order.customer_name}</p>
                          <p className="text-xs text-on-surface-variant">{order.customer_email}</p>
                        </td>
                        <td className="p-6 font-bold text-primary">${Number(order.total_amount).toFixed(2)}</td>
                        <td className="p-6 text-on-surface-variant">{new Date(order.created_at).toLocaleDateString('en-US')}</td>
                        <td className="p-6">
                          <select
                            value={order.status}
                            disabled={['delivered', 'cancelled'].includes(order.status)}
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={e => e.stopPropagation()}
                            onChange={(e) => handleStatusChange(order.id, e.target.value)}
                            className="bg-surface-container-low border border-outline-variant/20 rounded-lg px-3 py-2 text-xs font-bold uppercase tracking-widest focus:ring-2 focus:ring-primary/20 disabled:opacity-60 disabled:cursor-not-allowed"
                            title={['delivered', 'cancelled'].includes(order.status) ? 'This order status is final and cannot be updated.' : 'Update order status'}
                          >
                            <option value="pending">Pending</option>
                            <option value="paid">Paid</option>
                            <option value="shipped">Shipped</option>
                            <option value="delivered">Delivered</option>
                            {['pending', 'paid', 'cancelled'].includes(order.status) && <option value="cancelled">Cancelled</option>}
                          </select>
                        </td>
                        <td className="p-6 text-right">
                          <button onClick={(e) => { e.stopPropagation(); openOrderDetail(order.id); }} className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary/20 text-primary font-bold hover:bg-primary hover:text-on-primary transition-all">
                            <Eye className="w-4 h-4" /> View
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredAdminOrders.length === 0 && (
                      <tr><td colSpan={6} className="p-12 text-center text-on-surface-variant font-medium">No orders match the selected filters.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'products' && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-outline-variant/10 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Products</p><Box className="h-5 w-5 text-primary" /></div><p className="mt-3 text-3xl font-black text-[#1A237E]">{products.length}</p><p className="mt-1 text-xs text-on-surface-variant">Items in your catalog</p></div>
                <div className="rounded-2xl border border-outline-variant/10 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Units in stock</p><Package className="h-5 w-5 text-secondary" /></div><p className="mt-3 text-3xl font-black text-[#1A237E]">{totalUnitsInStock}</p><p className="mt-1 text-xs text-on-surface-variant">Across all products</p></div>
                <button type="button" onClick={showLowStockAlert} aria-label={`View ${lowStockProducts.length} low-stock products`} className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-amber-500/40"><div className="flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-wider text-amber-900">Low stock</p><AlertTriangle className="h-5 w-5 text-amber-700" /></div><p className="mt-3 text-3xl font-black text-amber-950">{lowStockProducts.length}</p><p className="mt-1 text-xs text-amber-800">At or below 5 units · View items</p></button>
                <div className="rounded-2xl border border-red-100 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Out of stock</p><Box className="h-5 w-5 text-red-500" /></div><p className="mt-3 text-3xl font-black text-[#1A237E]">{outOfStockCount}</p><p className="mt-1 text-xs text-on-surface-variant">Products with zero units</p></div>
              </div>

              {lowStockProducts.length > 0 ? <section id="low-stock-alert" className="overflow-hidden rounded-2xl border border-amber-200 bg-amber-50 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-amber-200/80 px-5 py-4 sm:px-6">
                  <div className="flex gap-3"><div className="mt-0.5 rounded-xl bg-amber-100 p-2 text-amber-800"><AlertTriangle className="h-5 w-5" /></div><div><h2 className="font-bold text-amber-950">Low stock alert</h2><p className="mt-1 text-sm text-amber-800">{lowStockProducts.length} {lowStockProducts.length === 1 ? 'product needs' : 'products need'} a restock (5 units or fewer).</p></div></div>
                  <span className="rounded-full bg-amber-200/70 px-3 py-1 text-xs font-bold text-amber-950">RESTOCK SOON</span>
                </div>
                <div className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3 sm:p-5">{lowStockProducts.slice(0, 6).map(product => <button type="button" key={product.id} onClick={() => startEditProduct(product)} aria-label={`Update stock for ${product.name}`} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-amber-200/70 bg-white/80 px-4 py-3 text-left transition hover:border-amber-400 hover:bg-white hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40"><span className="truncate text-sm font-semibold text-on-surface" title={product.name}>{product.name}</span><span className="flex shrink-0 items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${Number(product.stock_quantity) === 0 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-900'}`}>{Number(product.stock_quantity) === 0 ? 'Out of stock' : `${product.stock_quantity} left`}</span><Edit2 className="h-4 w-4 text-amber-800" /></span></button>)}</div>
                {lowStockProducts.length > 6 && <p className="px-5 pb-4 text-xs font-medium text-amber-800">And {lowStockProducts.length - 6} more — search for them in the inventory list below.</p>}
              </section> : <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-emerald-900"><div className="rounded-xl bg-emerald-100 p-2"><Box className="h-5 w-5" /></div><div><p className="font-bold">Stock levels look good</p><p className="text-sm text-emerald-800">No products are at or below the 5-unit alert threshold.</p></div></div>}

              {inventoryError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800"><span>{inventoryError}</span><button onClick={fetchProducts} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 font-bold hover:bg-red-100"><RefreshCw className="h-4 w-4" />Retry</button></div>}
              {/* Product Form */}
              {adminForm === 'product' && <div onClick={() => setAdminForm(null)} className="fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto bg-[#10143b]/45 p-4 pt-[8vh] backdrop-blur-sm sm:p-8">
              <div ref={productFormRef} id="product-form" role="dialog" aria-modal="true" aria-labelledby="product-form-title" onClick={event => event.stopPropagation()} className="w-full max-w-4xl rounded-3xl border border-outline-variant/10 bg-white p-6 shadow-2xl md:p-8">
                <div className="mb-6 flex items-center justify-between gap-4">
                  <h2 className="text-xl font-bold text-[#1A237E] flex items-center gap-2">
                    {editingProduct ? <Edit2 className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                    <span id="product-form-title">{editingProduct ? 'Edit Product' : 'Add New Product'}</span>
                  </h2>
                  <button type="button" onClick={() => setAdminForm(null)} aria-label="Close product form" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant hover:bg-surface"><X className="h-5 w-5" /></button>
                </div>
                {productSaveError && <div className="mb-6 p-4 rounded-2xl bg-red-50 text-red-600 text-sm font-bold">{productSaveError}</div>}
                <form onSubmit={handleSaveProduct} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
                  <div className="space-y-2 lg:col-span-2">
                    <label className="text-xs font-bold uppercase tracking-widest text-primary">Product Name</label>
                    <input required value={productForm.name} onChange={e => setProductForm({ ...productForm, name: e.target.value })} type="text" className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/10" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-widest text-primary">Price ($)</label>
                    <input required value={productForm.price} onChange={e => setProductForm({ ...productForm, price: e.target.value })} type="number" step="0.01" className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/10" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-widest text-primary">Category</label>
                    <select value={productForm.category_id} onChange={e => setProductForm({ ...productForm, category_id: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/10">
                      <option value="1">Archival Paper</option>
                      <option value="2">Fine Writing</option>
                      <option value="3">Studio Tools</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-widest text-primary">Stock</label>
                    <input ref={stockInputRef} required min="0" disabled={Boolean(editingProduct?.variants?.length)} value={productForm.stock_quantity} onChange={e => setProductForm({ ...productForm, stock_quantity: e.target.value })} type="number" className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/10 disabled:opacity-60" />
                  </div>
                  <div className="space-y-2 md:col-span-2 lg:col-span-5">
                    <label className="text-xs font-bold uppercase tracking-widest text-primary">Product Details</label>
                    <textarea required rows={4} value={productForm.description} onChange={e => setProductForm({ ...productForm, description: e.target.value })} placeholder="Describe the product, materials, features, and recommended use..." className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/10 resize-y" />
                  </div>
                  {editingProduct && !editingProduct.variants?.length && Number(productForm.stock_quantity) !== Number(editingProduct.stock_quantity) && <label className="space-y-2 md:col-span-2 lg:col-span-5 text-xs font-bold uppercase tracking-widest text-primary">Reason for stock change<input required value={stockReason} onChange={event => setStockReason(event.target.value)} className="block w-full rounded-xl border border-outline-variant/10 bg-surface-container-low px-4 py-3 text-sm font-medium normal-case tracking-normal" /></label>}
                  <div className="space-y-2 lg:col-span-4">
                    <label className="text-xs font-bold uppercase tracking-widest text-primary">Product image</label>
                    <input value={productForm.image_url} onChange={e => setProductForm({ ...productForm, image_url: e.target.value })} type="url" placeholder="Paste an image URL or upload a JPEG/PNG" className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/10" />
                    <div className="flex flex-wrap items-center gap-3"><input type="file" accept="image/jpeg,image/png" disabled={imageUploading} onChange={event => { void handleImageUpload(event.target.files?.[0]); event.currentTarget.value = ''; }} className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-surface-container-low file:px-4 file:py-2 file:font-bold" />{imageUploadMessage && <span role="status" className="text-xs font-semibold text-secondary">{imageUploadMessage}</span>}</div>
                    {imageUploading && <div className="h-1.5 overflow-hidden rounded-full bg-surface-container-low"><div className="h-full w-2/3 animate-pulse rounded-full bg-primary" /> <span className="sr-only">Upload in progress</span></div>}
                    {productForm.image_url && <img src={productForm.image_url} alt="Product upload preview" className="mt-2 h-24 w-24 rounded-xl object-cover" />}
                  </div>
                  <div className="space-y-2 lg:col-span-1 flex items-end">
                    <button type="submit" disabled={imageUploading} className="w-full h-[50px] bg-primary text-on-primary rounded-xl font-bold hover:bg-primary-dim transition-all shadow-lg shadow-primary/20 disabled:opacity-50">
                      {editingProduct ? 'Save Changes' : 'Add Product'}
                    </button>
                  </div>
                </form>
                {editingProduct && <AdminProductVariants productId={editingProduct.id} productStock={Number(productForm.stock_quantity)} onSaved={async () => { const response = await authenticatedFetch(`/api/products/${editingProduct.id}`); if (response.ok) { const updated = await response.json(); setEditingProduct(updated); setProductForm(current => ({ ...current, stock_quantity: String(updated.stock_quantity) })); } await fetchProducts(); }} />}
                {editingProduct && <AdminInventoryLots productId={editingProduct.id} variants={editingProduct.variants || []} onSaved={async () => { const response = await authenticatedFetch(`/api/products/${editingProduct.id}`); if (response.ok) { const updated = await response.json(); setEditingProduct(updated); setProductForm(current => ({ ...current, stock_quantity: String(updated.stock_quantity) })); } await fetchProducts(); }} />}
              </div></div>}

              {/* Product Table */}
              <div className="relative bg-white rounded-3xl border border-outline-variant/10 shadow-lg shadow-primary/5">
                <div className="p-6 border-b border-outline-variant/10 flex flex-col xl:flex-row gap-4 xl:items-center xl:justify-between bg-gradient-to-r from-white to-surface/40">
                  <div><h2 className="text-xl font-bold text-[#1A237E]">Inventory</h2><p className="text-xs text-on-surface-variant mt-1">{filteredAdminProducts.length} matching products</p></div>
                  <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
                    <button type="button" onClick={startNewProduct} className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-on-primary shadow-md shadow-primary/15 transition hover:bg-primary-dim"><Plus className="h-4 w-4" /> Add product</button>
                    <div className="relative flex-1 xl:w-80"><Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" /><input value={inventorySearch} onChange={event => handleInventorySearch(event.target.value)} placeholder="Search by name or category..." className="w-full pl-11 pr-4 py-3 rounded-xl bg-white border border-outline-variant/15 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20" /></div>
                    <div className="relative">
                      <button type="button" onClick={() => setShowInventoryFilters(value => !value)} className={`min-w-32 px-4 py-3 rounded-xl border font-bold text-sm flex items-center justify-center gap-2 transition-all ${showInventoryFilters || activeInventoryFilterCount > 0 ? 'bg-primary text-on-primary border-primary shadow-lg shadow-primary/20' : 'bg-white text-on-surface border-outline-variant/15 hover:bg-surface shadow-sm'}`}><Filter className="w-4 h-4" /> Filter {activeInventoryFilterCount > 0 && <span className="w-5 h-5 rounded-full bg-white text-primary text-[10px] flex items-center justify-center">{activeInventoryFilterCount}</span>}<ChevronDown className={`w-4 h-4 transition-transform ${showInventoryFilters ? 'rotate-180' : ''}`} /></button>
                      {showInventoryFilters && <div className="absolute right-0 top-[calc(100%+0.6rem)] z-30 w-[min(22rem,calc(100vw-4rem))] p-5 bg-white rounded-2xl border border-outline-variant/15 shadow-2xl shadow-primary/15 space-y-5">
                        <div className="flex items-center justify-between"><p className="font-bold text-[#1A237E]">Inventory Filters</p><button type="button" onClick={() => setShowInventoryFilters(false)} className="p-1.5 rounded-lg hover:bg-surface"><X className="w-4 h-4" /></button></div>
                        <label className="block text-xs font-bold uppercase tracking-widest text-primary">Category<select value={inventoryCategory} onChange={event => { setInventoryCategory(event.target.value); setAdminPage(1); }} className="mt-2 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/10 text-sm normal-case tracking-normal text-on-surface font-medium"><option value="All">All Categories</option>{inventoryCategories.filter(category => category !== 'All').map(category => <option key={category} value={category}>{category}</option>)}</select></label>
                        <label className="block text-xs font-bold uppercase tracking-widest text-primary">Stock Status<select value={inventoryStock} onChange={event => { setInventoryStock(event.target.value as typeof inventoryStock); setAdminPage(1); }} className="mt-2 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/10 text-sm normal-case tracking-normal text-on-surface font-medium"><option value="all">All Statuses</option><option value="in_stock">In Stock (stock &gt; 0)</option><option value="out_of_stock">Out of Stock (stock = 0)</option></select></label>
                        <label className="block text-xs font-bold uppercase tracking-widest text-primary">Date Added<select value={inventoryDateOrder} onChange={event => { setInventoryDateOrder(event.target.value as typeof inventoryDateOrder); setAdminPage(1); }} className="mt-2 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/10 text-sm normal-case tracking-normal text-on-surface font-medium"><option value="desc">Newest First (DESC)</option><option value="asc">Oldest First (ASC)</option></select></label>
                        <button type="button" onClick={clearInventoryFilters} className="w-full py-2.5 rounded-xl text-sm font-bold text-primary border border-primary/20 hover:bg-primary/5">Clear Filters</button>
                      </div>}
                    </div>

                  </div>
                </div>
                <div className="overflow-x-auto rounded-b-3xl">
                  <table className="w-full min-w-[900px] text-left">
                    <thead className="bg-surface-container-low text-on-surface-variant text-sm uppercase tracking-widest">
                      <tr>
                        <th className="p-6 font-bold">Product</th>
                        <th className="p-6 font-bold">Category</th>
                        <th className="p-6 font-bold">Price</th>
                        <th className="p-6 font-bold">Stock</th>
                        <th className="p-6 font-bold">Date Added</th>
                        <th className="p-6 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/10 text-sm">
                      {paginatedAdminProducts.map(product => (
                        <tr key={product.id} tabIndex={0} onClick={() => startEditProduct(product)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); startEditProduct(product); } }} aria-label={`Open product details for ${product.name}`} className="cursor-pointer hover:bg-surface/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-colors">
                          <td className="p-6 flex items-center gap-4">
                            <img src={product.image_url} alt={product.name} className="w-10 h-10 rounded-lg object-cover" />
                            <span className="font-bold text-on-surface">{product.name}</span>
                          </td>
                          <td className="p-6 text-on-surface-variant">{product.category?.name}</td>
                          <td className="p-6 font-bold text-primary">${Number(product.price).toFixed(2)}</td>
                          <td className="p-6">
                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${product.stock_quantity > 10 ? 'bg-secondary/10 text-secondary' : product.stock_quantity > 0 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                              {product.stock_quantity}
                            </span>
                          </td>
                          <td className="p-6 text-on-surface-variant text-xs">{product.created_at ? new Date(product.created_at).toLocaleDateString('en-US') : '—'}</td>
                          <td className="p-6 text-right">
                            <button onClick={event => { event.stopPropagation(); startEditProduct(product); }} aria-label={`Edit ${product.name}`} className="p-2 text-on-surface-variant hover:text-primary transition-colors">
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button onClick={event => { event.stopPropagation(); setProductToDelete(product); }} disabled={Boolean(product.variants?.length)} title={product.variants?.length ? 'Products with colors cannot be deleted' : 'Delete product'} aria-label={`Delete ${product.name}`} className="p-2 text-on-surface-variant hover:text-red-500 transition-colors ml-2 disabled:cursor-not-allowed disabled:opacity-30">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {paginatedAdminProducts.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-6 py-16 text-center">
                            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-surface-container-low flex items-center justify-center">
                              <Box className="w-7 h-7 text-on-surface-variant" />
                            </div>
                            <p className="font-bold text-[#1A237E]">No matching products</p>
                            <p className="mt-1 text-sm text-on-surface-variant">Try changing the category, stock status, or search term.</p>
                            <button type="button" onClick={() => { clearInventoryFilters(); setInventorySearch(''); }} className="mt-5 px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-bold hover:bg-primary-dim transition-colors">
                              Clear Filter Conditions
                            </button>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Admin Pagination */}
                {totalAdminPages > 1 && (
                  <div className="p-6 border-t border-outline-variant/10 flex items-center justify-between bg-surface/30">
                    <span className="text-sm text-on-surface-variant font-medium">
                      Showing {(adminPage - 1) * ADMIN_ITEMS_PER_PAGE + 1}–{Math.min(adminPage * ADMIN_ITEMS_PER_PAGE, filteredAdminProducts.length)} of {filteredAdminProducts.length} products
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAdminPage(prev => Math.max(1, prev - 1))}
                        disabled={adminPage === 1}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${adminPage === 1 ? 'opacity-40 cursor-not-allowed bg-surface text-on-surface-variant' : 'bg-white border border-outline-variant/20 hover:bg-surface text-on-surface'}`}
                      >
                        ← Previous
                      </button>
                      {Array.from({ length: totalAdminPages }, (_, i) => i + 1).map(page => (
                        <button
                          key={page}
                          type="button"
                          onClick={() => setAdminPage(page)}
                          className={`w-8 h-8 rounded-xl text-xs font-bold transition-all ${adminPage === page ? 'bg-primary text-on-primary shadow-md shadow-primary/20' : 'bg-white border border-outline-variant/20 hover:bg-surface text-on-surface'}`}
                        >
                          {page}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setAdminPage(prev => Math.min(totalAdminPages, prev + 1))}
                        disabled={adminPage === totalAdminPages}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${adminPage === totalAdminPages ? 'opacity-40 cursor-not-allowed bg-surface text-on-surface-variant' : 'bg-white border border-outline-variant/20 hover:bg-surface text-on-surface'}`}
                      >
                        Next →
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <section className="overflow-hidden rounded-3xl border border-outline-variant/10 bg-white shadow-lg shadow-primary/5">
                <div className="flex flex-col gap-4 border-b border-outline-variant/10 p-5 sm:p-6 xl:flex-row xl:items-center xl:justify-between">
                  <div className="flex items-start gap-3"><div className="rounded-xl bg-primary/5 p-2.5 text-primary"><Activity className="h-5 w-5" /></div><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-bold text-[#1A237E]">Inventory activity</h2><span className="rounded-full bg-surface-container-low px-2.5 py-1 text-xs font-bold text-on-surface-variant">{filteredInventoryMovements.length}</span></div><p className="mt-1 text-xs text-on-surface-variant">Latest 200 stock changes from orders and admin updates.</p></div></div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative min-w-0 sm:w-64"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" /><input aria-label="Search inventory activity" value={movementSearch} onChange={event => setMovementSearch(event.target.value)} placeholder="Search product or order..." className="w-full rounded-xl border border-outline-variant/15 bg-white py-2.5 pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" /></div>
                    <select aria-label="Filter activity type" value={movementTypeFilter} onChange={event => setMovementTypeFilter(event.target.value)} className="rounded-xl border border-outline-variant/15 bg-white px-3 py-2.5 text-sm font-medium text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20"><option value="all">All activity</option><option value="INITIAL_STOCK">Initial stock</option><option value="ADMIN_ADJUSTMENT">Admin adjustment</option><option value="ORDER_PLACED">Order placed</option><option value="ORDER_CANCELLED">Order cancelled</option></select>
                    <button onClick={fetchProducts} disabled={inventoryLoading} aria-label="Refresh inventory" className="inline-flex items-center justify-center gap-2 rounded-xl border border-outline-variant/15 bg-white px-3 py-2.5 text-sm font-bold text-on-surface hover:bg-surface disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${inventoryLoading ? 'animate-spin' : ''}`} />Refresh</button>
                  </div>
                </div>
                <div className="max-h-[620px] overflow-auto">
                  <table className="w-full min-w-[820px] text-left text-sm"><thead className="sticky top-0 z-10 bg-surface-container-low text-xs uppercase tracking-wider text-on-surface-variant"><tr><th className="px-5 py-3.5">Product</th><th className="px-5 py-3.5">Activity</th><th className="px-5 py-3.5">Quantity</th><th className="px-5 py-3.5">Stock change</th><th className="px-5 py-3.5">Reference</th><th className="px-5 py-3.5">Date</th></tr></thead><tbody className="divide-y divide-outline-variant/10">
                    {filteredInventoryMovements.map(movement => {
                      const increase = Number(movement.stock_after) > Number(movement.stock_before);
                      const actionLabels: Record<string, string> = { INITIAL_STOCK: 'Initial stock', ADMIN_ADJUSTMENT: 'Admin adjustment', ORDER_PLACED: 'Order placed', ORDER_CANCELLED: 'Order cancelled' };
                      return <tr key={movement.id} tabIndex={0} onClick={() => openAdminDetail('Inventory activity', { Product: movement.product_name, Activity: actionLabels[movement.movement_type] || String(movement.movement_type).replaceAll('_', ' '), Quantity: movement.quantity, 'Stock before': movement.stock_before, 'Stock after': movement.stock_after, Reference: movement.reference_type ? `${movement.reference_type} #${movement.reference_id}` : '—', Date: movement.created_at ? new Date(movement.created_at).toLocaleString('en-US') : '—' })} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openAdminDetail('Inventory activity', { Product: movement.product_name, Activity: actionLabels[movement.movement_type] || String(movement.movement_type).replaceAll('_', ' '), Quantity: movement.quantity, 'Stock before': movement.stock_before, 'Stock after': movement.stock_after, Reference: movement.reference_type ? `${movement.reference_type} #${movement.reference_id}` : '—', Date: movement.created_at ? new Date(movement.created_at).toLocaleString('en-US') : '—' }); } }} aria-label={`View inventory activity for ${movement.product_name}`} className="cursor-pointer transition-colors hover:bg-surface/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><td className="max-w-[220px] truncate px-5 py-4 font-semibold text-on-surface" title={movement.product_name}>{movement.product_name}</td><td className="px-5 py-4"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${increase ? 'bg-emerald-50 text-emerald-800' : 'bg-blue-50 text-blue-800'}`}>{actionLabels[movement.movement_type] || String(movement.movement_type).replaceAll('_', ' ')}</span></td><td className="px-5 py-4 font-semibold">{movement.quantity}</td><td className="px-5 py-4"><span className="inline-flex items-center gap-1 font-semibold"><span className={increase ? 'text-emerald-700' : 'text-blue-700'}>{increase ? '+' : '−'}{movement.quantity}</span><span className="text-on-surface-variant">({movement.stock_before} → {movement.stock_after})</span></span></td><td className="px-5 py-4 text-on-surface-variant">{movement.reference_type ? `${movement.reference_type} #${movement.reference_id}` : '—'}</td><td className="whitespace-nowrap px-5 py-4 text-xs text-on-surface-variant">{movement.created_at ? new Date(movement.created_at).toLocaleString('en-US') : '—'}</td></tr>;
                    })}
                    {filteredInventoryMovements.length === 0 && <tr><td colSpan={6} className="px-5 py-14 text-center"><div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-container-low text-on-surface-variant"><Activity className="h-6 w-6" /></div><p className="font-bold text-[#1A237E]">{inventoryLoading ? 'Loading inventory activity…' : inventoryMovements.length === 0 ? 'No inventory activity yet' : 'No matching activity'}</p><p className="mt-1 text-sm text-on-surface-variant">{inventoryMovements.length > 0 ? 'Try another search term or activity type.' : 'Stock changes will appear here as orders are placed or inventory is updated.'}</p></td></tr>}
                  </tbody></table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/10 px-5 py-3 text-xs text-on-surface-variant"><span>Showing up to 200 most recent records</span>{(movementSearch || movementTypeFilter !== 'all') && <button onClick={() => { setMovementSearch(''); setMovementTypeFilter('all'); }} className="font-bold text-primary hover:underline">Clear activity filters</button>}</div>
              </section>

              {/* Custom Delete Confirmation Modal */}
              {productToDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4">
                  <div className="bg-white rounded-3xl max-w-md w-full p-6 md:p-8 border border-outline-variant/10 shadow-2xl shadow-primary/20 space-y-6">
                    <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
                      <Trash2 className="w-8 h-8" />
                    </div>
                    <div className="text-center space-y-2">
                      <h3 className="text-xl font-bold text-[#1A237E]">Confirm Product Deletion</h3>
                      <p className="text-sm text-on-surface-variant">
                        Are you sure you want to delete <span className="font-bold text-on-surface">"{productToDelete.name}"</span>? This action cannot be undone.
                      </p>
                    </div>
                    <div className="flex items-center gap-4 pt-2">
                      <button
                        type="button"
                        onClick={() => setProductToDelete(null)}
                        className="flex-1 py-3 rounded-xl border border-outline-variant/20 font-bold text-on-surface-variant hover:bg-surface transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(productToDelete.id)}
                        className="flex-1 py-3 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700 transition-colors shadow-lg shadow-red-600/20"
                      >
                        Delete Product
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'dashboard' && (() => {
            const filteredOrders = orders.filter(order => {
              if (order.status === 'cancelled' || order.status === 'pending') return false;
              const date = new Date(order.created_at);
              const matchYear = date.getFullYear().toString() === selectedYear;
              const matchMonth = selectedMonth === 'all' || (date.getMonth() + 1).toString() === selectedMonth;
              return matchYear && matchMonth;
            });

            const totalRevenue = filteredOrders.reduce((sum, order) => sum + Number(order.total_amount), 0);
            const avgOrderValue = filteredOrders.length > 0 ? totalRevenue / filteredOrders.length : 0;

            return (
              <div className="space-y-8">
                <div className="bg-white rounded-3xl border border-outline-variant/10 shadow-lg shadow-primary/5 p-6 md:p-8">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-outline-variant/10 pb-6 mb-6">
                    <div>
                      <h2 className="text-2xl font-black text-[#1A237E] flex items-center gap-2">
                        <DollarSign className="w-7 h-7 text-primary" /> Monthly and Annual Revenue
                      </h2>
                      <p className="text-sm text-on-surface-variant mt-1">
                        Includes Paid, Shipped, and Delivered orders only.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2 bg-surface-container-low px-4 py-2 rounded-2xl border border-outline-variant/20">
                        <span className="text-xs font-bold uppercase tracking-widest text-primary">Year:</span>
                        <select
                          value={selectedYear}
                          onChange={(e) => setSelectedYear(e.target.value)}
                          className="bg-transparent font-bold text-on-surface focus:outline-none cursor-pointer"
                        >
                          <option value="2026">2026</option>
                          <option value="2025">2025</option>
                          <option value="2024">2024</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-2 bg-surface-container-low px-4 py-2 rounded-2xl border border-outline-variant/20">
                        <span className="text-xs font-bold uppercase tracking-widest text-primary">Month:</span>
                        <select
                          value={selectedMonth}
                          onChange={(e) => setSelectedMonth(e.target.value)}
                          className="bg-transparent font-bold text-on-surface focus:outline-none cursor-pointer"
                        >
                          <option value="all">All Months (Full Year)</option>
                          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                            <option key={m} value={m.toString()}>Month {m}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="p-6 rounded-3xl bg-gradient-to-br from-[#1A237E] to-primary text-white shadow-xl flex flex-col justify-between">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-widest opacity-80 mb-1">
                          {selectedMonth === 'all' ? `Total Revenue for ${selectedYear}` : `Revenue for ${selectedMonth}/${selectedYear}`}
                        </p>
                        <h3 className="text-4xl font-black mt-2">${totalRevenue.toFixed(2)}</h3>
                        <p className="text-sm font-medium opacity-90 mt-1">
                          ≈ {(totalRevenue * 25000).toLocaleString('en-US')} VND
                        </p>
                      </div>
                      <div className="mt-6 pt-4 border-t border-white/20 flex justify-between items-center text-xs opacity-90 font-medium">
                        <span>Status: Completed</span>
                        <span className="bg-white/20 px-3 py-1 rounded-full font-bold">Actual</span>
                      </div>
                    </div>

                    <div className="p-6 rounded-3xl border border-outline-variant/20 bg-surface-container-low flex flex-col justify-center items-center text-center">
                      <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">Successful Orders</p>
                      <p className="text-4xl font-black text-[#1A237E]">{filteredOrders.length}</p>
                      <p className="text-xs text-on-surface-variant mt-2 font-medium">Paid or fulfilled orders</p>
                    </div>

                    <div className="p-6 rounded-3xl border border-outline-variant/20 bg-surface-container-low flex flex-col justify-center items-center text-center">
                      <p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant mb-2">Average Order Value</p>
                      <p className="text-4xl font-black text-primary">${avgOrderValue.toFixed(2)}</p>
                      <p className="text-xs text-on-surface-variant mt-2 font-medium">Per successful order</p>
                    </div>
                  </div>
                </div>

                {selectedMonth === 'all' ? (
                  <div className="bg-white rounded-3xl border border-outline-variant/10 shadow-lg shadow-primary/5 p-6 md:p-8">
                    <h3 className="text-xl font-bold text-[#1A237E] mb-6">Monthly Revenue Details for {selectedYear}</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                        const mOrders = orders.filter(o => {
                          if (o.status === 'cancelled' || o.status === 'pending') return false;
                          const d = new Date(o.created_at);
                          return d.getFullYear().toString() === selectedYear && (d.getMonth() + 1) === m;
                        });
                        const mRev = mOrders.reduce((sum, o) => sum + Number(o.total_amount), 0);
                        return (
                          <div
                            key={m}
                            onClick={() => setSelectedMonth(m.toString())}
                            className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col items-center text-center ${
                              mRev > 0
                                ? 'border-primary/40 bg-primary/5 hover:bg-primary/10 hover:scale-105 shadow-md'
                                : 'border-outline-variant/20 bg-surface-container-low opacity-60 hover:opacity-100'
                            }`}
                          >
                            <span className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">Month {m}</span>
                            <span className="text-xl font-black text-[#1A237E] mt-1">${mRev.toFixed(2)}</span>
                            <span className="text-[11px] text-primary font-bold mt-1">{mOrders.length} orders</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="bg-white rounded-3xl border border-outline-variant/10 shadow-lg shadow-primary/5 overflow-hidden">
                    <div className="p-6 border-b border-outline-variant/10 flex justify-between items-center">
                      <h3 className="text-xl font-bold text-[#1A237E]">
                        Revenue Orders for {selectedMonth}/{selectedYear} ({filteredOrders.length} orders)
                      </h3>
                      <button
                        onClick={() => setSelectedMonth('all')}
                        className="text-xs font-bold text-primary hover:underline"
                      >
                        ← View All Months
                      </button>
                    </div>
                    {filteredOrders.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left">
                          <thead className="bg-surface-container-low text-on-surface-variant text-sm uppercase tracking-widest">
                            <tr>
                              <th className="p-6 font-bold">Order ID</th>
                              <th className="p-6 font-bold">Customer</th>
                              <th className="p-6 font-bold">Order Date</th>
                              <th className="p-6 font-bold">Total</th>
                              <th className="p-6 font-bold">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-outline-variant/10 text-sm">
                            {filteredOrders.map(order => (
                              <tr key={order.id} tabIndex={0} onClick={() => openOrderDetail(order.id)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openOrderDetail(order.id); } }} aria-label={`Open order ${order.id} details`} className="cursor-pointer hover:bg-surface/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-colors">
                                <td className="p-6"><button onClick={event => { event.stopPropagation(); openOrderDetail(order.id); }} className="font-bold text-[#1A237E] hover:text-primary hover:underline">#{order.id}</button></td>
                                <td className="p-6">
                                  <p className="font-bold text-on-surface">{order.customer_name}</p>
                                  <p className="text-xs text-on-surface-variant">{order.customer_email}</p>
                                </td>
                                <td className="p-6 text-on-surface-variant">{new Date(order.created_at).toLocaleDateString('en-US')}</td>
                                <td className="p-6 font-bold text-primary">${Number(order.total_amount).toFixed(2)}</td>
                                <td className="p-6">
                                  <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest bg-secondary/10 text-secondary">
                                    {order.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="p-12 text-center text-on-surface-variant">
                        <p className="text-lg font-bold">No completed orders for {selectedMonth}/{selectedYear}.</p>
                        <p className="text-sm mt-1">Try selecting a different month or year.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </main>
      </div>

      {adminDetail && <div onClick={() => setAdminDetail(null)} className="fixed inset-0 z-[110] flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm" role="presentation">
        <section role="dialog" aria-modal="true" aria-labelledby="admin-detail-title" onClick={event => event.stopPropagation()} className="w-full max-w-xl overflow-hidden rounded-3xl bg-white shadow-2xl">
          <div className="flex items-center justify-between gap-4 border-b border-outline-variant/10 px-6 py-5">
            <div><p className="text-xs font-bold uppercase tracking-widest text-primary">Record details</p><h2 id="admin-detail-title" className="mt-1 text-2xl font-black text-[#1A237E]">{adminDetail.title}</h2></div>
            <button type="button" onClick={() => setAdminDetail(null)} aria-label="Close record details" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant hover:bg-surface"><X className="h-5 w-5" /></button>
          </div>
          <dl className="grid gap-3 p-6 sm:grid-cols-2">{adminDetail.fields.map(field => <div key={field.label} className="min-w-0 rounded-2xl bg-surface-container-low px-4 py-3"><dt className="text-xs font-bold uppercase tracking-wide text-on-surface-variant">{field.label}</dt><dd className="mt-1 break-words text-sm font-semibold text-on-surface">{field.value}</dd></div>)}</dl>
          <div className="flex justify-end border-t border-outline-variant/10 px-6 py-4"><button type="button" onClick={() => setAdminDetail(null)} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary hover:bg-primary-dim">Close</button></div>
        </section>
      </div>}

      {(selectedOrder || orderDetailLoading || orderDetailError) && (
        <div onClick={closeOrderDetail} className="fixed inset-0 z-[100] bg-black/45 backdrop-blur-sm p-4 md:p-8 flex items-center justify-center">
          <div onClick={event => event.stopPropagation()} className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-6 md:px-8 py-5 border-b border-outline-variant/10 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-primary">Order Details</p>
                <h2 className="text-2xl font-black text-[#1A237E]">{selectedOrder ? `Order #${selectedOrder.id}` : 'Loading order'}</h2>
              </div>
              <button onClick={closeOrderDetail} className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center hover:bg-surface transition-colors" aria-label="Close order details">
                <X className="w-5 h-5" />
              </button>
            </div>

            {orderDetailLoading && <div className="p-16 text-center font-bold text-on-surface-variant">Loading order details...</div>}
            {orderDetailError && <div className="p-16 text-center font-bold text-red-600">{orderDetailError}</div>}

            {selectedOrder && (
              <div className="p-6 md:p-8 space-y-8">
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-4 rounded-2xl bg-surface-container-low"><p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">Status</p><p className="mt-2 font-bold text-primary capitalize">{selectedOrder.status}</p></div>
                  <div className="p-4 rounded-2xl bg-surface-container-low"><p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">Order Date</p><p className="mt-2 font-bold">{new Date(selectedOrder.created_at).toLocaleString('en-US')}</p></div>
                  <div className="p-4 rounded-2xl bg-surface-container-low"><p className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">Items</p><p className="mt-2 font-bold">{selectedOrder.items.reduce((sum: number, item: any) => sum + Number(item.quantity), 0)}</p></div>
                  <div className="p-4 rounded-2xl bg-primary/10"><p className="text-xs font-bold uppercase tracking-widest text-primary">Total</p><p className="mt-2 text-xl font-black text-primary">${Number(selectedOrder.total_amount).toFixed(2)}</p></div>
                </div>

                <div className="grid md:grid-cols-3 gap-5">
                  <div className="flex gap-3 p-4 rounded-2xl border border-outline-variant/10"><UserRound className="w-5 h-5 text-primary shrink-0" /><div><p className="font-bold">Customer</p><p className="text-sm text-on-surface-variant mt-1">{selectedOrder.customer_name}</p><p className="text-sm text-on-surface-variant">{selectedOrder.customer_email}</p></div></div>
                  <div className="flex gap-3 p-4 rounded-2xl border border-outline-variant/10"><MapPin className="w-5 h-5 text-primary shrink-0" /><div><p className="font-bold">Shipping Address</p><p className="text-sm text-on-surface-variant mt-1">{selectedOrder.shipping_address}</p></div></div>
                  <div className="flex gap-3 p-4 rounded-2xl border border-outline-variant/10"><CreditCard className="w-5 h-5 text-primary shrink-0" /><div><p className="font-bold">Payment Method</p><p className="text-sm text-on-surface-variant mt-1">{selectedOrder.payment_method || 'Not provided'}</p></div></div>
                </div>

                <section className="rounded-2xl border border-outline-variant/10 bg-surface-container-low p-5">
                  <div className="flex items-center gap-3"><Truck className="h-5 w-5 text-primary" /><div><h3 className="font-bold text-[#1A237E]">Shipment tracking</h3><p className="text-sm text-on-surface-variant">Add the carrier and tracking number for the customer.</p></div></div>
                  {['pending', 'paid', 'shipped'].includes(String(selectedOrder.status).toLowerCase()) ? <div className="mt-4 grid gap-3 md:grid-cols-3">
                    <label className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Carrier<input value={selectedOrder.tracking_carrier || ''} onChange={event => setSelectedOrder((current: any) => ({ ...current, tracking_carrier: event.target.value }))} maxLength={100} placeholder="e.g. USPS" className="mt-2 w-full rounded-xl border border-outline-variant/20 bg-white px-3 py-2.5 text-sm font-medium normal-case tracking-normal text-on-surface" /></label>
                    <label className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Tracking number<input value={selectedOrder.tracking_number || ''} onChange={event => setSelectedOrder((current: any) => ({ ...current, tracking_number: event.target.value }))} maxLength={100} placeholder="Enter tracking number" className="mt-2 w-full rounded-xl border border-outline-variant/20 bg-white px-3 py-2.5 text-sm font-medium normal-case tracking-normal text-on-surface" /></label>
                    <label className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">Tracking URL (optional)<input value={selectedOrder.tracking_url || ''} onChange={event => setSelectedOrder((current: any) => ({ ...current, tracking_url: event.target.value }))} maxLength={500} type="url" placeholder="https://carrier.example/track" className="mt-2 w-full rounded-xl border border-outline-variant/20 bg-white px-3 py-2.5 text-sm font-medium normal-case tracking-normal text-on-surface" /></label>
                    <div className="flex flex-wrap items-center justify-end gap-3 md:col-span-3">{trackingSaveMessage && <p role="status" className={`mr-auto text-sm font-semibold ${trackingSaveMessage.includes('saved') ? 'text-emerald-700' : 'text-red-700'}`}>{trackingSaveMessage}</p>}<button type="button" onClick={handleSaveTracking} disabled={trackingSaving} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:bg-primary-dim disabled:opacity-60">{trackingSaving ? 'Saving…' : 'Save tracking details'}</button></div>
                  </div> : <p className="mt-4 rounded-xl bg-white px-4 py-3 text-sm text-on-surface-variant">{String(selectedOrder.status).toLowerCase() === 'delivered' ? 'This order has been delivered. Tracking details are locked.' : 'This order has been cancelled. Tracking details are locked.'}</p>}
                  {selectedOrder.tracking_number && <div className="mt-4 flex flex-wrap items-center gap-2 text-sm"><span className="font-semibold">Current tracking:</span><span>{selectedOrder.tracking_carrier} · {selectedOrder.tracking_number}</span>{isUsableTrackingUrl(selectedOrder.tracking_url) ? <a href={selectedOrder.tracking_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-primary hover:underline">Open carrier page <ExternalLink className="h-3.5 w-3.5" /></a> : selectedOrder.tracking_url && <span className="text-on-surface-variant">Tracking link unavailable</span>}</div>}
                </section>

                <div>
                  <h3 className="text-lg font-bold text-[#1A237E] mb-4">Ordered Products</h3>
                  <div className="space-y-3">
                    {selectedOrder.items.map((item: any) => (
                      <div key={item.id} className="flex items-center gap-4 p-4 rounded-2xl bg-surface-container-low">
                        {item.image_url ? <img src={item.image_url} alt={item.product_name} className="w-16 h-16 rounded-xl object-cover bg-white" /> : <div className="w-16 h-16 rounded-xl bg-white flex items-center justify-center"><Package className="w-6 h-6 text-on-surface-variant" /></div>}
                        <div className="flex-1 min-w-0"><p className="font-bold truncate">{item.product_name}</p><p className="text-sm text-on-surface-variant">{item.category_name}{item.color_name ? ` · ${item.color_name}` : ''} · Quantity: {item.quantity}</p><p className="text-xs text-on-surface-variant mt-1">${Number(item.unit_price).toFixed(2)} each</p></div>
                        <p className="font-bold text-primary shrink-0">${(Number(item.unit_price) * Number(item.quantity)).toFixed(2)}</p>
                      </div>
                    ))}
                    {selectedOrder.items.length === 0 && <p className="py-8 text-center text-on-surface-variant">No products found in this order.</p>}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
