import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { formatTime12h } from '../utils/storeHours';

export function Footer() {
  const { storeSettings, user } = useStore();
  const hours = storeSettings?.openingHoursJson || [];

  return (
    <footer className="bg-[#252525] text-[#EAE4DA] border-t border-[#36332F] pb-24 lg:pb-0">
      <div className="max-w-[1200px] mx-auto px-6 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Brand Column */}
        <div>
          <span className="font-display text-2xl font-bold tracking-[0.06em] text-white">
            {storeSettings?.storeName || 'NOMZY'}
          </span>
          <p className="mt-2 text-sm text-[#B8945B] font-display italic">
            {storeSettings?.tagline || 'Good Food. Better Moments.'}
          </p>
          <p className="mt-3 text-xs text-[#A9A29A] leading-relaxed">
            Artisanal comfort dining and specialty iced coffee crafted fresh for delivery and pickup.
          </p>

          <div className="mt-5 flex items-center gap-4 text-xs font-medium text-[#EAE4DA]">
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#B8945B] transition-colors"
            >
              Facebook
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#B8945B] transition-colors"
            >
              Instagram
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://tiktok.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#B8945B] transition-colors"
            >
              TikTok
            </a>
          </div>
        </div>

        {/* Navigation Links */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-widest text-[#B8945B] mb-4">
            Explore
          </h4>
          <ul className="space-y-2.5 text-sm text-[#D6CFC6]">
            <li>
              <Link to="/about" className="hover:text-white transition-colors">
                About Us
              </Link>
            </li>
            <li>
              <Link to="/menu" className="hover:text-white transition-colors">
                Our Menu
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-white transition-colors">
                Contact Us
              </Link>
            </li>
            <li>
              <Link to="/faq" className="hover:text-white transition-colors">
                Frequently Asked Questions
              </Link>
            </li>
            <li>
              <Link to="/admin" className="hover:text-[#B8945B] transition-colors">
                {user?.role === 'admin' ? 'Admin Dashboard' : 'Staff & Admin Portal'}
              </Link>
            </li>
          </ul>
        </div>

        {/* Policies & Contact */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-widest text-[#B8945B] mb-4">
            Contact &amp; Legal
          </h4>
          <div className="space-y-2 text-sm text-[#D6CFC6]">
            <p className="font-mono text-xs">{storeSettings?.phone || '+855 23 884 910'}</p>
            <p>{storeSettings?.email || 'concierge@nomzy.kitchen'}</p>
            <p className="text-xs text-[#A9A29A] leading-relaxed">
              {storeSettings?.address || 'No. 48 Street 310, BKK1, Phnom Penh'}
            </p>
          </div>
          <ul className="mt-4 pt-3 border-t border-[#36332F] space-y-2 text-xs text-[#A9A29A]">
            <li>
              <Link to="/privacy" className="hover:text-white transition-colors">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-white transition-colors">
                Terms &amp; Conditions
              </Link>
            </li>
          </ul>
        </div>

        {/* Opening Hours */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-widest text-[#B8945B] mb-4">
            Hours (Phnom Penh)
          </h4>
          <ul className="space-y-1.5 text-xs text-[#D6CFC6]">
            {hours.map((h) => (
              <li key={h.day} className="flex justify-between gap-3">
                <span className="text-[#A9A29A]">{h.day.slice(0, 3)}</span>
                <span className="font-mono tabular-nums">
                  {h.closed ? 'Closed' : `${formatTime12h(h.open)} – ${formatTime12h(h.close)}`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-[#36332F] py-5 px-6">
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#8E877E]">
          <span>
            © {new Date().getFullYear()} {storeSettings?.storeName || 'NOMZY'}. All rights reserved.
          </span>
          <span>Good Food. Better Moments. · Promo Code: NOMZY10</span>
        </div>
      </div>
    </footer>
  );
}
