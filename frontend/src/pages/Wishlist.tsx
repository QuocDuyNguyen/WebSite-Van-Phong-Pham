import { authenticatedFetch } from '../services/authenticatedFetch';
import { useEffect, useState } from 'react';
import { Heart, ShoppingBag } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import SafeProductImage from '../components/SafeProductImage';
import { useToast } from '../context/ToastContext';

export default function Wishlist() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const { addToCart, cartItems } = useCart();
  const { notify } = useToast();
  const navigate = useNavigate();

  const loadWishlist = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await authenticatedFetch('/api/wishlists', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      if (!response.ok) throw new Error('Your wishlist could not be loaded. Please try again.');
      const data = await response.json();
      setProducts(Array.isArray(data) ? data : []);
    } catch (error) {
      setProducts([]);
      setLoadError(error instanceof Error ? error.message : 'Your wishlist could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadWishlist(); }, []);

  const removeProduct = async (productId: number) => {
    const response = await authenticatedFetch(`/api/wishlists/${productId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
    if (response.ok) {
      setProducts(current => current.filter(product => product.id !== productId));
      window.dispatchEvent(new Event('wishlist-updated'));
    }
  };

  const addWishlistProductToCart = (product: any) => {
    if (product.variants?.length) {
      navigate(`/product/${product.id}`);
      return;
    }
    const added = addToCart({ id: product.id, name: product.name, price: Number(product.price), image_url: product.image_url, category_name: product.category_name, stock_quantity: Number(product.stock_quantity), quantity: 1 });
    if (added) notify(`${product.name} was added to your bag.`, 'success', { label: 'View bag', to: '/cart' });
    else notify('Your bag already has the available stock for this item.', 'error');
  };

  if (loading) return <div className="pt-32 pb-24 text-center font-bold text-on-surface-variant">Loading your wishlist…</div>;

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-28 sm:px-8">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4 sm:mb-12">
        <div><p className="mb-2 text-sm font-bold uppercase tracking-widest text-primary">Your saved collection</p><h1 className="text-4xl font-bold text-[#1A237E] sm:text-5xl">Wishlist</h1></div>
        {!loadError && <span className="text-sm text-on-surface-variant">{products.length} {products.length === 1 ? 'item' : 'items'}</span>}
      </div>
      {loadError ? <div role="alert" className="rounded-3xl border border-red-200 bg-red-50 px-6 py-10 text-center">
        <p className="font-bold text-red-900">We couldn’t load your wishlist.</p>
        <p className="mt-2 text-sm text-red-800">{loadError}</p>
        <button type="button" onClick={() => void loadWishlist()} className="mt-5 rounded-full bg-primary px-6 py-3 font-bold text-on-primary hover:bg-primary-dim">Try again</button>
      </div> : products.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-3xl border border-outline-variant/10">
          <Heart className="w-12 h-12 text-tertiary mx-auto mb-4" />
          <p className="font-bold text-xl">Your wishlist is empty</p>
          <Link to="/shop" className="inline-flex mt-6 px-6 py-3 rounded-full bg-primary text-on-primary font-bold">Explore the shop</Link>
        </div>
      ) : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
        {products.map(product => <article key={product.id} className="bg-white rounded-3xl overflow-hidden border border-outline-variant/10 group">
          <Link to={`/product/${product.id}`}><div className="aspect-square"><SafeProductImage src={product.image_url} alt={product.name} className="h-full w-full object-cover" /></div></Link>
          <div className="p-5"><p className="text-xs text-on-surface-variant mb-1">{product.category_name}</p><Link to={`/product/${product.id}`} className="font-bold text-lg hover:text-primary">{product.name}</Link><p className="text-primary font-bold mt-2">${Number(product.price).toFixed(2)}</p>
            <div className="mt-5 flex gap-3"><button onClick={() => removeProduct(product.id)} className="rounded-full border border-outline-variant/20 p-3 text-tertiary hover:bg-tertiary/10" title="Remove from wishlist" aria-label={`Remove ${product.name} from wishlist`}><Heart className="h-5 w-5 fill-current" /></button><button onClick={() => addWishlistProductToCart(product)} disabled={Number(product.stock_quantity) - cartItems.filter(item => item.id === product.id).reduce((sum, item) => sum + item.quantity, 0) <= 0} className="flex flex-1 items-center justify-center gap-2 rounded-full bg-primary text-sm font-bold text-on-primary disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none"><ShoppingBag className="h-4 w-4" /> {Number(product.stock_quantity) - cartItems.filter(item => item.id === product.id).reduce((sum, item) => sum + item.quantity, 0) > 0 ? product.variants?.length ? 'Choose color' : 'Add to bag' : 'Out of stock'}</button></div>
          </div>
        </article>)}
      </div>}
    </div>
  );
}
