import { useEffect, useState } from 'react';
import { Heart, ShoppingBag } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';

export default function Wishlist() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { addToCart, cartItems } = useCart();
  const navigate = useNavigate();

  const loadWishlist = async () => {
    const response = await fetch('/api/wishlists', {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
    if (response.ok) setProducts(await response.json());
    setLoading(false);
  };

  useEffect(() => { loadWishlist(); }, []);

  const removeProduct = async (productId: number) => {
    const response = await fetch(`/api/wishlists/${productId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
    if (response.ok) {
      setProducts(current => current.filter(product => product.id !== productId));
      window.dispatchEvent(new Event('wishlist-updated'));
    }
  };

  const addWishlistProductToCart = (product: any) => {
    const added = addToCart({ id: product.id, name: product.name, price: Number(product.price), image_url: product.image_url, category_name: product.category_name, stock_quantity: Number(product.stock_quantity), quantity: 1 });
    if (added) navigate('/cart');
  };

  if (loading) return <div className="pt-32 pb-24 text-center font-bold text-on-surface-variant">Đang tải danh sách yêu thích...</div>;

  return (
    <div className="pt-32 pb-24 max-w-7xl mx-auto px-8">
      <div className="flex items-end justify-between gap-4 mb-12">
        <div><p className="text-sm uppercase tracking-widest text-primary font-bold mb-2">Bộ sưu tập của bạn</p><h1 className="text-5xl font-bold text-[#1A237E]">Wishlist</h1></div>
        <span className="text-sm text-on-surface-variant">{products.length} sản phẩm</span>
      </div>
      {products.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-3xl border border-outline-variant/10">
          <Heart className="w-12 h-12 text-tertiary mx-auto mb-4" />
          <p className="font-bold text-xl">Danh sách yêu thích đang trống</p>
          <Link to="/shop" className="inline-flex mt-6 px-6 py-3 rounded-full bg-primary text-on-primary font-bold">Khám phá sản phẩm</Link>
        </div>
      ) : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
        {products.map(product => <article key={product.id} className="bg-white rounded-3xl overflow-hidden border border-outline-variant/10 group">
          <Link to={`/product/${product.id}`}><img src={product.image_url} alt={product.name} className="w-full aspect-square object-cover" /></Link>
          <div className="p-5"><p className="text-xs text-on-surface-variant mb-1">{product.category_name}</p><Link to={`/product/${product.id}`} className="font-bold text-lg hover:text-primary">{product.name}</Link><p className="text-primary font-bold mt-2">${Number(product.price).toFixed(2)}</p>
            <div className="flex gap-3 mt-5"><button onClick={() => removeProduct(product.id)} className="p-3 rounded-full border border-outline-variant/20 text-tertiary hover:bg-tertiary/10" title="Xóa khỏi wishlist"><Heart className="w-5 h-5 fill-current" /></button><button onClick={() => addWishlistProductToCart(product)} disabled={Number(product.stock_quantity) - cartItems.filter(item => item.id === product.id).reduce((sum, item) => sum + item.quantity, 0) <= 0} className="flex-1 rounded-full bg-primary text-on-primary font-bold text-sm flex justify-center items-center gap-2 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed disabled:shadow-none"><ShoppingBag className="w-4 h-4" /> {Number(product.stock_quantity) - cartItems.filter(item => item.id === product.id).reduce((sum, item) => sum + item.quantity, 0) > 0 ? 'Thêm giỏ hàng' : 'Out of Stock'}</button></div>
          </div>
        </article>)}
      </div>}
    </div>
  );
}
