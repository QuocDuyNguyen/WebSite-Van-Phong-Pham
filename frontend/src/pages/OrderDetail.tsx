import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Package, CreditCard } from 'lucide-react';

export default function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadOrder = async () => {
      try {
        const response = await fetch(`/api/orders/${id}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        });
        if (!response.ok) throw new Error('Order not found');
        setOrder(await response.json());
      } catch {
        setError('Không tìm thấy đơn hàng hoặc bạn không có quyền xem đơn này.');
      }
    };
    loadOrder();
  }, [id]);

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
        <h2 className="font-bold text-xl text-[#1A237E] mb-4">Sản phẩm đã đặt</h2>
        <div className="space-y-4">
          {order.items.map((item: any) => <div key={item.id} className="flex items-center gap-4 p-4 rounded-2xl bg-surface-container-low">
            <img src={item.product.image_url} alt={item.product.name} className="w-16 h-16 rounded-xl object-cover" />
            <div className="flex-1"><p className="font-bold">{item.product.name}</p><p className="text-sm text-on-surface-variant">{item.product.category_name} · Số lượng: {item.quantity}</p></div>
            <p className="font-bold text-primary">${(Number(item.unit_price) * item.quantity).toFixed(2)}</p>
          </div>)}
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
