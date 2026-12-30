import { motion } from 'motion/react';
import { Trash2, Plus, Minus, ArrowRight, CreditCard, Truck, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import SafeProductImage from '../components/SafeProductImage';

export default function Cart() {
  const { cartItems, updateQuantity, removeFromCart, subtotal, shipping, total } = useCart();

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-28 sm:px-8">
      <h1 className="mb-8 text-4xl font-bold text-[#1A237E] sm:mb-12 sm:text-5xl">Your Shopping Bag</h1>

      <div className="grid min-w-0 grid-cols-1 gap-8 lg:grid-cols-3 lg:gap-12">
        {/* Items List */}
        <div className="lg:col-span-2 space-y-8">
          {cartItems.length === 0 && <div className="flex min-h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-outline-variant/40 bg-white px-6 py-12 text-center"><div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-container-low text-primary"><ShoppingBag className="h-7 w-7" /></div><h2 className="mt-5 text-2xl font-bold text-[#1A237E]">Your bag is empty</h2><p className="mt-2 max-w-sm text-on-surface-variant">Discover thoughtful stationery and studio tools for your next project.</p><Link to="/shop" className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-bold text-on-primary hover:bg-primary-dim">Continue shopping <ArrowRight className="h-4 w-4" /></Link></div>}
          {cartItems.map((item) => (
            <motion.div 
              layout
              key={`${item.id}:${item.variant_id ?? 'base'}`}
              className="flex flex-col gap-5 rounded-3xl border border-outline-variant/10 bg-white p-4 sm:flex-row sm:gap-8 sm:p-6"
            >
              <div className="h-28 w-28 shrink-0 overflow-hidden rounded-2xl bg-surface sm:h-32 sm:w-32">
                <SafeProductImage src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
              </div>
              <div className="flex-1 flex flex-col justify-between">
                <div className="flex justify-between">
                  <div>
                    <h3 className="text-xl font-bold text-on-surface mb-1">{item.name}</h3>
                    {item.color && <p className="text-sm text-on-surface-variant">Color: {item.color}</p>}
                  </div>
                  <p className="text-xl font-headline font-semibold">${item.price.toFixed(2)}</p>
                </div>
                <div className="flex justify-between items-center">
                  <div className="flex items-center border border-outline-variant rounded-full px-3 py-1">
                    <button onClick={() => updateQuantity(item.id, Math.max(1, item.quantity - 1), item.variant_id)} className="p-1 hover:text-primary"><Minus className="w-4 h-4" /></button>
                    <span className="w-10 text-center font-bold text-sm">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity + 1, item.variant_id)}
                      disabled={item.stock_quantity !== undefined && item.quantity >= item.stock_quantity}
                      className="p-1 hover:text-primary disabled:opacity-40 disabled:cursor-not-allowed"
                    ><Plus className="w-4 h-4" /></button>
                  </div>
                  <button onClick={() => removeFromCart(item.id, item.variant_id)} className="text-on-surface-variant hover:text-tertiary transition-colors flex items-center gap-2 text-sm font-bold">
                    <Trash2 className="w-4 h-4" /> Remove
                  </button>
                </div>
              </div>
            </motion.div>
          ))}

          {cartItems.length > 0 && <div className="flex items-center gap-4 rounded-3xl bg-secondary-container/30 p-5 sm:gap-6 sm:p-8">
            <div className="w-12 h-12 bg-secondary rounded-full flex items-center justify-center text-on-primary">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <p className="font-bold text-secondary">{subtotal > 10 ? "You've unlocked free shipping!" : 'Free shipping on orders over $10'}</p>
              <p className="text-sm text-secondary/70">{subtotal > 10 ? 'Shipping for this order is $0.' : 'Orders of $10 or less have a $0.95 shipping fee.'}</p>
            </div>
          </div>}
        </div>

        {/* Summary */}
        <div className="space-y-8">
          <div className="rounded-[2rem] border border-outline-variant/10 bg-white p-6 shadow-xl shadow-primary/5 sm:p-8 lg:p-10">
            <h2 className="text-2xl font-bold text-[#1A237E] mb-8">Order Summary</h2>
            <div className="space-y-4 mb-8">
              <div className="flex justify-between text-on-surface-variant">
                <span>Subtotal</span>
                <span className="font-bold text-on-surface">${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-on-surface-variant">
                <span>Shipping</span>
                <span className="font-bold text-secondary">{shipping === 0 ? 'FREE' : `$${shipping.toFixed(2)}`}</span>
              </div>
              <div className="pt-4 border-t border-outline-variant/10 flex justify-between items-end">
                <span className="text-xl font-bold">Total</span>
                <span className="text-3xl font-headline font-bold text-primary">${total.toFixed(2)}</span>
              </div>
            </div>

            <Link to={cartItems.length ? '/checkout' : '/shop'} aria-disabled={cartItems.length === 0} onClick={event => { if (!cartItems.length) event.preventDefault(); }} className={`w-full rounded-full py-4 font-bold flex items-center justify-center gap-3 transition-all ${cartItems.length ? 'bg-primary text-on-primary hover:bg-primary-dim hover:scale-[1.02] active:scale-95' : 'cursor-not-allowed bg-surface-container-low text-on-surface-variant'}`}>
              Proceed to Checkout <ArrowRight className="w-5 h-5" />
            </Link>

            <div className="mt-8 flex items-center justify-center gap-4 opacity-40 grayscale">
              <CreditCard className="w-6 h-6" />
              <span className="text-[10px] font-bold uppercase tracking-widest">Secure Encrypted Checkout</span>
            </div>
          </div>

          <div className="p-8 bg-surface-container-low rounded-3xl">
            <h4 className="font-bold text-sm mb-4">Studio Notes</h4>
            <textarea 
              placeholder="Add a gift message or special instructions..." 
              className="w-full h-24 bg-white border-none rounded-2xl p-4 text-sm focus:ring-2 focus:ring-primary/20 resize-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
