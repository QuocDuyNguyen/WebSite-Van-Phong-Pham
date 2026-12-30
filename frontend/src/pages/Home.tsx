import { motion } from 'motion/react';
import { ArrowRight, Star } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import SafeProductImage from '../components/SafeProductImage';
const StationeryScene = lazy(() => import('../components/StationeryScene'));
const INTRO_KEY = 'stilo-hero-intro-seen-v16';

export default function Home() {
  const navigate = useNavigate();
  const [introComplete, setIntroComplete] = useState(() => typeof window !== 'undefined' && sessionStorage.getItem(INTRO_KEY) === 'true');
  const [imageRevealed, setImageRevealed] = useState(() => typeof window !== 'undefined' && sessionStorage.getItem(INTRO_KEY) === 'true');
  const [categories, setCategories] = useState<any[]>([]);
  const [essentials, setEssentials] = useState<any[]>([]);
  const [kitOpen, setKitOpen] = useState(false);
  const [hoveredCollection, setHoveredCollection] = useState<string | null>(null);
  const completeIntro = useCallback(() => {
    setImageRevealed(true);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.innerWidth < 1024) {
      setIntroComplete(true);
      return;
    }
    window.setTimeout(() => setIntroComplete(true), 700);
  }, []);

  useEffect(() => {
    if (introComplete) return;
    const timer = window.setTimeout(completeIntro, 15000);
    return () => window.clearTimeout(timer);
  }, [introComplete, completeIntro]);

  useEffect(() => {
    fetch('/api/categories').then(res => res.json()).then(data => setCategories(data));
    fetch('/api/products')
      .then(res => res.json())
      .then(data => {
        const studioTools = Array.isArray(data)
          ? data.filter(product => String(product.category_name || product.category?.name || '').toLowerCase().includes('tools'))
          : [];
        setEssentials(studioTools.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0)).slice(0, 8));
      });
  }, []);

  return (
    <div className="pt-20">
      <section className="relative flex min-h-[620px] items-center overflow-hidden bg-[#FAF9F6] lg:min-h-[650px]">
        <div className={`absolute inset-0 transition-all duration-700 ${imageRevealed ? 'scale-100 opacity-100 blur-0' : 'scale-105 opacity-45 blur-[3px]'}`}>
          <img
            src="https://images.unsplash.com/photo-1456735190827-d1262f71b8a3?auto=format&fit=crop&q=80&w=2000"
            alt="Hero Background"
            className="h-full w-full scale-105 object-cover object-center"
            referrerPolicy="no-referrer"
          />
          <div className={`absolute inset-0 transition-colors duration-700 ${imageRevealed ? 'bg-gradient-to-r from-[#FAF9F6] via-[#FAF9F6]/90 to-[#FAF9F6]/10 lg:via-[#FAF9F6]/75' : 'bg-[#1A237E]/25'}`} />
        </div>

        <Suspense fallback={null}><StationeryScene onComplete={completeIntro} kitOpen={kitOpen} onActivate={() => setKitOpen(open => !open)} onCollectionSelect={(category) => {
          setKitOpen(false);
          navigate(`/shop?category=${encodeURIComponent(category)}`);
        }} onCollectionHover={setHoveredCollection} /></Suspense>
        {introComplete && hoveredCollection && (
          <motion.div role="status" aria-live="polite" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="pointer-events-none absolute right-[10%] top-[28%] z-20 hidden rounded-xl border border-[#D6B46A] bg-[#FAF9F6]/95 px-4 py-2.5 text-[#1A237E] shadow-lg lg:block">
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#B56B4F]">Collection</span>
            <span className="block font-serif text-lg font-semibold">{hoveredCollection}</span>
          </motion.div>
        )}
        {introComplete && (
          <button type="button" onClick={() => setKitOpen(open => !open)} aria-expanded={kitOpen} aria-controls="studio-kit-brief" className="absolute bottom-8 right-5 z-20 hidden rounded-full border border-[#1A237E]/25 bg-[#FAF9F6]/95 px-4 py-2 text-sm font-semibold text-[#1A237E] shadow-sm hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#4D56B0] lg:block lg:right-[15%]">
            {kitOpen ? 'Close the book' : 'Open the book'}
          </button>
        )}
        {kitOpen && (
          <motion.div id="studio-kit-brief" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="absolute right-8 top-12 z-20 hidden max-w-48 rounded-xl border border-[#e1d5ca] bg-[#FAF9F6]/95 px-4 py-3 shadow-md lg:block">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#B56B4F]">A little inspiration</p>
            <p className="mt-1 font-serif text-lg font-semibold text-[#1A237E]">Your studio kit</p>
            <p className="mt-1 text-sm leading-snug text-[#59616A]">Small tools for your next big idea.</p>
          </motion.div>
        )}

        <div className="pointer-events-none relative z-10 mx-auto w-full max-w-7xl px-6 py-20 sm:px-8 lg:py-24">
          <motion.div
            initial={introComplete ? false : { opacity: 0, x: -24 }}
            animate={{ opacity: introComplete ? 1 : 0, x: introComplete ? 0 : -24 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            className="pointer-events-auto max-w-2xl"
          >
            <span className="mb-5 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-secondary">
              <span className="h-px w-8 bg-secondary" /> Premium Stationery
            </span>
            <h1 className="mb-6 text-5xl font-semibold leading-[1.06] text-[#1A237E] sm:text-6xl lg:text-7xl">
              The Art of <br />
              <span className="editorial-gradient inline-block pb-2 pr-3 italic">Thoughtful Writing</span>
            </h1>
            <p className="mb-8 max-w-lg text-lg leading-relaxed text-on-surface-variant sm:text-xl">
              Curating archival-grade tools for the modern studio. Elevate your daily rituals with our handcrafted stationery.
            </p>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <Link to="/shop" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-6 py-3 font-bold text-on-primary shadow-sm transition hover:-translate-y-0.5 hover:bg-primary-dim focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                Shop Stilo <ArrowRight className="h-5 w-5" />
              </Link>
              <Link to="/about" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-secondary bg-secondary px-6 py-3 font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#9F593E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2">
                Our Philosophy
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      <section id="collections" className="scroll-mt-24 border-y border-outline-variant/40 bg-[#FAF9F6] py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-6 sm:px-8">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-secondary">Explore by collection</p>
              <h2 className="text-3xl font-semibold text-[#1A237E] sm:text-4xl">Curated Collections</h2>
              <p className="mt-2 text-on-surface-variant">Explore our specialized studio departments.</p>
            </div>
            <Link to="/shop" className="group inline-flex min-h-11 items-center gap-2 rounded-lg px-3 font-bold text-primary transition hover:bg-secondary-container/70 hover:text-[#71391F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              View All <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <Link
                key={cat.name}
                onClick={() => window.scrollTo({ top: 0, behavior: 'auto' })}
                to={`/shop?category=${encodeURIComponent(cat.name)}`}
                className="group relative block min-h-40 overflow-hidden rounded-2xl border border-outline-variant/50 bg-white shadow-sm transition hover:-translate-y-1 hover:border-secondary/50 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="absolute inset-0 z-0">
                  <SafeProductImage src={cat.image_url} alt={cat.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#1A237E]/85 via-[#1A237E]/55 to-transparent" />
                </div>
                <div className="relative z-10 flex min-h-40 flex-col justify-end p-5 text-white sm:p-6">
                  <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-[#F1C7B4]">{cat.count || 0} Items</p>
                  <div className="flex items-end justify-between gap-3">
                    <h3 className="text-xl font-semibold sm:text-2xl">{cat.name}</h3>
                    <span className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-white transition group-hover:bg-white group-hover:text-secondary" aria-hidden="true">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-surface-container-low py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-6 sm:px-8">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4 sm:mb-12">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-secondary">Made for the workbench</p>
              <h2 className="text-3xl font-semibold text-[#1A237E] sm:text-4xl">Studio Essentials</h2>
              <p className="mt-2 max-w-xl text-on-surface-variant">The foundational tools every creative workspace requires for meaningful output.</p>
            </div>
            <Link to="/shop" className="group inline-flex min-h-11 items-center gap-2 rounded-lg px-3 font-bold text-primary transition hover:bg-white hover:text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              Shop all tools <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {essentials.map((item) => (
              <Link to={`/product/${item.id}`} key={item.id} className="group rounded-2xl border border-outline-variant/40 bg-white p-3 shadow-sm transition hover:-translate-y-1 hover:border-secondary/40 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <div className="relative mb-4 aspect-square overflow-hidden rounded-xl bg-surface-container-low">
                  <SafeProductImage src={item.image_url} alt={item.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  <span className="absolute left-3 top-3 rounded-full bg-secondary px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                    Studio pick
                  </span>
                  <span className="absolute bottom-3 right-3 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full bg-white text-primary opacity-0 shadow-md transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                    <ArrowRight className="h-5 w-5" />
                  </span>
                </div>
                <div className="space-y-2 px-1 pb-1">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-secondary">{item.category_name}</p>
                    <div className="flex items-center gap-1 text-secondary">
                      <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      <span className="text-xs font-bold">{Number(item.rating || 0).toFixed(1)}</span>
                    </div>
                  </div>
                  <h3 className="font-semibold text-on-surface transition-colors group-hover:text-primary">{item.name}</h3>
                  <p className="font-bold text-[#1A237E]">${item.price}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16 sm:px-8 sm:py-20 lg:py-24">
        <div className="relative flex flex-col items-center overflow-hidden rounded-[2rem] bg-[#1A237E] px-6 py-12 text-center sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute inset-0 opacity-10">
            <div className="absolute -left-12 -top-20 h-64 w-64 rounded-full bg-white blur-[90px]" />
            <div className="absolute -bottom-24 -right-12 h-64 w-64 rounded-full bg-primary blur-[90px]" />
          </div>
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="relative z-10 w-full max-w-2xl"
          >
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#F1C7B4]">Notes from the studio</p>
            <h2 className="mb-5 text-3xl font-semibold text-white sm:text-4xl">Join The Atelier Journal</h2>
            <p className="mb-8 text-base leading-relaxed text-white/75 sm:text-lg">
              Receive monthly insights on creative rituals, exclusive early access to archival drops, and studio updates.
            </p>
            <form className="mx-auto flex w-full max-w-xl flex-col gap-3 sm:flex-row">
              <input
                type="email"
                placeholder="Enter your email address"
                className="min-h-12 flex-1 rounded-xl border border-white/25 bg-white/10 px-5 text-white placeholder:text-white/65 focus:outline-none focus:ring-2 focus:ring-white/70"
              />
              <button className="min-h-12 rounded-xl bg-secondary px-7 font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#9F593E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1A237E]">
                Subscribe
              </button>
            </form>
            <p className="mt-5 text-xs text-white/65">By subscribing, you agree to our Privacy Policy and Terms of Service.</p>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
