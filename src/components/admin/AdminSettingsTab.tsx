import { Check, Copy, KeyRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { OpeningHourDay, StoreSettings } from '../../types/nomzy';
import { computePhnomPenhStoreStatus } from '../../utils/storeHours';

interface AdminSettingsTabProps {
  storeSettings: StoreSettings | null;
  envPasscodeActive?: boolean;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onRefreshCatalog: () => Promise<void>;
  showToast: (msg: string) => void;
}

export function AdminSettingsTab({
  storeSettings,
  envPasscodeActive,
  apiFetch,
  onRefreshCatalog,
  showToast,
}: AdminSettingsTabProps) {
  const [sName, setSName] = useState('');
  const [sTagline, setSTagline] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sAddress, setSAddress] = useState('');
  const [sLat, setSLat] = useState('');
  const [sLng, setSLng] = useState('');
  const [sAreas, setSAreas] = useState('');
  const [sFeeUsd, setSFeeUsd] = useState('2.00');
  const [sMinOrderUsd, setSMinOrderUsd] = useState('8.00');
  const [sEtaText, setSEtaText] = useState('25–35 mins');
  const [sHours, setSHours] = useState<OpeningHourDay[]>([]);
  const [savingSettings, setSavingSettings] = useState(false);

  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [savingPasscode, setSavingPasscode] = useState(false);

  useEffect(() => {
    if (storeSettings) {
      setSName(storeSettings.storeName);
      setSTagline(storeSettings.tagline);
      setSPhone(storeSettings.phone);
      setSEmail(storeSettings.email);
      setSAddress(storeSettings.address);
      setSLat(storeSettings.latitude);
      setSLng(storeSettings.longitude);
      setSAreas(storeSettings.deliveryAreas);
      setSFeeUsd((storeSettings.deliveryFeeCents / 100).toFixed(2));
      setSMinOrderUsd((storeSettings.minOrderCents / 100).toFixed(2));
      setSEtaText(storeSettings.estimatedDeliveryText);
      setSHours(storeSettings.openingHoursJson || []);
    }
  }, [storeSettings]);

  const livePreviewStatus = computePhnomPenhStoreStatus(sHours);

  const handleCopyMonday = () => {
    const mon = sHours.find((h) => h.day.toLowerCase().startsWith('mon')) || sHours[0];
    if (!mon) return;
    setSHours((prev) =>
      prev.map((row) => ({ ...row, open: mon.open, close: mon.close, closed: mon.closed }))
    );
    showToast('Copied Monday hours to all days');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          storeName: sName,
          tagline: sTagline,
          phone: sPhone,
          email: sEmail,
          address: sAddress,
          latitude: sLat,
          longitude: sLng,
          deliveryAreas: sAreas,
          deliveryFeeUsd: Number(sFeeUsd),
          minOrderUsd: Number(sMinOrderUsd),
          estimatedDeliveryText: sEtaText,
          openingHoursJson: sHours,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save settings.');
      await onRefreshCatalog();
      showToast('Store settings saved');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdatePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPasscode.length < 6) {
      showToast('Passcode must be at least 6 characters');
      return;
    }
    if (newPasscode !== confirmPasscode) {
      showToast('Passcodes do not match');
      return;
    }
    setSavingPasscode(true);
    try {
      const res = await apiFetch('/api/admin/security/passcode', {
        method: 'PATCH',
        body: JSON.stringify({ newPasscode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update passcode.');
      setNewPasscode('');
      setConfirmPasscode('');
      if (data.envOverrideActive) {
        showToast('Saved, but ADMIN_PASSCODE environment secret currently overrides it');
      } else {
        showToast('Admin passcode updated');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update passcode');
    } finally {
      setSavingPasscode(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#252525]">
          Website &amp; Store Settings
        </h2>
        <p className="text-xs text-[#77716A] mt-0.5">
          Control brand details, delivery fees, map location, weekly hours, and admin security.
        </p>
      </div>

      <form
        onSubmit={handleSaveSettings}
        className="bg-white border border-[#EAE4DA] rounded-xl p-6 sm:p-8 space-y-6"
      >
        <div className="space-y-4">
          <h3 className="font-display text-lg font-bold text-[#252525]">Brand &amp; Contact</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">Store Name</label>
              <input
                type="text"
                required
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">Tagline</label>
              <input
                type="text"
                required
                value={sTagline}
                onChange={(e) => setSTagline(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">
                Phone Number
              </label>
              <input
                type="text"
                required
                value={sPhone}
                onChange={(e) => setSPhone(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">
                Contact Email
              </label>
              <input
                type="email"
                required
                value={sEmail}
                onChange={(e) => setSEmail(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#252525] mb-1">
              Flagship Street Address
            </label>
            <input
              type="text"
              required
              value={sAddress}
              onChange={(e) => setSAddress(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
            />
          </div>
        </div>

        <div className="pt-5 border-t border-[#EAE4DA] space-y-4">
          <h3 className="font-display text-lg font-bold text-[#252525]">
            Delivery &amp; Map Location
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">Latitude</label>
              <input
                type="text"
                value={sLat}
                onChange={(e) => setSLat(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">Longitude</label>
              <input
                type="text"
                value={sLng}
                onChange={(e) => setSLng(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">
                Delivery Fee (USD)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={sFeeUsd}
                onChange={(e) => setSFeeUsd(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">
                Min Order (USD)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={sMinOrderUsd}
                onChange={(e) => setSMinOrderUsd(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">
                Delivery Areas
              </label>
              <input
                type="text"
                value={sAreas}
                onChange={(e) => setSAreas(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#252525] mb-1">
                Estimated Delivery Text
              </label>
              <input
                type="text"
                value={sEtaText}
                onChange={(e) => setSEtaText(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
              />
            </div>
          </div>
        </div>

        {/* Opening Hours */}
        <div className="pt-5 border-t border-[#EAE4DA] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-[#252525]">
                Opening Hours (Phnom Penh Time)
              </h3>
              <p className="text-xs text-[#77716A]">
                Preview right now:{' '}
                <strong className="text-[#252525]">
                  {livePreviewStatus.isOpenNow ? 'Open Now' : 'Closed Now'}
                </strong>{' '}
                · {livePreviewStatus.statusDetail}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyMonday}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F5EF] border border-[#EAE4DA] hover:border-[#B8945B] text-xs font-semibold text-[#252525] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-[#B8945B]" />
              <span>Copy Monday to All Days</span>
            </button>
          </div>

          <div className="divide-y divide-[#EAE4DA] border border-[#EAE4DA] rounded-lg overflow-hidden">
            {sHours.map((row, idx) => (
              <div
                key={row.day}
                className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-center px-4 py-2.5 text-xs bg-[#F8F5EF]/50"
              >
                <span className="font-semibold text-[#252525]">{row.day}</span>
                <input
                  type="time"
                  disabled={row.closed}
                  value={row.open}
                  onChange={(e) =>
                    setSHours((prev) =>
                      prev.map((d, i) => (i === idx ? { ...d, open: e.target.value } : d))
                    )
                  }
                  className="h-8 px-2 bg-white border border-[#EAE4DA] rounded-md font-mono disabled:opacity-50"
                />
                <input
                  type="time"
                  disabled={row.closed}
                  value={row.close}
                  onChange={(e) =>
                    setSHours((prev) =>
                      prev.map((d, i) => (i === idx ? { ...d, close: e.target.value } : d))
                    )
                  }
                  className="h-8 px-2 bg-white border border-[#EAE4DA] rounded-md font-mono disabled:opacity-50"
                />
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={row.closed}
                    onChange={(e) =>
                      setSHours((prev) =>
                        prev.map((d, i) => (i === idx ? { ...d, closed: e.target.checked } : d))
                      )
                    }
                  />
                  <span>Closed</span>
                </label>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{savingSettings ? 'Saving Settings...' : 'Save Store Settings'}</span>
          </button>
        </div>
      </form>

      {/* Admin Security Passcode Card */}
      <form
        onSubmit={handleUpdatePasscode}
        className="bg-white border border-[#EAE4DA] rounded-xl p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-4 h-4 text-[#B8945B]" />
          <h3 className="font-display text-lg font-bold text-[#252525]">Admin Passcode Security</h3>
        </div>
        <p className="text-xs text-[#77716A]">
          Update the passcode required for staff to unlock administrator access.
          {envPasscodeActive &&
            ' Note: An ADMIN_PASSCODE environment variable is currently active and takes precedence over the saved database passcode.'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="password"
            minLength={6}
            required
            value={newPasscode}
            onChange={(e) => setNewPasscode(e.target.value)}
            placeholder="New passcode (min. 6 characters)"
            className="h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
          />
          <input
            type="password"
            minLength={6}
            required
            value={confirmPasscode}
            onChange={(e) => setConfirmPasscode(e.target.value)}
            placeholder="Confirm new passcode"
            className="h-10 px-3 text-sm bg-[#F8F5EF] border border-[#EAE4DA] rounded-lg text-[#252525] focus:outline-none focus:border-[#B8945B]"
          />
        </div>

        <button
          type="submit"
          disabled={savingPasscode}
          className="px-5 py-2 rounded-lg bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
        >
          {savingPasscode ? 'Updating...' : 'Update Passcode'}
        </button>
      </form>
    </div>
  );
}
