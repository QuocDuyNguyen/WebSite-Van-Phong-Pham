import { authenticatedFetch } from '../services/authenticatedFetch';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useEffect, useState, type FormEvent } from 'react';
import { ShoppingBag, User, Search, Menu, Heart, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { cartItems } = useCart();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [wishlistCount, setWishlistCount] = useState(0);
  const [navSearch, setNavSearch] = useState(searchParams.get('search') || '');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const itemCount = new Set(cartItems.map(item => item.id)).size;
  const isStaff = user?.role === 'admin' || user?.role === 'manager';

  useEffect(() => {
    setNavSearch(searchParams.get('search') || '');
  }, [searchParams]);

  const handleNavSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (navSearch.trim()) {
      navigate(`/shop?search=${encodeURIComponent(navSearch.trim())}`);
    } else {
      navigate('/shop');
    }
    setMobileMenuOpen(false);
  };

  useEffect(() => {
    const fetchWishlistCount = () => {
      if (!user) {
        setWishlistCount(0);
        return;
      }

      authenticatedFetch('/api/wishlists')
        .then(res => res.ok ? res.json() : [])
        .then(data => setWishlistCount(Array.isArray(data) ? data.length : 0))
        .catch(() => setWishlistCount(0));
    };

    fetchWishlistCount();
    window.addEventListener('wishlist-updated', fetchWishlistCount);
    return () => window.removeEventListener('wishlist-updated', fetchWishlistCount);
  }, [user]);
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-outline-variant/50 bg-[#FAF9F6]/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-5 lg:gap-12">
          <Link to={isStaff ? '/shop' : '/'} className="text-3xl font-bold tracking-tight text-[#1A237E] font-headline lg:text-4xl">
            Stilo
          </Link>
          <div className="hidden md:flex items-center gap-8 font-headline text-lg tracking-tight font-semibold lg:text-xl">
            {!isStaff && <Link to="/" className="text-on-surface hover:text-primary transition-colors">Home</Link>}
            <Link to="/shop" className="text-on-surface hover:text-primary transition-colors">Shop</Link>
            {!isStaff && <Link to="/about" className="text-on-surface hover:text-primary transition-colors">About Us</Link>}
            {!isStaff && <Link to="/contact" className="text-on-surface hover:text-primary transition-colors">Contact</Link>}
          </div>
        </div>

        <div className="flex items-center gap-6">
          <form onSubmit={handleNavSearchSubmit} className="hidden lg:flex items-center bg-surface-container-low px-4 py-2 rounded-full border border-outline-variant/10 focus-within:ring-2 focus-within:ring-primary/20 transition-all">
            <button type="submit" className="flex items-center justify-center hover:opacity-80 transition-opacity">
              <Search className="w-4 h-4 text-on-surface-variant mr-2 cursor-pointer" />
            </button>
            <input
              type="text"
              placeholder="Search curated goods..."
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              className="bg-transparent border-none focus:outline-none focus:ring-0 text-sm w-48 text-on-surface placeholder:text-on-surface-variant/60"
            />
          </form>
          <div className="flex items-center gap-6">
            {!isStaff && <Link to="/cart" className="relative p-2 hover:bg-surface rounded-full transition-colors text-on-surface hover:text-primary">
              <ShoppingBag className="w-5 h-5" />
              {cartItems.length > 0 && (
                <span className="absolute top-0 right-0 w-4 h-4 bg-primary text-on-primary text-[10px] font-bold flex items-center justify-center rounded-full">
                  {itemCount}
                </span>
              )}
            </Link>}

            {user && !isStaff && (
              <Link to="/wishlists" className="relative p-2 hover:bg-surface rounded-full transition-colors text-on-surface hover:text-primary" title="Wishlist">
                <Heart className="w-5 h-5" />
                {wishlistCount > 0 && (
                  <span className="absolute top-0 right-0 w-4 h-4 bg-tertiary text-on-primary text-[10px] font-bold flex items-center justify-center rounded-full">
                    {wishlistCount}
                  </span>
                )}
              </Link>
            )}
            {user ? (
              <>
                {['admin', 'manager'].includes(user.role) && (
                  <Link to="/admin" className="text-sm font-bold text-primary hover:underline">Management</Link>
                )}
                {!isStaff && <Link to="/profile" className="flex items-center gap-2 p-2 hover:bg-surface rounded-full transition-colors text-on-surface hover:text-primary">
                  <User className="w-5 h-5" />
                  <span className="hidden sm:inline text-sm font-bold">{user.full_name}</span>
                </Link>}
                <button onClick={logout} className="text-xs font-bold text-on-surface-variant hover:text-primary transition-colors">
                  Logout
                </button>
              </>
            ) : (
              <Link to="/login" className="hover:scale-95 transition-transform">
                <User className="w-6 h-6" />
              </Link>
            )}
            <button type="button" onClick={() => setMobileMenuOpen(open => !open)} className="rounded-full p-2 hover:bg-surface md:hidden" aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'} aria-expanded={mobileMenuOpen}>
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
        {mobileMenuOpen && <div className="absolute left-0 right-0 top-20 border-b border-outline-variant/20 bg-white p-4 shadow-lg md:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {!isStaff && <Link onClick={() => setMobileMenuOpen(false)} to="/" className="rounded-xl px-4 py-3 font-semibold hover:bg-surface">Home</Link>}
            <Link onClick={() => setMobileMenuOpen(false)} to="/shop" className="rounded-xl px-4 py-3 font-semibold hover:bg-surface">Shop</Link>
            {!isStaff && <Link onClick={() => setMobileMenuOpen(false)} to="/about" className="rounded-xl px-4 py-3 font-semibold hover:bg-surface">About Us</Link>}
            {!isStaff && <Link onClick={() => setMobileMenuOpen(false)} to="/contact" className="rounded-xl px-4 py-3 font-semibold hover:bg-surface">Contact</Link>}
            {user && !isStaff && <Link onClick={() => setMobileMenuOpen(false)} to="/profile" className="rounded-xl px-4 py-3 font-semibold hover:bg-surface">My account and orders</Link>}
            {user && ['admin', 'manager'].includes(user.role) && <Link onClick={() => setMobileMenuOpen(false)} to="/admin" className="rounded-xl px-4 py-3 font-semibold hover:bg-surface">Management</Link>}
            {!user && <Link onClick={() => setMobileMenuOpen(false)} to="/login" className="rounded-xl px-4 py-3 font-semibold hover:bg-surface">Log in</Link>}
          </div>
        </div>}
      </div>
    </nav>
  );
}
