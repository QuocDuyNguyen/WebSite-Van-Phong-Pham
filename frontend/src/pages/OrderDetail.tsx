import { authenticatedFetch } from '../services/authenticatedFetch';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Check, CheckCircle2, Circle, CreditCard, ExternalLink, Info, LoaderCircle, MapPin, Package, Star, Truck } from 'lucide-react';
import SafeProductImage from '../components/SafeProductImage';
import { isUsableTrackingUrl } from '../utils/trackingUrl';

type OrderItem = {
  id: number;
  quantity: number;
  unit_price: number | string;
  color_name?: string;
  product: { id: number; name: string; image_url?: string; category_name?: string };
};

type OrderReview = {
  id: number;
  product_id?: number;
  productId?: number;
  rating: number;
  comment?: string;
  created_at?: string;
  createdAt?: string;
};

const formatDate = (value?: string, withTime = false) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('en-US', withTime
    ? { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { year: 'numeric', month: 'short', day: 'numeric' });
};

export default function OrderDetail() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const [order, setOrder] = useState<any>(null);
  const [reviews, setReviews] = useState<OrderReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [reviewSubmitting, setReviewSubmitting] = useState<number | null>(null);
  const [paymentOpening, setPaymentOpening] = useState(false);
  const [reviewDrafts, setReviewDrafts] = useState<Record<number, { rating: number; comment: string }>>({});

  const loadOrder = useCallback(async (signal?: AbortSignal) => {
    const token = localStorage.getItem('token');
    const [orderResponse, reviewsResponse] = await Promise.all([
      authenticatedFetch(`/api/orders/${id}`, { headers: { Authorization: `Bearer ${token}` }, signal }),
      authenticatedFetch(`/api/reviews/order/${id}`, { headers: { Authorization: `Bearer ${token}` }, signal }).catch(() => null)
    ]);
    if (!orderResponse.ok) throw new Error('We could not load this order. It may not exist or may belong to another account.');
    const orderData = await orderResponse.json();
    setOrder(orderData);
    if (reviewsResponse?.ok) {
      const reviewData = await reviewsResponse.json();
      setReviews(Array.isArray(reviewData) ? reviewData : []);
    }
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    loadOrder(controller.signal)
      .catch(requestError => {
        if (requestError.name !== 'AbortError') setError(requestError.message || 'We could not load this order.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [loadOrder]);

  const confirmReceived = async () => {
    setReceiptLoading(true);
    setActionError('');
    try {
      const response = await authenticatedFetch(`/api/orders/${id}/confirm-received`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || data.message || 'Unable to confirm receipt.');
      await loadOrder();
    } catch (requestError: any) {
      setActionError(requestError.message || 'Unable to confirm receipt.');
    } finally {
      setReceiptLoading(false);
    }
  };

  const resumePayment = async () => {
    setPaymentOpening(true);
    setActionError('');
    try {
      const response = await authenticatedFetch(`/api/payment/sepay/orders/${id}/checkout`, { method: 'POST' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || payload.error || 'Unable to open payment.');
      if (payload.action !== 'https://pay-sandbox.sepay.vn/v1/checkout/init') throw new Error('Invalid checkout destination.');
      const form = document.createElement('form'); form.method = 'POST'; form.action = payload.action;
      for (const [name, value] of Object.entries(payload.fields)) { const input = document.createElement('input'); input.type = 'hidden'; input.name = name; input.value = String(value); form.appendChild(input); }
      document.body.appendChild(form); form.submit();
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : 'Unable to open payment.'); setPaymentOpening(false); }
  };

  const submitReview = async (productId: number) => {
    const draft = reviewDrafts[productId] || { rating: 0, comment: '' };
    if (draft.rating < 1 || draft.rating > 5) {
      setActionError('Choose a rating from 1 to 5 stars before submitting.');
      return;
    }
    setReviewSubmitting(productId);
    setActionError('');
    try {
      const response = await authenticatedFetch(`/api/reviews/order/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ product_id: productId, rating: draft.rating, comment: draft.comment })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || data.message || 'Unable to submit your review.');
      const normalizedReview = {
        ...data,
        product_id: data.product_id ?? data.productId ?? productId,
        created_at: data.created_at ?? data.createdAt
      };
      setReviews(current => [normalizedReview, ...current.filter(review => (review.product_id ?? review.productId) !== productId)]);
    } catch (requestError: any) {
      setActionError(requestError.message || 'Unable to submit your review.');
    } finally {
      setReviewSubmitting(null);
    }
  };

  const orderItems: OrderItem[] = order?.items || [];
  const financials = useMemo(() => {
    if (!order) return { subtotal: 0, discount: 0, shipping: 0, total: 0 };
    const subtotal = orderItems.reduce((sum, item) => sum + Number(item.unit_price) * Number(item.quantity), 0);
    const discount = Number(order.discount_amount || 0);
    const total = Number(order.total_amount || 0);
    const shipping = Math.max(0, total - subtotal + discount);
    return { subtotal, discount, shipping, total };
  }, [order, orderItems]);

  const status = String(order?.status || '').toLowerCase();
  const received = Boolean(order?.customer_received_at);
  const statusHistory = order?.status_history || [];
  const timeline = [
    { label: 'Order placed', statuses: ['pending'] },
    { label: 'Processing', statuses: ['paid'] },
    { label: 'Shipped', statuses: ['shipped'] },
    { label: received ? 'Received' : 'Delivered', statuses: ['delivered', 'received'] }
  ];
  const rankByStatus: Record<string, number> = { pending: 0, paid: 1, shipped: 2, delivered: 3 };
  const currentRank = status === 'cancelled' ? -1 : rankByStatus[status] ?? 0;

  if (loading) {
    return <div className="mx-auto flex min-h-[55vh] max-w-7xl items-center justify-center px-6 pt-28 text-on-surface-variant"><LoaderCircle className="mr-3 h-5 w-5 animate-spin" />Loading order details…</div>;
  }

  if (error || !order) {
    return <div className="mx-auto max-w-3xl px-6 pb-24 pt-32 text-center"><p role="alert" className="font-semibold text-red-700">{error || 'We could not load this order.'}</p><Link to="/profile" className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 font-bold text-on-primary"><ArrowLeft className="h-4 w-4" />Back to orders</Link></div>;
  }

  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-20 pt-24 sm:px-6 lg:px-9">
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-2 text-xs font-semibold text-on-surface-variant sm:text-sm">
        <Link to="/profile" className="hover:text-primary">Account</Link><span aria-hidden="true">›</span><Link to="/profile" className="hover:text-primary">Orders</Link><span aria-hidden="true">›</span><span className="text-on-surface">Order #{order.id}</span>
      </nav>

      <header className="relative isolate mb-7 overflow-hidden rounded-[1.75rem] bg-[#f7f1eb]">
        <img src="/images/order-stationery-banner.png" alt="Indigo notebook and fountain pen" className="absolute inset-0 -z-10 h-full w-full object-cover object-center" />
        <div className="min-h-[160px] px-6 py-7 sm:min-h-[180px] sm:px-9 sm:py-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Your purchase</p>
          <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight text-[#1a1c54] sm:text-5xl">Order Details</h1>
          <p className="mt-2 max-w-xl text-sm text-[#3f4059] sm:text-base">Your order, delivery progress, and product reviews in one place.</p>
        </div>
      </header>

      <div className="grid min-w-0 gap-7 lg:grid-cols-[minmax(0,1fr)_22rem] xl:gap-9">
        <main className="min-w-0 space-y-6">
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-outline-variant/20 bg-white px-5 py-5 shadow-sm sm:px-7">
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#1a1c54]">Order #{order.id}</h2>
              <p className="mt-1 flex items-center gap-2 text-sm text-on-surface-variant"><CalendarDays className="h-4 w-4" />Placed {formatDate(order.created_at)}</p>
            </div>
            <span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold capitalize ${status === 'cancelled' ? 'bg-red-50 text-red-700' : status === 'delivered' ? 'bg-emerald-50 text-emerald-800' : 'bg-primary/10 text-primary'}`}>
              {status === 'delivered' ? <Truck className="h-4 w-4" /> : status === 'cancelled' ? <Info className="h-4 w-4" /> : <Package className="h-4 w-4" />}{status}
            </span>
          </section>

          {status === 'delivered' && !received && (
            <section className="flex flex-col gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
              <div><h2 className="font-bold text-emerald-950">Has your order arrived?</h2><p className="mt-1 text-sm text-emerald-800">Confirm receipt to unlock a review for each product in this order.</p></div>
              <button type="button" onClick={confirmReceived} disabled={receiptLoading} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-emerald-800 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-900 disabled:cursor-wait disabled:opacity-60">
                {receiptLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}{receiptLoading ? 'Confirming…' : 'Confirm receipt'}
              </button>
            </section>
          )}
          {received && <div role="status" className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-semibold text-emerald-900"><CheckCircle2 className="h-5 w-5 shrink-0" />Receipt confirmed on {formatDate(order.customer_received_at)}. You can review products from this order.</div>}
          {order.payment_method === 'sepay' && status === 'pending' && searchParams.get('payment') === 'ready' && <div role="status" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-primary/5 px-5 py-5"><div><p className="font-bold text-[#1a1c54]">Order reserved · payment pending</p><p className="mt-1 text-sm text-on-surface-variant">Pay {Number(order.amount_vnd).toLocaleString('vi-VN')} VND through SePay sandbox before the reservation expires.</p></div><button type="button" onClick={resumePayment} disabled={paymentOpening} className="rounded-full bg-primary px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{paymentOpening ? 'Opening SePay…' : 'Pay with SePay'}</button></div>}
          {order.payment_method === 'sepay' && searchParams.get('payment') === 'success' && order.payment_status !== 'paid' && <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">SePay returned you to Stilo. Payment is still awaiting confirmation from SePay; refresh this page to check its status.</div>}
          {order.payment_method === 'sepay' && searchParams.get('payment') === 'cancel' && <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">Payment was not completed. Your reserved order can be paid before the hold expires.</div>}
          {order.payment_method === 'sepay' && searchParams.get('payment') === 'error' && <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900">SePay could not complete the payment. You can retry while the reservation is active.</div>}
          {status === 'cancelled' && <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-800">This order was cancelled. Reviews are not available for cancelled orders.</div>}
          {actionError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{actionError}</p>}

          <section className="rounded-2xl border border-outline-variant/20 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-2xl font-bold text-[#1a1c54]">Delivery progress</h2>
              {order.tracking_number && isUsableTrackingUrl(order.tracking_url) && <a href={order.tracking_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-bold text-primary hover:underline">Track package <ExternalLink className="h-3.5 w-3.5" /></a>}
            </div>
            {status === 'cancelled' ? (
              <div className="mt-5 flex items-center gap-3 rounded-xl bg-red-50 p-4 text-red-800"><Info className="h-5 w-5" /><span className="font-semibold">Order cancelled</span></div>
            ) : (
              <ol className="mt-7 grid grid-cols-4">
                {timeline.map((step, index) => {
                  const complete = currentRank >= index;
                  const preferredStatuses = index === 3 && received ? ['received', 'delivered'] : step.statuses;
                  const event = preferredStatuses.map(value => statusHistory.find((entry: any) => String(entry.status).toLowerCase() === value)).find(Boolean);
                  return <li key={step.label} className="relative min-w-0 text-center">
                    {index > 0 && <span aria-hidden="true" className={`absolute right-1/2 top-3 h-0.5 w-full -translate-y-1/2 ${complete ? 'bg-primary' : 'bg-outline-variant/40'}`} />}
                    <span className={`relative mx-auto flex h-7 w-7 items-center justify-center rounded-full ${complete ? 'bg-primary text-white' : 'border-2 border-outline-variant/50 bg-white text-on-surface-variant'}`}>
                      {complete ? <Check className="h-4 w-4" /> : <Circle className="h-3 w-3" />}
                    </span>
                    <span className={`mt-2 block px-0.5 text-[10px] font-bold sm:text-xs ${complete ? 'text-[#1a1c54]' : 'text-on-surface-variant'}`}>{step.label}</span>
                    <span className="mt-1 block px-0.5 text-[9px] text-on-surface-variant sm:text-[11px]">{event?.created_at ? formatDate(event.created_at) : complete && index === 0 ? formatDate(order.created_at) : ''}</span>
                  </li>;
                })}
              </ol>
            )}
            {order.tracking_number && <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-outline-variant/20 pt-4 text-sm"><Truck className="h-5 w-5 text-primary" /><span className="font-bold text-on-surface">Tracking</span><span className="text-on-surface-variant">{order.tracking_carrier || 'Carrier pending'}</span><span className="break-all font-semibold text-on-surface">{order.tracking_number}</span>{isUsableTrackingUrl(order.tracking_url) ? <a href={order.tracking_url} target="_blank" rel="noreferrer" aria-label="Open carrier tracking page" className="inline-flex items-center gap-1 font-bold text-primary hover:underline">Track package <ExternalLink className="h-3.5 w-3.5" /></a> : order.tracking_url && <span className="text-on-surface-variant">Tracking link unavailable</span>}</div>}
          </section>

          <section className="rounded-2xl border border-outline-variant/20 bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-1">
              <h2 className="font-serif text-2xl font-bold text-[#1a1c54]">Purchased items</h2>
              {received && <span className="inline-flex items-center gap-2 rounded-full bg-surface-container-low px-3 py-2 text-xs font-semibold text-on-surface-variant"><Info className="h-4 w-4 shrink-0" />One review per purchased product</span>}
            </div>
            <div className="space-y-4">
              {orderItems.map(item => {
                const productId = item.product.id;
                const existingReview = reviews.find(review => Number(review.product_id ?? review.productId) === productId);
                const draft = reviewDrafts[productId] || { rating: 0, comment: '' };
                return <article key={item.id} className="rounded-2xl border border-outline-variant/15 bg-[#fdfcfa] p-4 sm:p-5">
                  <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
                    <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-surface-container-low sm:h-36 sm:w-36">
                      <SafeProductImage src={item.product.image_url} alt={item.product.name} className="h-full w-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0"><h3 className="font-serif text-xl font-bold text-[#1a1c54]">{item.product.name}</h3><p className="mt-1 text-sm text-on-surface-variant">{item.product.category_name || 'Stilo collection'}{item.color_name ? ` · ${item.color_name}` : ''} · Qty {item.quantity}</p></div>
                        <p className="shrink-0 font-bold text-[#1a1c54]">${(Number(item.unit_price) * Number(item.quantity)).toFixed(2)}</p>
                      </div>

                      {existingReview ? (
                        <div className="mt-4 rounded-xl border border-emerald-200 bg-white p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2"><span className="inline-flex items-center gap-2 text-sm font-bold text-emerald-800"><CheckCircle2 className="h-4 w-4" />Review submitted</span><span className="text-xs text-on-surface-variant">{formatDate(existingReview.created_at ?? existingReview.createdAt)}</span></div>
                          <div className="mt-2 flex items-center gap-1 text-amber-600" aria-label={`${existingReview.rating} out of 5 stars`}>{Array.from({ length: 5 }, (_, index) => <Star key={index} className={`h-4 w-4 ${index < existingReview.rating ? 'fill-current' : 'text-outline-variant'}`} />)}<span className="ml-2 text-sm font-bold text-on-surface">{existingReview.rating}/5</span></div>
                          {existingReview.comment && <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-on-surface-variant">{existingReview.comment}</p>}
                        </div>
                      ) : received && status !== 'cancelled' ? (
                        <form className="mt-4 rounded-xl border border-outline-variant/15 bg-white p-4 sm:p-5" onSubmit={event => { event.preventDefault(); void submitReview(productId); }}>
                          <div><h4 className="font-bold text-[#1a1c54]">Write a review</h4><p className="mt-1 text-sm text-on-surface-variant">Share your thoughts about this product.</p></div>
                          <fieldset className="mt-3">
                            <legend className="sr-only">Choose a rating from one to five stars</legend>
                            <div className="flex flex-wrap items-center gap-1" role="radiogroup" aria-label={`Rating for ${item.product.name}`}>
                              {[1, 2, 3, 4, 5].map(value => <button key={value} type="button" role="radio" aria-checked={draft.rating === value} aria-label={`${value} star${value === 1 ? '' : 's'}`} onClick={() => setReviewDrafts(current => ({ ...current, [productId]: { ...draft, rating: value } }))} className="rounded p-1 text-amber-600 transition hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><Star className={`h-6 w-6 ${value <= draft.rating ? 'fill-current' : ''}`} /></button>)}
                              <span className="ml-2 text-xs text-on-surface-variant">{draft.rating > 0 ? `${draft.rating} of 5` : 'Select a rating (1–5 stars)'}</span>
                            </div>
                          </fieldset>
                          <label className="mt-3 block"><span className="sr-only">Your review comment</span><textarea value={draft.comment} onChange={event => setReviewDrafts(current => ({ ...current, [productId]: { ...draft, comment: event.target.value } }))} maxLength={2000} rows={3} placeholder="What did you think? Share your experience with this product…" className="w-full resize-y rounded-xl border border-outline-variant/25 px-3 py-3 text-sm leading-relaxed text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:ring-2 focus:ring-primary/25" /></label>
                          <div className="mt-3 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between"><span className="text-xs text-on-surface-variant">{draft.comment.length}/2000 characters · Comment optional</span><button type="submit" disabled={draft.rating < 1 || reviewSubmitting === productId} className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-on-primary transition hover:bg-primary-dim disabled:cursor-not-allowed disabled:opacity-50">{reviewSubmitting === productId && <LoaderCircle className="h-4 w-4 animate-spin" />}{reviewSubmitting === productId ? 'Submitting…' : 'Submit review'}</button></div>
                        </form>
                      ) : status === 'delivered' ? (
                        <div className="mt-4 flex items-center gap-2 rounded-xl bg-surface-container-low px-4 py-3 text-sm text-on-surface-variant"><Info className="h-4 w-4 shrink-0" />Confirm receipt above to write your review.</div>
                      ) : null}
                    </div>
                  </div>
                </article>;
              })}
              {orderItems.length === 0 && <p className="rounded-xl bg-surface-container-low p-6 text-center text-on-surface-variant">No purchased items were found for this order.</p>}
            </div>
          </section>
        </main>

        <aside className="min-w-0 space-y-5 lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-2xl border border-outline-variant/20 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="font-serif text-2xl font-bold text-[#1a1c54]">Order summary</h2>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-3 text-on-surface-variant"><dt>Subtotal ({orderItems.length} {orderItems.length === 1 ? 'item' : 'items'})</dt><dd className="font-semibold text-on-surface">${financials.subtotal.toFixed(2)}</dd></div>
              {financials.discount > 0 && <div className="flex justify-between gap-3 text-on-surface-variant"><dt>{order.coupon_code ? `Discount · ${order.coupon_code}` : 'Discount'}</dt><dd className="font-semibold text-emerald-700">−${financials.discount.toFixed(2)}</dd></div>}
              <div className="flex justify-between gap-3 text-on-surface-variant"><dt>Shipping</dt><dd className={`font-semibold ${financials.shipping === 0 ? 'text-emerald-700' : 'text-on-surface'}`}>{financials.shipping === 0 ? 'FREE' : `$${financials.shipping.toFixed(2)}`}</dd></div>
              <div className="flex justify-between gap-3 border-t border-outline-variant/20 pt-4 text-lg font-bold text-[#1a1c54]"><dt>Total</dt><dd>${financials.total.toFixed(2)}</dd></div>
            </dl>
          </section>

          <section className="rounded-2xl border border-outline-variant/20 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="font-serif text-2xl font-bold text-[#1a1c54]">Delivery details</h2>
            <div className="mt-5 space-y-5 text-sm">
              <div className="flex gap-3"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div className="min-w-0"><p className="font-bold text-on-surface">Shipping address</p><p className="mt-1 whitespace-pre-wrap break-words leading-relaxed text-on-surface-variant">{order.shipping_address || 'No address provided'}</p></div></div>
              <div className="flex gap-3"><CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div><p className="font-bold text-on-surface">{received ? 'Received on' : status === 'delivered' ? 'Delivered' : 'Order date'}</p><p className="mt-1 text-on-surface-variant">{formatDate(received ? order.customer_received_at : order.created_at)}</p></div></div>
              <div className="flex gap-3"><CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div className="min-w-0"><p className="font-bold text-on-surface">Payment method</p><p className="mt-1 break-words text-on-surface-variant">{order.payment_method || 'Not provided'}</p></div></div>
              {order.payment_method === 'sepay' && <div><p className="font-semibold">Payment: {order.payment_status}</p>{order.amount_vnd != null && <p className="mt-1">Amount: {Number(order.amount_vnd).toLocaleString('vi-VN')} VND</p>}{order.exchange_rate != null && <p className="mt-1 text-xs text-on-surface-variant">Locked rate: 1 USD = {Number(order.exchange_rate).toLocaleString('vi-VN')} VND</p>}{status === 'pending' && searchParams.get('payment') !== 'ready' && <button type="button" onClick={resumePayment} disabled={paymentOpening} className="mt-3 rounded-xl bg-primary px-4 py-2 font-bold text-white disabled:opacity-50">{paymentOpening ? 'Opening SePay…' : 'Continue payment'}</button>}</div>}
              {order.tracking_carrier && <div className="flex gap-3"><Truck className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div className="min-w-0"><p className="font-bold text-on-surface">Carrier</p><p className="mt-1 break-words text-on-surface-variant">{order.tracking_carrier}</p>{order.tracking_number && <p className="mt-1 break-all text-on-surface-variant">{order.tracking_number}</p>}</div></div>}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
