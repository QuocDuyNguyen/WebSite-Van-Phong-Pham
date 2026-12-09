import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Search, Filter, Star, ArrowRight, Heart } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';

export default function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryParam = searchParams.get('category') || 'All';
  const searchParam = searchParams.get('search') || '';

  const [products, setProducts] = useState<any[]>([]);
  const [dbCategories, setDbCategories] = useState<any[]>([]);
  const [activeCategory, setActiveCategory] = useState(categoryParam);
  const [searchQuery, setSearchQuery] = useState(searchParam);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(searchParams.get('inStock') === 'true');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [minRating, setMinRating] = useState(searchParams.get('minRating') || '');
  const [sortBy, setSortBy] = useState<'price-asc' | 'price-desc' | 'rating' | 'category'>(searchParams.get('sort') as typeof sortBy || 'price-asc');
  const ITEMS_PER_PAGE = 12;

  useEffect(() => {
    const cat = searchParams.get('category') || 'All';
    const s = searchParams.get('search') || '';
    setActiveCategory(cat);
    setSearchQuery(s);
    setInStockOnly(searchParams.get('inStock') === 'true');
    setMinPrice(searchParams.get('minPrice') || '');
    setMaxPrice(searchParams.get('maxPrice') || '');
    setMinRating(searchParams.get('minRating') || '');
    setSortBy((searchParams.get('sort') as typeof sortBy) || 'price-asc');
  }, [searchParams]);

  useEffect(() => {
    const params = new URLSearchParams(searchParams);
    if (activeCategory && activeCategory !== 'All') params.set('category', activeCategory);
    if (searchQuery) params.set('search', searchQuery);
    params.set('page', '0'); params.set('size', '100');
    params.set('sortBy', sortBy === 'price-asc' || sortBy === 'price-desc' ? 'price' : sortBy === 'rating' ? 'rating' : 'category');
    params.set('direction', sortBy === 'price-asc' ? 'asc' : sortBy === 'category' ? 'asc' : 'desc');
    fetch(`/api/products/search?${params.toString()}`)
      .then(res => { if (!res.ok) throw new Error('Search request failed'); return res.json(); })
      .then(data => {
        setProducts(Array.isArray(data.content) ? data.content : []);
        setCurrentPage(1);
      }).catch(() => setProducts([]));
  }, [activeCategory, searchQuery, searchParams, inStockOnly, minPrice, maxPrice, minRating, sortBy]);

  const setFilterParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value); else params.delete(key);
    setSearchParams(params);
    setCurrentPage(1);
  };

  const filteredProducts = products
    .filter(product => !inStockOnly || Number(product.stock_quantity) > 0)
    .sort((a, b) => {
      if (sortBy === 'price-asc') return Number(a.price) - Number(b.price);
      if (sortBy === 'price-desc') return Number(b.price) - Number(a.price);
      if (sortBy === 'rating') return Number(b.rating || 0) - Number(a.rating || 0);
      if (sortBy === 'category') {
        const categoryA = String(a.category_name || a.category?.name || '');
        const categoryB = String(b.category_name || b.category?.name || '');
        return categoryA.localeCompare(categoryB, 'vi');
      }
      return 0;
    });

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleCategoryClick = (cat: string) => {
    setActiveCategory(cat);
    setCurrentPage(1);
    const newParams = new URLSearchParams(searchParams);
    if (cat !== 'All') {
      newParams.set('category', cat);
    } else {
      newParams.delete('category');
    }
    // Clear search when switching categories so user sees all items in that category
    newParams.delete('search');
    setSearchQuery('');
    setSearchParams(newParams);
  };

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setCurrentPage(1);
    const newParams = new URLSearchParams(searchParams);
    if (val) {
      newParams.set('search', val);
      // Automatically reset category to 'All' when typing a search query so all matching products are found
      if (activeCategory !== 'All') {
        setActiveCategory('All');
        newParams.delete('category');
      }
    } else {
      newParams.delete('search');
    }
    setSearchParams(newParams);
  };

  const clearAllFilters = () => {
    setInStockOnly(false);
    setMinPrice(''); setMaxPrice(''); setMinRating('');
    setSortBy('price-asc');
    setActiveCategory('All');
    setSearchQuery('');
    setCurrentPage(1);
    setSearchParams({});
  };

  useEffect(() => {
    fetch('/api/categories').then(res => res.json()).then(data => setDbCategories(data));
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;

    fetch('/api/wishlists', { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.ok ? res.json() : [])
      .then(data => setWishlistIds(Array.isArray(data) ? data.map((product: any) => product.id) : []))
      .catch(() => setWishlistIds([]));
  }, []);

  const toggleWishlist = async (productId: number) => {
    const token = localStorage.getItem('token');
    if (!token) {
      alert('Please login to use wishlist');
      return;
    }

    const alreadySaved = wishlistIds.includes(productId);
    const res = await fetch(`/api/wishlists/${productId}`, {
      method: alreadySaved ? 'DELETE' : 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });

    if (res.ok) {
      setWishlistIds(prev => alreadySaved ? prev.filter(id => id !== productId) : [...prev, productId]);
      window.dispatchEvent(new Event('wishlist-updated'));
    }
  };

  const categories = ['All', ...dbCategories.map(c => c.name)];

  return (
    <div className="pt-32 pb-24 max-w-7xl mx-auto px-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-end mb-16 gap-8">
        <div>
          <h1 className="text-6xl font-bold text-[#1A237E] mb-4">The Shop</h1>
          <p className="text-on-surface-variant text-lg max-w-md">
            Browse our full collection of archival-grade tools and studio essentials.
          </p>
        </div>
        <div className="flex items-center gap-4 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant" />
            <input 
              type="text" 
              placeholder="Search products..." 
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full pl-10 pr-4 py-3 rounded-full bg-white border border-outline-variant/10 focus:ring-2 focus:ring-primary/20 transition-all"
            />
          </div>
          <button onClick={() => setShowFilters(value => !value)} className={`px-6 py-3 border rounded-full font-bold flex items-center gap-2 transition-all ${showFilters || inStockOnly || sortBy !== 'price-asc' ? 'bg-primary text-on-primary border-primary' : 'bg-white border-outline-variant/10 hover:bg-surface'}`}>
            <Filter className="w-4 h-4" /> Filter
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="mb-10 p-6 bg-white border border-outline-variant/10 rounded-3xl shadow-lg shadow-primary/5 grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
          <label className="flex items-center gap-3 min-h-12 cursor-pointer font-bold text-sm"><input type="checkbox" checked={inStockOnly} onChange={event => { setInStockOnly(event.target.checked); setFilterParam('inStock', event.target.checked ? 'true' : ''); }} className="w-4 h-4 accent-primary" /> In-stock products only</label>
          <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-primary">Minimum price<input type="number" min="0" value={minPrice} onChange={event => { setMinPrice(event.target.value); setFilterParam('minPrice', event.target.value); }} className="block w-full mt-2 px-4 py-3 rounded-xl bg-surface border border-outline-variant/10 text-on-surface" /></label>
          <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-primary">Maximum price<input type="number" min="0" value={maxPrice} onChange={event => { setMaxPrice(event.target.value); setFilterParam('maxPrice', event.target.value); }} className="block w-full mt-2 px-4 py-3 rounded-xl bg-surface border border-outline-variant/10 text-on-surface" /></label>
          <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-primary">Minimum rating<select value={minRating} onChange={event => { setMinRating(event.target.value); setFilterParam('minRating', event.target.value); }} className="block w-full mt-2 px-4 py-3 rounded-xl bg-surface border border-outline-variant/10 text-on-surface"><option value="">Any rating</option><option value="3">3+ stars</option><option value="4">4+ stars</option><option value="4.5">4.5+ stars</option></select></label>
          <label className="space-y-2 text-xs font-bold uppercase tracking-widest text-primary">Sort by<select value={sortBy} onChange={event => { setSortBy(event.target.value as typeof sortBy); setFilterParam('sort', event.target.value); }} className="block w-full mt-2 px-4 py-3 rounded-xl bg-surface border border-outline-variant/10 text-on-surface"><option value="price-asc">Price: Low to High</option><option value="price-desc">Price: High to Low</option><option value="rating">Highest Rated</option><option value="category">Category A–Z</option></select></label>
          <button onClick={clearAllFilters} className="py-3 rounded-xl border border-outline-variant/20 font-bold text-sm hover:bg-surface">Clear Filters</button>
        </div>
      )}

      {/* Categories */}
      <div className="flex flex-wrap gap-3 mb-12">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => handleCategoryClick(cat)}
            className={`px-6 py-2 rounded-full text-sm font-bold transition-all ${activeCategory === cat ? 'bg-primary text-on-primary shadow-lg shadow-primary/20' : 'bg-white text-on-surface-variant hover:bg-surface'}`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        {paginatedProducts.map((item, idx) => (
          <motion.div 
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            key={item.id}
          >
            <Link to={`/product/${item.id}`} className="group">
              <div className="relative aspect-square rounded-3xl overflow-hidden mb-4 bg-white">
                <img 
                  src={item.image_url} 
                  alt={item.name} 
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute top-4 right-4 px-3 py-1 bg-white/80 backdrop-blur-md rounded-full text-[10px] font-bold uppercase tracking-widest text-primary">
                  {item.category_name}
                </div>
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    toggleWishlist(item.id);
                  }}
                  className={`absolute top-4 left-4 w-10 h-10 rounded-full bg-white/90 backdrop-blur-md flex items-center justify-center transition-all ${wishlistIds.includes(item.id) ? 'text-tertiary' : 'text-on-surface-variant hover:text-tertiary'}`}
                  title="Add to wishlist"
                >
                  <Heart className={`w-5 h-5 ${wishlistIds.includes(item.id) ? 'fill-current' : ''}`} />
                </button>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between items-start">
                  <h3 className="font-bold text-lg group-hover:text-primary transition-colors">{item.name}</h3>
                  <div className="flex items-center gap-1 text-tertiary">
                    <Star className="w-3 h-3 fill-current" />
                    <span className="text-[10px] font-bold">4.9</span>
                  </div>
                </div>
                <p className="text-on-surface-variant font-medium">${item.price}</p>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>

      {filteredProducts.length === 0 && (
        <div className="py-24 text-center">
          <p className="text-on-surface-variant text-lg">No products found matching your criteria.</p>
          <button 
            onClick={clearAllFilters}
            className="mt-4 text-primary font-bold hover:underline"
          >
            Clear all filters
          </button>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-24 flex justify-center items-center gap-3">
          <button
            onClick={() => {
              setCurrentPage(prev => Math.max(1, prev - 1));
              window.scrollTo({ top: 300, behavior: 'smooth' });
            }}
            disabled={currentPage === 1}
            className={`px-5 h-12 rounded-full border border-outline-variant/20 flex items-center justify-center font-bold transition-all gap-2 ${currentPage === 1 ? 'opacity-40 cursor-not-allowed bg-surface/50 text-on-surface-variant' : 'bg-white text-on-surface-variant hover:bg-surface hover:text-primary shadow-sm'}`}
          >
            ← Prev
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
            <button
              key={page}
              onClick={() => {
                setCurrentPage(page);
                window.scrollTo({ top: 300, behavior: 'smooth' });
              }}
              className={`w-12 h-12 rounded-full border border-outline-variant/20 flex items-center justify-center font-bold transition-all ${currentPage === page ? 'bg-primary text-on-primary shadow-lg shadow-primary/20 border-primary' : 'bg-white text-on-surface-variant hover:bg-surface'}`}
            >
              {page}
            </button>
          ))}

          <button
            onClick={() => {
              setCurrentPage(prev => Math.min(totalPages, prev + 1));
              window.scrollTo({ top: 300, behavior: 'smooth' });
            }}
            disabled={currentPage === totalPages}
            className={`px-6 h-12 rounded-full border border-outline-variant/20 flex items-center justify-center font-bold transition-all gap-2 ${currentPage === totalPages ? 'opacity-40 cursor-not-allowed bg-surface/50 text-on-surface-variant' : 'bg-white text-on-surface-variant hover:bg-surface hover:text-primary shadow-sm'}`}
          >
            Next <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
