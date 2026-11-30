import { CheckCircle2, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { NomzyVisual } from '../components/NomzyVisual';
import { StoreMap } from '../components/StoreMap';
import { useStore } from '../context/StoreContext';
import { computePhnomPenhStoreStatus, formatTime12h } from '../utils/storeHours';

export function AboutPage() {
  return (
    <div className="py-12 md:py-20">
      <div className="max-w-[1100px] mx-auto px-5 sm:px-6 space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B]">
              About NOMZY
            </p>
            <h1 className="font-display text-4xl md:text-5xl font-bold text-[#252525] leading-tight text-balance">
              Made with Passion. Served with Love.
            </h1>
            <p className="text-base text-[#77716A] leading-relaxed">
              Founded in the heart of BKK1, Phnom Penh, NOMZY reimagines everyday fast-casual dining
              through artisanal technique, unhurried hospitality, and an elevated coffee bar.
            </p>
            <p className="text-base text-[#77716A] leading-relaxed">
              Every burger bun is toasted to order with cultured butter, our pizza dough ferments
              for 48 hours for an airy crisp edge, and our nine Signature Iced Drinks pair
              small-batch espresso with house-whisked creams, Uji matcha, and spiced roasted pumpkin.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/menu"
                className="px-7 py-3 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-sm font-semibold transition-colors"
              >
                Explore the Menu
              </Link>
              <Link
                to="/contact"
                className="px-7 py-3 rounded-full bg-white border border-[#EAE4DA] hover:border-[#B8945B] text-[#252525] text-sm font-semibold transition-colors"
              >
                Visit Our Flagship
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-[#EAE4DA] bg-[#EFEAE1]">
              <NomzyVisual
                src="/src/assets/images/nomzy_artisan_pizza_1796033407671.jpg"
                alt="Wood-fired artisan pizza at NOMZY"
              />
            </div>
            <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-[#EAE4DA] bg-[#EFEAE1] mt-8">
              <NomzyVisual
                src="/src/assets/images/nomzy_signature_oreo_boba_1796033408614.jpg"
                alt="Signature Iced Boba Coffee with Oreo Cream"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-[#EAE4DA] rounded-2xl p-6 space-y-2">
            <h2 className="font-display text-xl font-bold text-[#252525]">Freshly Prepared</h2>
            <p className="text-sm text-[#77716A] leading-relaxed">
              Nothing sits under heat lamps. Burgers, pizzas, sandwiches, and fries are seared and
              packaged only after your order hits the pass.
            </p>
          </div>
          <div className="bg-white border border-[#EAE4DA] rounded-2xl p-6 space-y-2">
            <h2 className="font-display text-xl font-bold text-[#252525]">Signature Cold Bar</h2>
            <p className="text-sm text-[#77716A] leading-relaxed">
              From Iced Zebra Latte to Salty Cheese Foam Espresso, our beverage studio crafts
              photogenic drinks with balanced espresso sweetness.
            </p>
          </div>
          <div className="bg-white border border-[#EAE4DA] rounded-2xl p-6 space-y-2">
            <h2 className="font-display text-xl font-bold text-[#252525]">Reliable Delivery</h2>
            <p className="text-sm text-[#77716A] leading-relaxed">
              Insulated beverage carriers and vented crisping boxes keep fries crisp and iced
              drinks chilled across Phnom Penh.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ContactPage({ mapsQuotaExceeded = false }: { mapsQuotaExceeded?: boolean }) {
  const { storeSettings } = useStore();
  const status = computePhnomPenhStoreStatus(storeSettings?.openingHoursJson);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="py-12 md:py-16">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-6 space-y-12">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B]">
            Get in Touch
          </p>
          <h1 className="font-display text-3xl md:text-5xl font-bold text-[#252525] mt-1">
            Contact &amp; Flagship Location
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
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

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#EAE4DA] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-[#252525]">
                  Direct Concierge
                </h2>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    status.isOpenNow
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-red-50 text-red-800 border border-red-200'
                  }`}
                >
                  {status.isOpenNow ? 'Open Now' : 'Closed Now'}
                </span>
              </div>

              <div className="space-y-3 text-sm text-[#77716A]">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#B8945B] shrink-0 mt-1" />
                  <span>
                    {storeSettings?.address ||
                      'No. 48 Street 310, Boeung Keng Kang 1 (BKK1), Phnom Penh'}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-[#B8945B] shrink-0" />
                  <span className="font-mono">{storeSettings?.phone || '+855 23 884 910'}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-[#B8945B] shrink-0" />
                  <span>{storeSettings?.email || 'concierge@nomzy.kitchen'}</span>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#B8945B] shrink-0 mt-1" />
                  <div className="space-y-1 text-xs w-full">
                    {(storeSettings?.openingHoursJson || []).map((row) => (
                      <div key={row.day} className="flex justify-between">
                        <span>{row.day}</span>
                        <span className="font-mono">
                          {row.closed
                            ? 'Closed'
                            : `${formatTime12h(row.open)} – ${formatTime12h(row.close)}`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              className="bg-white border border-[#EAE4DA] rounded-2xl p-6 space-y-4"
            >
              <h2 className="font-display text-xl font-bold text-[#252525]">Send a Note</h2>
              {sent ? (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Thank you! Our hospitality team has received your message.</span>
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your Name"
                    className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                  />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-10 px-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                  />
                  <textarea
                    rows={3}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Catering inquiry, feedback, or dietary question..."
                    className="w-full p-3.5 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-xl text-[#252525]"
                  />
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Send Message
                  </button>
                </>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FaqPage() {
  const faqs = [
    {
      q: 'Which areas in Phnom Penh does NOMZY deliver to?',
      a: 'We currently deliver across BKK1, BKK2, BKK3, Tonle Bassac, and Daun Penh with sealed thermal packaging.',
    },
    {
      q: 'What is the minimum delivery order and delivery fee?',
      a: 'Our standard delivery fee is $2.00 USD with an $8.00 minimum order for delivery. Store pickup has no minimum order or fee.',
    },
    {
      q: 'Can I customize spice levels, cheese, or sweetness in iced drinks?',
      a: 'Yes. Select any burger, pizza, fries, or Signature Iced Drink to open the customization drawer for extra cheese, sauces, or espresso sweetness.',
    },
    {
      q: 'How can I track an active order?',
      a: 'After checkout you are taken to your live tracking page. You can also view all orders anytime in My Orders or at /track-order.',
    },
  ];

  return (
    <div className="py-12 md:py-16">
      <div className="max-w-3xl mx-auto px-5 sm:px-6 space-y-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B8945B]">
            Support
          </p>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-[#252525] mt-1">
            Frequently Asked Questions
          </h1>
        </div>
        <div className="space-y-4">
          {faqs.map((f) => (
            <div key={f.q} className="bg-white border border-[#EAE4DA] rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-[#252525]">{f.q}</h2>
              <p className="text-sm text-[#77716A] mt-2 leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="py-12 md:py-16">
      <div className="max-w-3xl mx-auto px-5 sm:px-6 bg-white border border-[#EAE4DA] rounded-2xl p-8 space-y-4 text-sm text-[#77716A] leading-relaxed">
        <h1 className="font-display text-3xl font-bold text-[#252525]">Privacy Policy</h1>
        <p>
          NOMZY collects only the account, phone, and address details required to prepare and
          deliver your food and beverage orders reliably.
        </p>
        <p>
          Location maps displayed on our Store &amp; Contact pages integrate Google Maps Platform
          features, which are subject to the{' '}
          <a
            href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#B8945B] underline"
          >
            Google Maps / Google Earth Additional Terms of Service
          </a>{' '}
          and the{' '}
          <a
            href="https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#B8945B] underline"
          >
            Google Privacy Policy
          </a>
          .
        </p>
        <p>
          You may update or remove saved delivery addresses anytime from your My Account portal.
        </p>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="py-12 md:py-16">
      <div className="max-w-3xl mx-auto px-5 sm:px-6 bg-white border border-[#EAE4DA] rounded-2xl p-8 space-y-4 text-sm text-[#77716A] leading-relaxed">
        <h1 className="font-display text-3xl font-bold text-[#252525]">Terms &amp; Conditions</h1>
        <p>
          All menu prices are listed in USD and confirmed server-side upon order placement.
          Promotional codes such as <strong className="text-[#252525]">NOMZY10</strong> apply to
          eligible item subtotals.
        </p>
        <p>
          By using our store map locator, you acknowledge that NOMZY integrates Google Maps
          features subject to Google Maps End User Additional Terms of Service.
        </p>
        <p>
          If an item becomes unavailable prior to preparation, our store concierge will contact you
          immediately by phone for a substitution or cancellation.
        </p>
      </div>
    </div>
  );
}
