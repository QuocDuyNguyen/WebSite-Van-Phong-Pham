import { authenticatedFetch } from '../services/authenticatedFetch';
import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Search, Filter, Star, ArrowRight, Heart, LoaderCircle } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import SafeProductImage from '../components/SafeProductImage';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Shop() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryParam = searchParams.get('category') || 'All';
  const searchParam = searchParams.get('search') || '';

  const [products, setProducts] = useState<any[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [dbCategories, setDbCategories] = useState<any[]>([]);
  const [activeCategory, setActiveCategory] = useState(categoryParam);
  const [searchQuery, setSearchQuery] = useState(searchParam);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(searchParams.get('inStock') === 'true');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [minRating, setMinRating] = useState(searchParams.get('minRating') || '');
  const [sortBy, setSortBy] = useState<'price-asc' | 'price-desc' | 'rating' | 'category'>(searchParams.get('sort') as typeof sortBy || 'price-asc');
  const [retryCount, setRetryCount] = useState(0);
  const ITEMS_PER_PAGE = 12;
  const requestedPage = Number(searchParams.get('page') || 0);
  const currentPageIndex = Number.isFinite(requestedPage) ? Math.max(0, requestedPage) : 0;
  const currentPage = currentPageIndex + 1;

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
    params.set('page', String(currentPageIndex)); params.set('size', String(ITEMS_PER_PAGE));
    params.set('sortBy', sortBy === 'price-asc' || sortBy === 'price-desc' ? 'price' : sortBy === 'rating' ? 'rating' : 'category');
    params.set('direction', sortBy === 'price-asc' ? 'asc' : sortBy === 'category' ? 'asc' : 'desc');
    setIsLoading(true);
    setLoadError('');
    authenticatedFetch(`/api/products/search?${params.toString()}`)
      .then(res => { if (!res.ok) throw new Error('Search request failed'); return res.json(); })
      .then(data => {
        setProducts(Array.isArray(data.content) ? data.content : []);
        setTotalProducts(Number(data.total_elements ?? data.totalElements ?? 0));
        setTotalPages(Math.max(1, Number(data.total_pages ?? data.totalPages ?? 1)));
      }).catch(error => {
        setProducts([]);
        setTotalProducts(0);
        setTotalPages(1);
        setLoadError(error instanceof Error ? error.message : 'Products could not be loaded.');
      }).finally(() => setIsLoading(false));
  }, [activeCategory, searchQuery, searchParams, inStockOnly, minPrice, maxPrice, minRating, sortBy, currentPageIndex, retryCount]);

  const setFilterParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value); else params.delete(key);
    if (key !== 'page') params.delete('page');
    setSearchParams(params);
  };

  const handleCategoryClick = (cat: string) => {
    setActiveCategory(cat);
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('page');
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
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('page');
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
    setSearchParams({});
  };

  useEffect(() => {
    authenticatedFetch('/api/categories').then(res => res.json()).then(data => setDbCategories(data));
  }, []);

  useEffect(() => {
    if (!user) return;

    authenticatedFetch('/api/wishlists')
      .then(res => res.ok ? res.json() : [])
      .then(data => setWishlistIds(Array.isArray(data) ? data.map((product: any) => product.id) : []))
      .catch(() => setWishlistIds([]));
  }, [user]);

  const toggleWishlist = async (productId: number) => {
    if (!user) {
      notify('Please sign in to use your wishlist.', 'info');
      return;
    }

    const alreadySaved = wishlistIds.includes(productId);
    try {
      const res = await authenticatedFetch(`/api/wishlists/${productId}`, { method: alreadySaved ? 'DELETE' : 'POST' });
      if (!res.ok) throw new Error('Could not update your wishlist. Please try again.');
      setWishlistIds(prev => alreadySaved ? prev.filter(id => id !== productId) : [...prev, productId]);
      window.dispatchEvent(new Event('wishlist-updated'));
      notify(alreadySaved ? 'Removed from your wishlist.' : 'Added to your wishlist.', 'success', alreadySaved ? undefined : { label: 'View wishlist', to: '/wishlists' });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not connect to the server.', 'error');
    }
  };

  const categories = ['All', ...dbCategories.map(c => c.name)];

  return (
    <div className="pt-32 pb-24 max-w-7xl mx-auto px-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-end mb-16 gap-8">
        <div>
          {activeCategory !== 'All' && <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#B56B4F]">Selected collection</p>}
          <h1 className="text-6xl font-bold text-[#1A237E] mb-4">{activeCategory === 'All' ? 'The Shop' : activeCategory}</h1>
          <p className="text-on-surface-variant text-lg max-w-md">
            {activeCategory === 'All'
              ? 'Browse our full collection of archival-grade tools and studio essentials.'
              : `Explore the ${activeCategory} collection.`}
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
          <button onClick={() => setShowFilters(value => !value)} className={`shrink-0 px-5 py-3 border rounded-full font-bold flex items-center gap-2 transition-all ${showFilters || inStockOnly || minPrice || maxPrice || minRating || sortBy !== 'price-asc' ? 'bg-primary text-on-primary border-primary' : 'bg-white border-outline-variant/10 hover:bg-surface'}`} aria-expanded={showFilters}>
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
      <div aria-live="polite" className="mb-4 text-sm text-on-surface-variant">{isLoading ? 'Loading products…' : `Showing ${products.length ? currentPageIndex * ITEMS_PER_PAGE + 1 : 0}–${Math.min((currentPageIndex + 1) * ITEMS_PER_PAGE, totalProducts)} of ${totalProducts} products`}</div>

      {loadError && <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700"><span>{loadError}</span><button type="button" onClick={() => setRetryCount(value => value + 1)} className="rounded-full border border-red-300 px-4 py-2 font-bold">Try again</button></div>}

      {isLoading && products.length === 0 && <div className="flex justify-center py-20 text-on-surface-variant"><LoaderCircle className="h-6 w-6 animate-spin" /></div>}

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8 lg:grid-cols-4">
        {products.map((item, idx) => (
          <motion.div 
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            key={item.id}
          >
            <Link to={`/product/${item.id}`} className="group">
              <div className="relative aspect-square rounded-3xl overflow-hidden mb-4 bg-white">
                <SafeProductImage src={item.image_url} alt={item.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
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
                    <span className="text-[10px] font-bold">{Number(item.rating || 0) > 0 ? Number(item.rating).toFixed(1) : 'New'}</span>
                  </div>
                </div>
                <p className="text-on-surface-variant font-medium">${item.price}</p>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>

      {!isLoading && products.length === 0 && !loadError && (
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
              setFilterParam('page', String(Math.max(0, currentPageIndex - 1)));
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
                setFilterParam('page', String(page - 1));
                window.scrollTo({ top: 300, behavior: 'smooth' });
              }}
              className={`w-12 h-12 rounded-full border border-outline-variant/20 flex items-center justify-center font-bold transition-all ${currentPage === page ? 'bg-primary text-on-primary shadow-lg shadow-primary/20 border-primary' : 'bg-white text-on-surface-variant hover:bg-surface'}`}
            >
              {page}
            </button>
          ))}

          <button
            onClick={() => {
              setFilterParam('page', String(Math.min(totalPages - 1, currentPageIndex + 1)));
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
