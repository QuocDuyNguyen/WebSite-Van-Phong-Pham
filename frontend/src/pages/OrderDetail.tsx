import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Package, CreditCard, Star, CheckCircle2, LoaderCircle, Truck, ExternalLink } from 'lucide-react';

export default function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [reviewSubmitting, setReviewSubmitting] = useState<number | null>(null);
  const [reviewError, setReviewError] = useState('');
  const [reviewDrafts, setReviewDrafts] = useState<Record<number, { rating: number; comment: string }>>({});

  useEffect(() => {
    const loadOrder = async () => {
      try {
        const response = await fetch(`/api/orders/${id}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        });
        if (!response.ok) throw new Error('Order not found');
        setOrder(await response.json());
        const reviewResponse = await fetch(`/api/reviews/order/${id}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        });
        if (reviewResponse.ok) setReviews(await reviewResponse.json());
      } catch {
        setError('Không tìm thấy đơn hàng hoặc bạn không có quyền xem đơn này.');
      }
    };
    loadOrder();
  }, [id]);

  const confirmReceived = async () => {
    setReceiptLoading(true);
    setReviewError('');
    try {
      const response = await fetch(`/api/orders/${id}/confirm-received`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Unable to confirm receipt.');
      setOrder((current: any) => ({ ...current, customer_received_at: data.customer_received_at }));
    } catch (requestError: any) {
      setReviewError(requestError.message || 'Unable to confirm receipt.');
    } finally {
      setReceiptLoading(false);
    }
  };

  const submitReview = async (productId: number) => {
    const draft = reviewDrafts[productId] || { rating: 5, comment: '' };
    setReviewSubmitting(productId);
    setReviewError('');
    try {
      const response = await fetch(`/api/reviews/order/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` },
        body: JSON.stringify({ product_id: productId, rating: draft.rating, comment: draft.comment })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Unable to submit your review.');
      setReviews((current: any[]) => [data, ...current]);
    } catch (requestError: any) {
      setReviewError(requestError.message || 'Unable to submit your review.');
    } finally {
      setReviewSubmitting(null);
    }
  };

  if (error) return <div className="pt-32 pb-24 max-w-4xl mx-auto px-8 text-center"><p className="text-red-600 font-bold">{error}</p><Link to="/profile" className="inline-block mt-6 text-primary font-bold">Quay lại đơn hàng</Link></div>;
  if (!order) return <div className="pt-32 pb-24 text-center font-bold text-on-surface-variant">Đang tải chi tiết đơn hàng...</div>;

  return (
    <div className="pt-32 pb-24 max-w-4xl mx-auto px-8">
      <Link to="/profile" className="inline-flex items-center gap-2 text-sm font-bold text-primary mb-8"><ArrowLeft className="w-4 h-4" /> Quay lại đơn hàng</Link>
      <div className="bg-white rounded-3xl border border-outline-variant/10 p-6 md:p-10 shadow-lg shadow-primary/5">
        <div className="flex flex-wrap justify-between gap-4 border-b border-outline-variant/10 pb-6 mb-6">
          <div><p className="text-sm text-on-surface-variant">Mã đơn hàng</p><h1 className="text-3xl font-bold text-[#1A237E]">#{order.id}</h1><p className="mt-1 text-sm text-on-surface-variant">{new Date(order.created_at).toLocaleString('vi-VN')}</p></div>
          <span className="h-fit px-4 py-2 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-widest">{order.status}</span>
        </div>
        {order.status === 'delivered' && !order.customer_received_at && <div className="mb-8 rounded-2xl border border-emerald-200 bg-emerald-50 p-5"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="font-bold text-emerald-950">Has your order arrived?</p><p className="mt-1 text-sm text-emerald-800">Confirm receipt to unlock product reviews.</p></div><button type="button" onClick={confirmReceived} disabled={receiptLoading} className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60">{receiptLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}{receiptLoading ? 'Confirming…' : 'Confirm receipt'}</button></div></div>}
        {order.customer_received_at && <div className="mb-8 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-semibold text-emerald-900"><CheckCircle2 className="h-5 w-5" /> Receipt confirmed · You can review the products below.</div>}
        {reviewError && <div role="alert" className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{reviewError}</div>}
        {order.tracking_number && <section className="mb-8 rounded-2xl border border-primary/10 bg-primary/5 p-5"><div className="flex items-start gap-3"><Truck className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div className="min-w-0 flex-1"><h2 className="font-bold text-xl text-[#1A237E]">Shipment tracking</h2><p className="mt-2 text-sm text-on-surface-variant">Carrier: <span className="font-semibold text-on-surface">{order.tracking_carrier}</span></p><p className="mt-1 break-all text-sm text-on-surface-variant">Tracking number: <span className="font-semibold text-on-surface">{order.tracking_number}</span></p>{/^https?:\/\//i.test(order.tracking_url || '') && <a href={order.tracking_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary-dim">Track shipment <ExternalLink className="h-4 w-4" /></a>}</div></div></section>}
        <section className="mb-8 rounded-2xl border border-outline-variant/10 bg-surface-container-low p-5">
          <h2 className="font-bold text-xl text-[#1A237E]">Order tracking</h2>
          <div className="mt-5 space-y-4">{(order.status_history || []).length > 0 ? order.status_history.map((event: any, index: number) => {
            const label = event.status === 'received' ? 'Receipt confirmed' : `${event.status.charAt(0).toUpperCase()}${event.status.slice(1)}`;
            const isFinal = ['delivered', 'received'].includes(event.status);
            const isCancelled = event.status === 'cancelled';
            return <div key={`${event.status}-${event.created_at}-${index}`} className="flex gap-3"><div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${isCancelled ? 'bg-red-100 text-red-700' : isFinal ? 'bg-emerald-100 text-emerald-700' : 'bg-primary/10 text-primary'}`}>{isFinal ? <CheckCircle2 className="h-4 w-4" /> : <Package className="h-4 w-4" />}</div><div className="min-w-0 flex-1 border-b border-outline-variant/10 pb-4 last:border-0"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold text-on-surface">{label}</p><time className="text-xs text-on-surface-variant">{event.created_at ? new Date(event.created_at).toLocaleString('en-US') : ''}</time></div>{event.note && <p className="mt-1 text-sm text-on-surface-variant">{event.note}</p>}</div></div>;
          }) : <div className="flex gap-3"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Package className="h-4 w-4" /></div><div><p className="font-bold text-on-surface">{order.status.charAt(0).toUpperCase() + order.status.slice(1)}</p><p className="mt-1 text-xs text-on-surface-variant">Order placed · {new Date(order.created_at).toLocaleString('en-US')}</p></div></div>}</div>
        </section>
        <h2 className="font-bold text-xl text-[#1A237E] mb-4">Sản phẩm đã đặt</h2>
        <div className="space-y-4">
          {order.items.map((item: any) => {
            const productId = item.product.id;
            const existingReview = reviews.find((review: any) => review.product_id === productId);
            const draft = reviewDrafts[productId] || { rating: 5, comment: '' };
            return <div key={item.id} className="rounded-2xl bg-surface-container-low p-4">
              <div className="flex items-center gap-4">
                <img src={item.product.image_url} alt={item.product.name} className="h-16 w-16 rounded-xl object-cover" />
                <div className="min-w-0 flex-1"><p className="font-bold">{item.product.name}</p><p className="text-sm text-on-surface-variant">{item.product.category_name} · Quantity: {item.quantity}</p></div>
                <p className="font-bold text-primary">${(Number(item.unit_price) * item.quantity).toFixed(2)}</p>
              </div>
              {existingReview ? <div className="mt-4 rounded-xl border border-amber-200 bg-white p-4"><div className="flex items-center gap-1 text-amber-600">{Array.from({ length: existingReview.rating }, (_, index) => <Star key={index} className="h-4 w-4 fill-current" />)}<span className="ml-2 text-sm font-bold text-on-surface">Your review</span></div>{existingReview.comment && <p className="mt-2 text-sm text-on-surface-variant">{existingReview.comment}</p>}</div> : order.customer_received_at ? <div className="mt-4 rounded-xl border border-outline-variant/10 bg-white p-4"><p className="text-sm font-bold text-[#1A237E]">Rate this product</p><div className="mt-2 flex gap-1" role="radiogroup" aria-label={`Rating for ${item.product.name}`}>{[1, 2, 3, 4, 5].map(value => <button key={value} type="button" onClick={() => setReviewDrafts(current => ({ ...current, [productId]: { ...draft, rating: value } }))} aria-label={`${value} star${value === 1 ? '' : 's'}`} className="rounded p-1 text-amber-500"><Star className={`h-5 w-5 ${value <= draft.rating ? 'fill-current' : ''}`} /></button>)}</div><textarea value={draft.comment} onChange={event => setReviewDrafts(current => ({ ...current, [productId]: { ...draft, comment: event.target.value } }))} maxLength={2000} rows={3} placeholder="Share what you think (optional)" className="mt-3 w-full resize-y rounded-xl border border-outline-variant/20 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" /><div className="mt-3 flex items-center justify-between gap-3"><span className="text-xs text-on-surface-variant">{draft.comment.length}/2000</span><button type="button" onClick={() => submitReview(productId)} disabled={reviewSubmitting === productId} className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-on-primary hover:bg-primary-dim disabled:opacity-60">{reviewSubmitting === productId ? 'Submitting…' : 'Submit review'}</button></div></div> : null}
            </div>;
          })}
        </div>
        <div className="mt-8 grid md:grid-cols-2 gap-6 text-sm">
          <div className="flex gap-3"><MapPin className="w-5 h-5 text-primary shrink-0" /><div><p className="font-bold">Địa chỉ giao hàng</p><p className="text-on-surface-variant mt-1">{order.shipping_address}</p></div></div>
          <div className="flex gap-3"><CreditCard className="w-5 h-5 text-primary shrink-0" /><div><p className="font-bold">Thanh toán</p><p className="text-on-surface-variant mt-1">{order.payment_method || 'Chưa cập nhật'}</p></div></div>
        </div>
        <div className="mt-8 pt-6 border-t border-outline-variant/10 flex justify-between items-center"><span className="flex items-center gap-2 font-bold"><Package className="w-5 h-5 text-primary" /> Tổng cộng</span><span className="text-3xl font-bold text-primary">${Number(order.total_amount).toFixed(2)}</span></div>
      </div>
    </div>
  );
}
