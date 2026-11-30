import { ArrowRight, Clock, MapPin, ShieldCheck, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { StoreMap } from '../components/StoreMap';
import { NomzyVisual } from '../components/NomzyVisual';
import { useStore } from '../context/StoreContext';
import { computePhnomPenhStoreStatus, formatTime12h, formatUsd } from '../utils/storeHours';

interface HomePageProps {
  mapsQuotaExceeded?: boolean;
}

export function HomePage({ mapsQuotaExceeded = false }: HomePageProps) {
  const { categories, products, storeSettings, loadingCatalog, setIsCartOpen } = useStore();
  const navigate = useNavigate();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const bestSellers = products.filter((p) => p.featured).slice(0, 6);
  const signatureDrinks = products.filter((p) => p.isSignatureDrink);
  const storeStatus = computePhnomPenhStoreStatus(storeSettings?.openingHoursJson, now);

  return (
    <div>
      {/* A. Hero Section */}
      <section className="pt-8 pb-14 md:pt-12 md:pb-20 border-b border-[#EAE4DA]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between py-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B] mb-4">
                  NOMZY Café &amp; Kitchen · Phnom Penh
                </p>
                <h1
                  className="font-display font-bold text-[#252525] tracking-tight leading-[1.06] text-balance"
                  style={{ fontSize: 'clamp(2.35rem, 4.2vw, 3.75rem)' }}
                >
                  Good Food. Better Moments.
                </h1>
                <p className="mt-5 text-base text-[#77716A] leading-relaxed max-w-[44ch]">
                  Discover your favorites, enjoy handcrafted drinks, and experience something
                  delicious with NOMZY.
                </p>
              </div>

              <div className="mt-8 space-y-6">
                <div className="flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => navigate('/menu')}
                    className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <span>Order Now</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('featured-categories');
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="inline-flex items-center px-6 py-3.5 rounded-full bg-white hover:bg-[#EFEAE1] text-[#252525] border border-[#EAE4DA] text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Explore Menu
                  </button>
                </div>

                {/* Live Asia/Phnom_Penh Status Bar */}
                <div className="pt-5 border-t border-[#EAE4DA] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#77716A]">
                  <span className="font-semibold text-[#252525]">
                    {storeStatus.isOpenNow ? 'Open Now' : 'Closed Now'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{storeStatus.statusDetail}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Phnom Penh {storeStatus.currentTimeFormatted}
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="w-full h-full min-h-[290px] sm:min-h-[380px] lg:min-h-[450px] rounded-2xl overflow-hidden border border-[#EAE4DA] bg-[#EFEAE1] shadow-sm">
                <NomzyVisual
                  src="/src/assets/images/nomzy_hero_feast_1796033406337.jpg"
                  alt="NOMZY spread featuring gourmet burger, artisan pizza, flaky croissants, and signature iced lattes"
                  className="lg:h-full"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* B. Featured Categories */}
      <section id="featured-categories" className="py-16 md:py-20">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B]">
                Curated Menu
              </p>
              <h2 className="font-display text-3xl md:text-4xl font-bold text-[#252525] mt-1">
                Explore by Category
              </h2>
            </div>
            <Link
              to="/menu"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#252525] hover:text-[#B8945B] transition-colors"
            >
              <span>View Full Menu</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loadingCatalog ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-48 rounded-2xl bg-white border border-[#EAE4DA] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-5">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/menu?category=${encodeURIComponent(cat.name)}`}
                  className="group bg-white border border-[#EAE4DA] hover:border-[#B8945B] rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm flex flex-col"
                >
                  <div className="aspect-[4/3] bg-[#EFEAE1] overflow-hidden">
                    <NomzyVisual
                      src={cat.imageUrl}
                      alt={cat.name}
                      className="transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-4 text-center">
                    <h3 className="font-display text-base font-semibold text-[#252525] group-hover:text-[#B8945B] transition-colors">
                      {cat.name}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* C. Best Sellers — "Our Customer Favorites" */}
      <section className="py-16 md:py-20 bg-white border-y border-[#EAE4DA]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B]">
                Best Sellers
              </p>
              <h2 className="font-display text-3xl md:text-4xl font-bold text-[#252525] mt-1">
                Our Customer Favorites
              </h2>
            </div>
            <Link
              to="/menu?popular=1"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#252525] hover:text-[#B8945B] transition-colors"
            >
              <span>See All Popular Items</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-7">
            {bestSellers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* D. Signature Iced Drinks Collection */}
      <section className="py-16 md:py-20">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B]">
                Handcrafted Barista Bar
              </p>
              <h2 className="font-display text-3xl md:text-4xl font-bold text-[#252525] mt-1">
                Signature Iced Drinks
              </h2>
            </div>
            <p className="text-sm text-[#77716A] max-w-md">
              Nine layered specialty espresso, Uji matcha, kabocha cream, and salted cheese foam
              creations crafted over crystal ice.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-7">
            {signatureDrinks.map((drink) => (
              <ProductCard key={drink.id} product={drink} highlightSignature />
            ))}
          </div>
        </div>
      </section>

      {/* E. About NOMZY */}
      <section className="py-16 md:py-24 bg-white border-y border-[#EAE4DA]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-[#EAE4DA] bg-[#EFEAE1]">
              <NomzyVisual
                src="/src/assets/images/nomzy_signature_zebra_latte_1796033406825.jpg"
                alt="Handcrafted Iced Zebra Latte at NOMZY"
              />
            </div>
            <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-[#EAE4DA] bg-[#EFEAE1] mt-8">
              <NomzyVisual
                src="/src/assets/images/nomzy_bakery_cakes_1796033409517.jpg"
                alt="Freshly baked croissants, cheesecake, and brownies"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B]">
                Our Philosophy
              </p>
              <h2 className="font-display text-3xl md:text-4xl font-bold text-[#252525] mt-2 text-balance">
                Made with Passion. Served with Love.
              </h2>
            </div>

            <p className="text-base text-[#77716A] leading-relaxed">
              NOMZY brings together comforting artisanal cuisine, handcrafted specialty beverages,
              and effortless digital ordering in one warm hospitality experience. From 48-hour
              fermented sourdough pizza crusts and seared brioche burgers to Uji matcha and salted
              cheese-foam espresso, every ticket is prepared fresh to order.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4 border-t border-[#EAE4DA]">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#252525]">
                  Artisan Kitchen
                </h3>
                <p className="text-sm text-[#77716A] mt-1">
                  Fresh daily doughs, hand-cut fries, and small-batch sauces prepared every morning.
                </p>
              </div>
              <div>
                <h3 className="font-display text-lg font-semibold text-[#252525]">
                  Specialty Coffee Bar
                </h3>
                <p className="text-sm text-[#77716A] mt-1">
                  Single-origin espresso and signature layered cold drinks balanced for every palate.
                </p>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/about"
                className="px-6 py-3 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-semibold transition-colors"
              >
                Read Our Story
              </Link>
              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                className="px-6 py-3 rounded-full border border-[#EAE4DA] bg-[#F8F5EF] hover:border-[#B8945B] text-[#252525] text-sm font-semibold transition-colors cursor-pointer"
              >
                Review Your Order
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* F. Store Information, Delivery & Live Asia/Phnom_Penh Opening Hours */}
      <section className="py-16 md:py-20">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
          <div className="mb-10">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B]">
              Visit &amp; Delivery
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-bold text-[#252525] mt-1">
              Store Location &amp; Hours
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Interactive Google Map */}
            <div className="lg:col-span-7 bg-white border border-[#EAE4DA] rounded-2xl p-5">
              <StoreMap
                storeName={storeSettings?.storeName || 'NOMZY'}
                address={
                  storeSettings?.address ||
                  'No. 48 Street 310, Boeung Keng Kang 1 (BKK1), Phnom Penh'
                }
                latitude={storeSettings?.latitude || '11.5504'}
                longitude={storeSettings?.longitude || '104.9255'}
                quotaExceeded={mapsQuotaExceeded}
              />
            </div>

            {/* Hours & Delivery Terms */}
            <div className="lg:col-span-5 space-y-6">
              {/* Opening Hours Card */}
              <div className="bg-white border border-[#EAE4DA] rounded-2xl p-6">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EAE4DA]">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#B8945B]" />
                    <h3 className="font-display text-lg font-semibold text-[#252525]">
                      Opening Hours
                    </h3>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      storeStatus.isOpenNow
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-red-50 text-red-800 border border-red-200'
                    }`}
                  >
                    {storeStatus.isOpenNow ? 'Open Now' : 'Closed Now'}
                  </span>
                </div>

                <p className="text-xs text-[#77716A] mt-3">
                  Local time in Phnom Penh (ICT):{' '}
                  <span className="font-mono font-semibold text-[#252525]">
                    {storeStatus.currentDayName}, {storeStatus.currentTimeFormatted}
                  </span>
                </p>

                <ul className="mt-4 space-y-2 text-sm">
                  {(storeSettings?.openingHoursJson || []).map((row) => {
                    const isToday =
                      row.day.toLowerCase() === storeStatus.currentDayName.toLowerCase();
                    return (
                      <li
                        key={row.day}
                        className={`flex justify-between py-1 ${
                          isToday ? 'font-semibold text-[#252525]' : 'text-[#77716A]'
                        }`}
                      >
                        <span>
                          {row.day}
                          {isToday && <span className="ml-1.5 text-xs text-[#B8945B]">(Today)</span>}
                        </span>
                        <span className="font-mono text-xs tabular-nums">
                          {row.closed
                            ? 'Closed'
                            : `${formatTime12h(row.open)} – ${formatTime12h(row.close)}`}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Delivery Info Card */}
              <div className="bg-white border border-[#EAE4DA] rounded-2xl p-6 space-y-3.5 text-sm">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#B8945B]" />
                  <h3 className="font-display text-lg font-semibold text-[#252525]">
                    Delivery Information
                  </h3>
                </div>

                <div className="space-y-2 text-xs text-[#77716A]">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#B8945B] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#252525]">Service Areas:</strong>{' '}
                      {storeSettings?.deliveryAreas ||
                        'BKK1, BKK2, BKK3, Tonle Bassac, Daun Penh'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#EAE4DA]">
                    <span>Standard Delivery Fee</span>
                    <span className="font-mono font-semibold text-[#252525]">
                      {formatUsd(storeSettings?.deliveryFeeCents ?? 200)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Estimated Delivery Time</span>
                    <span className="font-mono font-semibold text-[#252525]">
                      {storeSettings?.estimatedDeliveryText || '25–35 mins'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Minimum Delivery Order</span>
                    <span className="font-mono font-semibold text-[#252525]">
                      {formatUsd(storeSettings?.minOrderCents ?? 800)}
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-2 text-xs text-[#77716A]">
                  <ShieldCheck className="w-4 h-4 text-[#B8945B] shrink-0" />
                  <span>Sealed thermal packaging on every delivery order.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
