import { useEffect, useState, type FormEvent } from 'react';
import { authenticatedFetch } from '../services/authenticatedFetch';

type Lot = { id: number; variant_id: number | null; received_at: string; expires_at?: string; unit_cost?: number; remaining_quantity: number; reserved_quantity: number; source?: string };
type Variant = { id: number; color_name: string };

export default function AdminInventoryLots({ productId, variants, onSaved }: { productId: number; variants: Variant[]; onSaved: () => void }) {
  const [lots, setLots] = useState<Lot[]>([]);
  const [variantId, setVariantId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [cost, setCost] = useState('');
  const [expiry, setExpiry] = useState('');
  const [reason, setReason] = useState('');
  const [physical, setPhysical] = useState('');
  const [message, setMessage] = useState('');
  const load = async () => {
    const response = await authenticatedFetch(`/api/admin/products/${productId}/lots`);
    if (response.ok) setLots(await response.json());
  };
  useEffect(() => { void load(); }, [productId]);
  const submit = async (event: FormEvent, count: boolean) => {
    event.preventDefault(); setMessage('');
    const response = await authenticatedFetch(`/api/admin/products/${productId}/lots${count ? '/count' : ''}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(count
        ? { variant_id: variantId ? Number(variantId) : null, physical_quantity: Number(physical), reason }
        : { variant_id: variantId ? Number(variantId) : null, quantity: Number(quantity), unit_cost: cost ? Number(cost) : null, expires_at: expiry ? `${expiry}T00:00:00` : null, reason })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) { setMessage(data.error || data.message || 'Unable to save stock.'); return; }
    setMessage(count ? 'Stock count saved.' : 'Inventory lot received.');
    setQuantity(''); setPhysical(''); setReason(''); await load(); onSaved();
  };
  return <section className="mt-8 border-t border-outline-variant/20 pt-6">
    <h3 className="text-lg font-bold text-primary">Inventory lots</h3>
    <p className="mt-1 text-sm text-on-surface-variant">Available units are assigned to the oldest eligible lot first. Expiring lots are selected by earliest expiry.</p>
    {variants.length > 0 && <label className="mt-4 block text-sm font-semibold">Color<select required value={variantId} onChange={event => setVariantId(event.target.value)} className="ml-3 rounded-xl border px-3 py-2"><option value="">Choose color</option>{variants.map(variant => <option key={variant.id} value={variant.id}>{variant.color_name}</option>)}</select></label>}
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <form onSubmit={event => void submit(event, false)} className="grid gap-3 rounded-2xl bg-surface-container-low p-4">
        <h4 className="font-bold">Receive a lot</h4>
        <div className="grid grid-cols-2 gap-3"><label className="text-xs font-bold">Units<input required min="1" type="number" value={quantity} onChange={event => setQuantity(event.target.value)} className="mt-1 w-full rounded-lg border p-2" /></label><label className="text-xs font-bold">Unit cost ($)<input min="0" step="0.01" type="number" value={cost} onChange={event => setCost(event.target.value)} className="mt-1 w-full rounded-lg border p-2" /></label></div>
        <label className="text-xs font-bold">Expiry date, if applicable<input type="date" value={expiry} onChange={event => setExpiry(event.target.value)} className="mt-1 w-full rounded-lg border p-2" /></label>
        <label className="text-xs font-bold">Reason<input required value={reason} onChange={event => setReason(event.target.value)} className="mt-1 w-full rounded-lg border p-2" /></label>
        <button type="submit" disabled={variants.length > 0 && !variantId} className="rounded-xl bg-primary px-4 py-2 font-bold text-white disabled:opacity-50">Receive stock</button>
      </form>
      <form onSubmit={event => void submit(event, true)} className="grid content-start gap-3 rounded-2xl bg-surface-container-low p-4">
        <h4 className="font-bold">Physical count</h4>
        <label className="text-xs font-bold">Units counted<input required min="0" type="number" value={physical} onChange={event => setPhysical(event.target.value)} className="mt-1 w-full rounded-lg border p-2" /></label>
        <label className="text-xs font-bold">Reason<input required value={reason} onChange={event => setReason(event.target.value)} className="mt-1 w-full rounded-lg border p-2" /></label>
        <button type="submit" disabled={variants.length > 0 && !variantId} className="rounded-xl bg-primary px-4 py-2 font-bold text-white disabled:opacity-50">Save count</button>
      </form>
    </div>
    {message && <p role="status" className="mt-3 text-sm font-semibold">{message}</p>}
    <div className="mt-4 space-y-2">{lots.map(lot => <div key={lot.id} className="flex flex-wrap justify-between gap-2 rounded-xl border p-3 text-sm"><span>Lot #{lot.id} · {variants.find(v => v.id === lot.variant_id)?.color_name || 'Base'} · {new Date(lot.received_at).toLocaleDateString()}</span><span>{lot.remaining_quantity} physical · {lot.reserved_quantity} held{lot.expires_at ? ` · expires ${new Date(lot.expires_at).toLocaleDateString()}` : ''}{lot.unit_cost != null ? ` · $${Number(lot.unit_cost).toFixed(2)} cost` : ''}</span></div>)}</div>
  </section>;
}
