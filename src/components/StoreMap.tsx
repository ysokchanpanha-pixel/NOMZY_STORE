import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin } from 'lucide-react';
import { useState } from 'react';

interface StoreMapProps {
  storeName: string;
  address: string;
  latitude: string;
  longitude: string;
  quotaExceeded?: boolean;
}

function StoreMarker({
  position,
  storeName,
  address,
  directionsUrl,
}: {
  position: { lat: number; lng: number };
  storeName: string;
  address: string;
  directionsUrl: string;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(true);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        onClick={() => setOpen((prev) => !prev)}
        title={storeName}
      >
        <Pin background="#B8945B" borderColor="#252525" glyphColor="#FFFFFF" />
      </AdvancedMarker>

      {open && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)} maxWidth={230}>
          <div className="p-1 text-xs text-[#252525]">
            <p className="font-bold text-sm">{storeName}</p>
            <p className="text-[#77716A] mt-0.5">{address}</p>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 mt-2 font-semibold text-[#B8945B] hover:underline"
            >
              <span>Get Directions</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function StoreMap({
  storeName,
  address,
  latitude,
  longitude,
  quotaExceeded = false,
}: StoreMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const lat = Number.parseFloat(latitude) || 11.5504;
  const lng = Number.parseFloat(longitude) || 104.9255;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;

  if (!apiKey || quotaExceeded) {
    return (
      <div className="w-full h-[360px] rounded-2xl border border-[#EAE4DA] bg-[#EFEAE1] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-full bg-white border border-[#EAE4DA] flex items-center justify-center text-[#B8945B] mb-3">
          <MapPin className="w-5 h-5" />
        </div>
        <p className="font-display text-lg font-semibold text-[#252525]">{storeName} Flagship</p>
        <p className="text-sm text-[#77716A] mt-1 max-w-sm">{address}</p>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors"
        >
          <span>Get Directions on Google Maps</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="w-full h-[360px] rounded-2xl overflow-hidden border border-[#EAE4DA] bg-[#EFEAE1]">
        <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="KH">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={{ lat, lng }}
            defaultZoom={15}
            gestureHandling="cooperative"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            <StoreMarker
              position={{ lat, lng }}
              storeName={storeName}
              address={address}
              directionsUrl={directionsUrl}
            />
          </GoogleMap>
        </APIProvider>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#77716A]">{address}</p>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#252525] hover:bg-[#B8945B] text-white text-xs font-semibold transition-colors"
        >
          <span>Get Directions</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
