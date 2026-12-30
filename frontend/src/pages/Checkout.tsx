import { authenticatedFetch } from '../services/authenticatedFetch';
import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ChevronRight, CreditCard, Truck, ShieldCheck, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { AlertCircle } from 'lucide-react';
import SafeProductImage from '../components/SafeProductImage';

export default function Checkout() {
  const [step, setStep] = useState(1);
  const navigate = useNavigate();
  const { cartItems, subtotal, shipping, total, clearCart } = useCart();
  const { user } = useAuth();
  
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [error, setError] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponMessage, setCouponMessage] = useState('');
  const [pricingQuote, setPricingQuote] = useState<any>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'sepay'>('cod');
  const [quoteError, setQuoteError] = useState('');
  const [sePayAvailable, setSePayAvailable] = useState(false);
  const checkoutTotal = Number(pricingQuote?.total ?? total);

  useEffect(() => {
    authenticatedFetch('/api/payment/sepay/availability')
      .then(response => response.ok ? response.json() : null)
      .then(data => setSePayAvailable(Boolean(data?.available)))
      .catch(() => setSePayAvailable(false));
  }, []);

  useEffect(() => {
    if (!cartItems.length) { setPricingQuote(null); return; }
    let cancelled = false;
    const refreshQuote = async () => {
      try {
        setQuoteError('');
        setPricingQuote(null);
        const response = await authenticatedFetch('/api/orders/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
          body: JSON.stringify({ items: cartItems.map(item => ({ product_id: item.id, variant_id: item.variant_id ?? null, quantity: item.quantity })), coupon_code: coupon?.code || null, payment_method: paymentMethod })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || data.message || 'Unable to calculate the order total.');
        if (!cancelled) setPricingQuote(data);
      } catch (cause) { if (!cancelled) { setPricingQuote(null); setQuoteError(cause instanceof Error ? cause.message : 'Unable to calculate the order total.'); } }
    };
    refreshQuote();
    return () => { cancelled = true; };
  }, [cartItems, coupon?.code, paymentMethod]);

  const applyCoupon = async () => {
    setCouponMessage('');
    setCoupon(null);
    try {
      const response = await authenticatedFetch('/api/orders/quote', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ items: cartItems.map(item => ({ product_id: item.id, variant_id: item.variant_id ?? null, quantity: item.quantity })), coupon_code: couponCode, payment_method: paymentMethod })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || data.message || 'Coupon could not be applied.');
      setCoupon({ code: couponCode.trim().toUpperCase(), discount: Number(data.couponDiscount) });
      setPricingQuote(data);
      setCouponMessage('Coupon applied.');
    } catch (err) {
      setCouponMessage(err instanceof Error ? err.message : 'Coupon could not be applied.');
    }
  };

  const validateShippingInfo = () => {
    if (!firstName.trim() || !lastName.trim() || !address.trim() || !city.trim() || !postalCode.trim()) {
      setError('Please fill in all shipping information.');
      return false;
    }
    setError('');
    return true;
  };

  const handleCheckout = async () => {
    if (cartItems.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    if (!validateShippingInfo()) {
      return;
    }
    if (quoteError || !pricingQuote) { setError(quoteError || 'Unable to calculate the order total.'); return; }
    
    setIsProcessing(true);
    setError('');

    await submitFinalOrder();
  };

  const submitFinalOrder = async () => {
    setIsProcessing(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const items = cartItems.map(item => ({
        product_id: item.id,
        variant_id: item.variant_id ?? null,
        quantity: item.quantity,
        unit_price: item.price
      }));
      const shippingAddress = `${firstName} ${lastName}, ${address}, ${city}, ${postalCode}`;
      const checkoutKeyStorage = `checkoutKey:${user?.id}`;
      let checkoutKey = sessionStorage.getItem(checkoutKeyStorage);
      if (!checkoutKey) {
        checkoutKey = crypto.randomUUID();
        sessionStorage.setItem(checkoutKeyStorage, checkoutKey);
      }

      const res = await authenticatedFetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'Idempotency-Key': checkoutKey
        },
        body: JSON.stringify({
          total_amount: total,
          coupon_code: coupon?.code || null,
          shipping_address: shippingAddress,
          payment_method: paymentMethod,
          items
        })
      });

      const data = await res.json();
      if (res.ok) {
        if (paymentMethod === 'sepay') {
          sessionStorage.removeItem(checkoutKeyStorage);
          clearCart();
          navigate(`/orders/${data.order_id}?payment=ready`);
          return;
        }
        sessionStorage.removeItem(checkoutKeyStorage);
        clearCart();
        navigate('/profile');
      } else {
        setError(data.error || data.message || 'Failed to place order.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (cartItems.length === 0) {
    return <main className="mx-auto flex min-h-[65vh] max-w-3xl flex-col items-center justify-center px-5 pt-24 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-container-low text-primary"><Truck className="h-8 w-8" /></div>
      <h1 className="mt-5 text-3xl font-bold text-[#1A237E]">Your bag is empty</h1>
      <p className="mt-2 text-on-surface-variant">Add something to your bag before you start checkout.</p>
      <Link to="/shop" className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-bold text-on-primary">Continue shopping <ChevronRight className="h-4 w-4" /></Link>
    </main>;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-24 pt-28 sm:px-8">
      <div className="grid min-w-0 grid-cols-1 gap-8 lg:grid-cols-3 lg:gap-12">
        <div className="lg:col-span-2">
          <div className="flex items-center gap-4 mb-12">
            <Link to="/cart" className="w-10 h-10 rounded-full border border-outline-variant/20 flex items-center justify-center hover:bg-white transition-all">
              <ArrowLeft className="w-5 h-5 text-on-surface-variant" />
            </Link>
            <h1 className="text-4xl font-bold text-[#1A237E]">Checkout</h1>
          </div>
          <div className="flex items-center gap-4 mb-12">
            <div className={`flex items-center gap-2 ${step >= 1 ? 'text-primary' : 'text-on-surface-variant'}`}>
              <span className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${step >= 1 ? 'bg-primary text-on-primary' : 'bg-surface-container-low'}`}>1</span>
              <span className="font-bold text-sm">Shipping</span>
            </div>
            <div className="h-px w-12 bg-outline-variant/20" />
            <div className={`flex items-center gap-2 ${step >= 2 ? 'text-primary' : 'text-on-surface-variant'}`}>
              <span className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${step >= 2 ? 'bg-primary text-on-primary' : 'bg-surface-container-low'}`}>2</span>
              <span className="font-bold text-sm">Payment</span>
            </div>
            <div className="h-px w-12 bg-outline-variant/20" />
            <div className={`flex items-center gap-2 ${step >= 3 ? 'text-primary' : 'text-on-surface-variant'}`}>
              <span className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${step >= 3 ? 'bg-primary text-on-primary' : 'bg-surface-container-low'}`}>3</span>
              <span className="font-bold text-sm">Review</span>
            </div>
          </div>

          {step === 1 && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-8"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-primary">First Name</label>
                  <input type="text" value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="Julianne" className="w-full px-6 py-4 rounded-2xl bg-white border border-outline-variant/10 focus:ring-2 focus:ring-primary/20 transition-all" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-primary">Last Name</label>
                  <input type="text" value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Moore" className="w-full px-6 py-4 rounded-2xl bg-white border border-outline-variant/10 focus:ring-2 focus:ring-primary/20 transition-all" />
                </div>
                <div className="md:col-span-2 space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-primary">Shipping Address</label>
                  <input type="text" value={address} onChange={e => setAddress(e.target.value)} placeholder="123 Creative Way" className="w-full px-6 py-4 rounded-2xl bg-white border border-outline-variant/10 focus:ring-2 focus:ring-primary/20 transition-all" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-primary">City</label>
                  <input type="text" value={city} onChange={e => setCity(e.target.value)} placeholder="Brooklyn" className="w-full px-6 py-4 rounded-2xl bg-white border border-outline-variant/10 focus:ring-2 focus:ring-primary/20 transition-all" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-primary">Postal Code</label>
                  <input type="text" value={postalCode} onChange={e => setPostalCode(e.target.value)} placeholder="11211" className="w-full px-6 py-4 rounded-2xl bg-white border border-outline-variant/10 focus:ring-2 focus:ring-primary/20 transition-all" />
                </div>
              </div>
              <button 
                onClick={() => { if (validateShippingInfo()) setStep(2); }}
                className="w-full sm:w-auto px-12 py-5 bg-primary text-on-primary rounded-full font-bold flex items-center justify-center gap-3 hover:bg-primary-dim transition-all hover:scale-[1.02]"
              >
                Continue to Payment <ChevronRight className="w-5 h-5" />
              </button>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-8"
            >
              <div className="space-y-4">
                <button type="button" onClick={() => setPaymentMethod('sepay')} disabled={!sePayAvailable} aria-pressed={paymentMethod === 'sepay'} className={`w-full p-6 rounded-3xl border-2 flex items-center gap-4 text-left disabled:cursor-not-allowed disabled:opacity-50 ${paymentMethod === 'sepay' ? 'bg-white border-primary' : 'bg-surface border-outline-variant/20'}`}>
                  <CreditCard className="w-6 h-6 text-primary" /><span><span className="block font-bold">SePay sandbox</span><span className="block text-xs text-on-surface-variant">{sePayAvailable ? 'Bank transfer · converted to VND at the current rate' : 'Unavailable until sandbox merchant credentials are configured'}</span></span>
                </button>

                <button type="button"
                  onClick={() => setPaymentMethod('cod')}
                  aria-pressed={paymentMethod === 'cod'}
                  className={`w-full p-6 rounded-3xl border-2 flex items-center justify-between cursor-pointer text-left transition-all ${paymentMethod === 'cod' ? 'bg-secondary/5 border-secondary shadow-lg shadow-secondary/10' : 'bg-surface border-outline-variant/20 hover:bg-white'}`}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-11 h-11 rounded-2xl bg-secondary flex items-center justify-center text-white shadow-md shadow-secondary/30 shrink-0">
                      <Truck className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="font-bold text-on-surface">Cash on delivery (COD)</p>
                      <p className="text-xs text-on-surface-variant mt-0.5">Pay when your order arrives</p>
                    </div>
                  </div>
                  <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${paymentMethod === 'cod' ? 'border-secondary' : 'border-outline-variant/40'}`}>
                    {paymentMethod === 'cod' && <div className="w-3 h-3 rounded-full bg-secondary" />}
                  </div>
                </button>
              </div>

              {error && (
                <div className="p-4 bg-red-50 text-red-600 rounded-2xl flex items-center gap-3 text-sm font-bold">
                  <AlertCircle className="w-5 h-5" /> {error}
                </div>
              )}

              <div className="flex gap-4">
                <button 
                  onClick={() => setStep(1)}
                  className="px-8 py-5 border-2 border-outline-variant text-on-surface-variant rounded-full font-bold hover:bg-surface transition-all"
                >
                  Back
                </button>
                <button 
                  onClick={() => setStep(3)}
                  className="flex-1 py-5 bg-primary text-on-primary rounded-full font-bold flex items-center justify-center gap-3 hover:bg-primary-dim transition-all hover:scale-[1.02]"
                >
                  Review Order <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div 
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-8"
            >
              <div className="p-8 bg-white rounded-[2.5rem] border border-outline-variant/10 space-y-8">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-lg text-[#1A237E] mb-2">Shipping To</h3>
                    <p className="text-on-surface-variant text-sm">{firstName} {lastName}</p>
                    <p className="text-on-surface-variant text-sm">{address}, {city} {postalCode}</p>
                  </div>
                  <button onClick={() => setStep(1)} className="text-xs font-bold text-primary uppercase tracking-widest hover:underline">Edit</button>
                </div>
                <div className="h-px bg-outline-variant/10" />
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-lg text-[#1A237E] mb-2">Payment Method</h3>
                    {paymentMethod === 'sepay' ? (
                      <div className="flex items-center gap-2 text-[#AE2070] font-bold text-sm">
                        <span className="px-2.5 py-1 bg-[#AE2070] text-white rounded-lg text-xs font-black tracking-tight shadow-sm">SePay</span>
                        <span>SePay sandbox · bank transfer</span>
                      </div>
                    ) : paymentMethod === 'cod' ? (
                      <div className="flex items-center gap-2 text-secondary font-bold text-sm">
                        <Truck className="w-4 h-4" />
                        <span>Cash on delivery (COD)</span>
                      </div>
                    ) : null}
                  </div>
                  <button onClick={() => setStep(2)} className="text-xs font-bold text-primary uppercase tracking-widest hover:underline">Edit</button>
                </div>
              </div>

              {error && (
                <div className="p-4 bg-red-50 text-red-600 rounded-2xl flex items-center gap-3 text-sm font-bold">
                  <AlertCircle className="w-5 h-5" /> {error}
                </div>
              )}
              
              <button 
                onClick={handleCheckout}
                disabled={isProcessing || Boolean(quoteError) || !pricingQuote}
                className="w-full py-6 bg-primary text-on-primary rounded-full font-bold text-xl flex items-center justify-center gap-3 hover:bg-primary-dim transition-all hover:scale-[1.02] shadow-2xl shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessing ? 'Processing...' : paymentMethod === 'sepay' ? 'Continue to SePay' : 'Place order'} <CheckCircle2 className="w-6 h-6" />
              </button>
            </motion.div>
          )}
        </div>
        <div className="space-y-8">
          <div className="bg-white rounded-[2.5rem] p-10 border border-outline-variant/10 shadow-xl shadow-primary/5">
            <h2 className="text-2xl font-bold text-[#1A237E] mb-8">Order Summary</h2>
            
            <div className="space-y-6 mb-8 text-center text-on-surface-variant">
              {cartItems.length === 0 ? "Your cart is empty." : (
                <div className="space-y-6 text-left">
                  {cartItems.map(item => (
                    <div key={`${item.id}:${item.variant_id ?? 'base'}`} className="flex gap-4">
                        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-surface">
                          <SafeProductImage src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
                      </div>
                      <div className="flex-1">
                        <p className="font-bold text-sm text-on-surface">{item.name}</p>
                        <p className="text-xs text-on-surface-variant">Qty: {item.quantity}{item.color ? ` • ${item.color}` : ''}</p>
                        <p className="text-sm font-bold text-primary mt-1">${(item.price * item.quantity).toFixed(2)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mb-6 flex gap-2">
              <input value={couponCode} onChange={event => setCouponCode(event.target.value)} placeholder="Coupon code" className="min-w-0 flex-1 rounded-xl border border-outline-variant/20 px-4 py-3 text-sm" aria-label="Coupon code" />
              <button type="button" onClick={applyCoupon} disabled={!couponCode.trim()} className="rounded-xl bg-primary px-4 py-3 text-sm font-bold text-on-primary disabled:opacity-50">Apply</button>
            </div>
            {couponMessage && <p className={`mb-4 text-sm font-semibold ${coupon ? 'text-secondary' : 'text-red-600'}`}>{couponMessage}</p>}

            <div className="space-y-4 pt-8 border-t border-outline-variant/10">
              <div className="flex justify-between text-on-surface-variant text-sm">
                <span>Subtotal</span>
                <span className="font-bold text-on-surface">${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-on-surface-variant text-sm">
                <span>Shipping</span>
                <span className="font-bold text-secondary">{Number(pricingQuote?.shipping ?? shipping) === 0 ? 'FREE' : `$${Number(pricingQuote?.shipping ?? shipping).toFixed(2)}`}</span>
              </div>
              {coupon && <div className="flex justify-between text-secondary text-sm"><span>Coupon ({coupon.code})</span><span className="font-bold">−${coupon.discount.toFixed(2)}</span></div>}
              {Number(pricingQuote?.promotionDiscount || 0) > 0 && <div className="flex justify-between text-secondary text-sm"><span>Combo and category offers {pricingQuote.appliedPromotions?.length ? `(${pricingQuote.appliedPromotions.filter((name: string) => name !== coupon?.code).join(', ')})` : ''}</span><span className="font-bold">−${Number(pricingQuote.promotionDiscount).toFixed(2)}</span></div>}
              <div className="pt-4 flex justify-between items-end">
                <span className="text-lg font-bold">Total</span>
                <span className="text-2xl font-headline font-bold text-primary">${checkoutTotal.toFixed(2)}</span>
              </div>
              {paymentMethod === 'sepay' && pricingQuote?.amountVnd != null && <div className="rounded-2xl bg-primary/5 p-4 text-sm text-on-surface"><p className="font-bold">Estimated SePay amount: {Number(pricingQuote.amountVnd).toLocaleString('vi-VN')} VND</p><p className="mt-1 text-xs text-on-surface-variant">1 USD ≈ {Number(pricingQuote.exchangeRate).toLocaleString('vi-VN')} VND · Updated {new Date(pricingQuote.exchangeRateAt).toLocaleString('en-US')}. The final amount is fixed when your order is placed.</p></div>}
              {quoteError && <p role="alert" className="text-sm font-semibold text-red-700">{quoteError}</p>}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-3 text-on-surface-variant">
              <ShieldCheck className="w-5 h-5 text-secondary" />
              <p className="text-xs font-medium">Secure SSL Encrypted Checkout</p>
            </div>
            <div className="flex items-center gap-3 text-on-surface-variant">
              <Truck className="w-5 h-5 text-secondary" />
              <p className="text-xs font-medium">Archival-grade protective packaging</p>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
