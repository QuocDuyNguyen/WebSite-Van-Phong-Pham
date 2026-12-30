import { useEffect, useState, type FormEvent } from 'react';
import { authenticatedFetch } from '../services/authenticatedFetch';

type Variant = { id: number; color_name: string; color_hex?: string; image_url?: string; stock_quantity: number; active: boolean };

export default function AdminProductVariants({ productId, productStock, onSaved }: { productId: number; productStock: number; onSaved: () => void }) {
  const [variants, setVariants] = useState<Variant[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ color_name: '', color_hex: '#1a237e', image_url: '', stock_quantity: '0', active: true, reason: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const response = await authenticatedFetch(`/api/admin/products/${productId}/variants`);
    if (response.ok) setVariants(await response.json());
  };
  useEffect(() => { void load(); }, [productId]);

  const startNew = () => {
    setEditingId(null);
    setForm({ color_name: '', color_hex: '#1a237e', image_url: '', stock_quantity: variants.length ? '0' : String(productStock), active: true, reason: '' });
    setError('');
  };
  const edit = (variant: Variant) => {
    setEditingId(variant.id);
    setForm({ color_name: variant.color_name, color_hex: variant.color_hex || '#1a237e', image_url: variant.image_url || '', stock_quantity: String(variant.stock_quantity), active: variant.active, reason: '' });
    setError('');
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const response = await authenticatedFetch(`/api/admin/products/${productId}/variants${editingId ? `/${editingId}` : ''}`, {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, stock_quantity: Number(form.stock_quantity), image_url: form.image_url.trim() || null })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || data.message || 'Unable to save color.');
      await load();
      onSaved();
      if (!editingId) setForm({ color_name: '', color_hex: '#1a237e', image_url: '', stock_quantity: '0', active: true, reason: '' });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save color.'); }
    finally { setSaving(false); }
  };

  return <section className="mt-8 border-t border-outline-variant/20 pt-6">
    <div className="mb-4 flex items-center justify-between gap-3"><div><h3 className="text-lg font-bold text-primary">Product colors</h3><p className="text-sm text-on-surface-variant">Each color has its own image and stock. Total stock is calculated from the colors.</p></div><button type="button" onClick={startNew} className="rounded-xl border border-primary/20 px-3 py-2 text-sm font-bold text-primary">New color</button></div>
    {variants.length > 0 && <div className="mb-5 flex flex-wrap gap-2">{variants.map(variant => <button type="button" key={variant.id} onClick={() => edit(variant)} className="flex items-center gap-2 rounded-xl border border-outline-variant/20 px-3 py-2 text-sm"><span className="h-4 w-4 rounded-full border border-black/10" style={{ backgroundColor: variant.color_hex || '#ddd' }} />{variant.color_name} · {variant.stock_quantity} units{!variant.active && ' · Hidden'}</button>)}</div>}
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      <label className="text-xs font-bold uppercase text-primary">Color name<input required maxLength={80} value={form.color_name} onChange={event => setForm({ ...form, color_name: event.target.value })} className="mt-1 w-full rounded-xl border border-outline-variant/20 px-3 py-2.5 text-sm normal-case" placeholder="e.g. Indigo" /></label>
      <label className="text-xs font-bold uppercase text-primary">Color sample<input type="color" value={form.color_hex} onChange={event => setForm({ ...form, color_hex: event.target.value })} className="mt-1 h-11 w-full rounded-xl border border-outline-variant/20 bg-white p-1" /></label>
      <label className="text-xs font-bold uppercase text-primary">Color stock<input required type="number" min={0} value={form.stock_quantity} onChange={event => setForm({ ...form, stock_quantity: event.target.value })} className="mt-1 w-full rounded-xl border border-outline-variant/20 px-3 py-2.5 text-sm" /></label>
      <label className="text-xs font-bold uppercase text-primary">Image URL<input type="url" maxLength={500} value={form.image_url} onChange={event => setForm({ ...form, image_url: event.target.value })} className="mt-1 w-full rounded-xl border border-outline-variant/20 px-3 py-2.5 text-sm normal-case" placeholder="Optional; uses product image if empty" /></label>
      <label className="text-xs font-bold uppercase text-primary sm:col-span-2">Stock change reason<input value={form.reason} onChange={event => setForm({ ...form, reason: event.target.value })} className="mt-1 w-full rounded-xl border border-outline-variant/20 px-3 py-2.5 text-sm normal-case" placeholder="Required when adding or changing units" /></label>
      <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2"><input type="checkbox" checked={form.active} onChange={event => setForm({ ...form, active: event.target.checked })} /> Available to customers</label>
      {error && <p role="alert" className="text-sm font-semibold text-red-600 sm:col-span-2">{error}</p>}
      <button type="submit" disabled={saving} className="rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2">{saving ? 'Saving…' : editingId ? 'Save color' : 'Add color'}</button>
    </form>
  </section>;
}
