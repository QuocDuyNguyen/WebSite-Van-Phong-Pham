import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Package, LogOut, DollarSign, Plus, Edit2, Trash2, Box, Search, Filter, ChevronDown, X, LayoutDashboard, Eye, MapPin, CreditCard, UserRound } from 'lucide-react';

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'orders' | 'products'>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState<string>('5');
  const [selectedYear, setSelectedYear] = useState<string>('2026');

  const [orders, setOrders] = useState<any[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [orderDetailLoading, setOrderDetailLoading] = useState(false);
  const [orderDetailError, setOrderDetailError] = useState('');
  const [showOrderFilters, setShowOrderFilters] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderDateOrder, setOrderDateOrder] = useState<'desc' | 'asc'>('desc');
  const [products, setProducts] = useState<any[]>([]);
  const [adminPage, setAdminPage] = useState(1);
  const [inventorySearch, setInventorySearch] = useState('');
  const [showInventoryFilters, setShowInventoryFilters] = useState(false);
  const [inventoryCategory, setInventoryCategory] = useState('All');
  const [inventoryStock, setInventoryStock] = useState<'all' | 'in_stock' | 'out_of_stock'>('all');
  const [inventoryDateOrder, setInventoryDateOrder] = useState<'desc' | 'asc'>('desc');
  const ADMIN_ITEMS_PER_PAGE = 12;

  const filteredAdminOrders = orders
    .filter(order => orderStatusFilter === 'all' || order.status === orderStatusFilter)
    .sort((first, second) => {
      const firstDate = new Date(first.created_at || 0).getTime();
      const secondDate = new Date(second.created_at || 0).getTime();
      return orderDateOrder === 'asc' ? firstDate - secondDate : secondDate - firstDate;
    });

  const activeOrderFilterCount = Number(orderStatusFilter !== 'all') + Number(orderDateOrder !== 'desc');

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

  const totalAdminPages = Math.max(1, Math.ceil(filteredAdminProducts.length / ADMIN_ITEMS_PER_PAGE));
  const paginatedAdminProducts = filteredAdminProducts.slice(
    (adminPage - 1) * ADMIN_ITEMS_PER_PAGE,
    adminPage * ADMIN_ITEMS_PER_PAGE
  );

  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [productToDelete, setProductToDelete] = useState<any>(null);
  const [productSaveError, setProductSaveError] = useState('');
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
      const res = await fetch('/api/admin/orders', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) setOrders(await res.json());
    } catch (error) { console.error(error); }
  };

  const fetchProducts = async () => {
    try {
      const res = await fetch('/api/products');
      if (res.ok) setProducts(await res.json());
    } catch (error) { console.error(error); }
  };

  const handleInventorySearch = (value: string) => {
    setInventorySearch(value);
    setAdminPage(1);
  };

  const inventoryCategories = ['All', ...Array.from(new Set(products.map(product => product.category_name || product.category?.name).filter(Boolean)))];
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
      const res = await fetch(`/api/admin/orders/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        fetchOrders();
      } else {
        const message = await res.text();
        alert(message || 'Unable to update the order status.');
        fetchOrders();
      }
    } catch (error) {
      console.error(error);
      alert('Unable to connect to the server.');
      fetchOrders();
    }
  };

  const openOrderDetail = async (id: number) => {
    setSelectedOrder(null);
    setOrderDetailError('');
    setOrderDetailLoading(true);
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`/api/admin/orders/${id}`, {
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
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setProductSaveError('');
    const token = localStorage.getItem('token');
    const url = editingProduct ? `/api/admin/products/${editingProduct.id}` : '/api/admin/products';
    const method = editingProduct ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          name: productForm.name,
          description: productForm.description,
          price: Number(productForm.price),
          category_id: Number(productForm.category_id),
          stock_quantity: Number(productForm.stock_quantity),
          image_url: productForm.image_url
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
      fetchProducts();
    } catch (error) {
      console.error(error);
      setProductSaveError('Unable to connect to the server.');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    setProductToDelete(null);
    const token = localStorage.getItem('token');
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchProducts();
      } else {
        const errorData = await res.json().catch(() => ({}));
        alert(`Unable to delete product: ${errorData.error || errorData.message || 'System error'}`);
      }
    } catch (error) {
      console.error(error);
      alert('A connection error occurred while deleting the product');
    }
  };

  const startEditProduct = (product: any) => {
    setProductSaveError('');
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      description: product.description || '',
      price: product.price.toString(),
      category_id: product.category?.id?.toString() || '1',
      stock_quantity: product.stock_quantity.toString(),
      image_url: product.image_url
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
      <header className="bg-white border-b border-outline-variant/10 px-8 py-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-black text-[#1A237E] tracking-tighter">THE ATELIER <span className="text-primary">ADMIN</span></h1>
        </div>
        <div className="flex items-center gap-6">
          <span className="font-bold text-sm">Welcome, {user?.full_name}</span>
          <button onClick={handleLogout} className="flex items-center gap-2 text-sm font-bold text-red-600 hover:text-red-800 transition-colors">
            <LogOut className="w-4 h-4" /> Log Out
          </button>
        </div>
      </header>

      <div className="flex-grow flex">
        {/* Admin Sidebar */}
        <aside className="w-64 bg-white border-r border-outline-variant/10 flex flex-col p-6 gap-2">
          <button onClick={() => setActiveTab('dashboard')} className={`flex items-center gap-3 p-4 rounded-2xl font-bold transition-all text-left ${activeTab === 'dashboard' ? 'bg-primary text-on-primary shadow-lg shadow-primary/20' : 'text-on-surface-variant hover:bg-surface'}`}>
            <LayoutDashboard className="w-5 h-5" /> Dashboard
          </button>
          <button onClick={() => setActiveTab('orders')} className={`flex items-center gap-3 p-4 rounded-2xl font-bold transition-all text-left ${activeTab === 'orders' ? 'bg-primary text-on-primary shadow-lg shadow-primary/20' : 'text-on-surface-variant hover:bg-surface'}`}>
            <Package className="w-5 h-5" /> Orders
          </button>
          <button onClick={() => setActiveTab('products')} className={`flex items-center gap-3 p-4 rounded-2xl font-bold transition-all text-left ${activeTab === 'products' ? 'bg-primary text-on-primary shadow-lg shadow-primary/20' : 'text-on-surface-variant hover:bg-surface'}`}>
            <Box className="w-5 h-5" /> Inventory
          </button>
        </aside>

        {/* Admin Content */}
        <main className="flex-grow p-8 max-w-7xl mx-auto w-full">
          {activeTab === 'orders' && (
            <div className="bg-white rounded-3xl border border-outline-variant/10 shadow-lg shadow-primary/5 overflow-hidden">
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
                        className="hover:bg-surface/50 transition-colors cursor-pointer"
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
              {/* Product Form */}
              <div className="bg-white rounded-3xl border border-outline-variant/10 shadow-lg shadow-primary/5 p-6 md:p-8">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-bold text-[#1A237E] flex items-center gap-2">
                    {editingProduct ? <Edit2 className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                    {editingProduct ? 'Edit Product' : 'Add New Product'}
                  </h2>
                  {editingProduct && (
                    <button onClick={() => { setEditingProduct(null); setProductForm({ name: '', description: '', price: '', category_id: '1', stock_quantity: '', image_url: '' }); }} className="text-sm font-bold text-on-surface-variant hover:text-primary">
                      Cancel Editing
                    </button>
                  )}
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
                    <input required value={productForm.stock_quantity} onChange={e => setProductForm({ ...productForm, stock_quantity: e.target.value })} type="number" className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/10" />
                  </div>
                  <div className="space-y-2 md:col-span-2 lg:col-span-5">
                    <label className="text-xs font-bold uppercase tracking-widest text-primary">Product Details</label>
                    <textarea required rows={4} value={productForm.description} onChange={e => setProductForm({ ...productForm, description: e.target.value })} placeholder="Describe the product, materials, features, and recommended use..." className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/10 resize-y" />
                  </div>
                  <div className="space-y-2 lg:col-span-4">
                    <label className="text-xs font-bold uppercase tracking-widest text-primary">Image URL</label>
                    <input required value={productForm.image_url} onChange={e => setProductForm({ ...productForm, image_url: e.target.value })} type="url" placeholder="https://..." className="w-full px-4 py-3 rounded-xl bg-surface-container-low border border-outline-variant/10" />
                  </div>
                  <div className="space-y-2 lg:col-span-1 flex items-end">
                    <button type="submit" className="w-full h-[50px] bg-primary text-on-primary rounded-xl font-bold hover:bg-primary-dim transition-all shadow-lg shadow-primary/20">
                      {editingProduct ? 'Save Changes' : 'Add Product'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Product Table */}
              <div className="relative bg-white rounded-3xl border border-outline-variant/10 shadow-lg shadow-primary/5">
                <div className="p-6 border-b border-outline-variant/10 flex flex-col xl:flex-row gap-4 xl:items-center xl:justify-between bg-gradient-to-r from-white to-surface/40">
                  <div><h2 className="text-xl font-bold text-[#1A237E]">Inventory</h2><p className="text-xs text-on-surface-variant mt-1">{filteredAdminProducts.length} matching products</p></div>
                  <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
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
                        <tr key={product.id} className="hover:bg-surface/50 transition-colors">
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
                            <button onClick={() => startEditProduct(product)} className="p-2 text-on-surface-variant hover:text-primary transition-colors">
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button onClick={() => setProductToDelete(product)} className="p-2 text-on-surface-variant hover:text-red-500 transition-colors ml-2">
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
                              <tr key={order.id} className="hover:bg-surface/50 transition-colors">
                                <td className="p-6"><button onClick={() => openOrderDetail(order.id)} className="font-bold text-[#1A237E] hover:text-primary hover:underline">#{order.id}</button></td>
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

                <div>
                  <h3 className="text-lg font-bold text-[#1A237E] mb-4">Ordered Products</h3>
                  <div className="space-y-3">
                    {selectedOrder.items.map((item: any) => (
                      <div key={item.id} className="flex items-center gap-4 p-4 rounded-2xl bg-surface-container-low">
                        {item.image_url ? <img src={item.image_url} alt={item.product_name} className="w-16 h-16 rounded-xl object-cover bg-white" /> : <div className="w-16 h-16 rounded-xl bg-white flex items-center justify-center"><Package className="w-6 h-6 text-on-surface-variant" /></div>}
                        <div className="flex-1 min-w-0"><p className="font-bold truncate">{item.product_name}</p><p className="text-sm text-on-surface-variant">{item.category_name} · Quantity: {item.quantity}</p><p className="text-xs text-on-surface-variant mt-1">${Number(item.unit_price).toFixed(2)} each</p></div>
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
