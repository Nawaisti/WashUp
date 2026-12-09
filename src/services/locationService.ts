// ============================================================================
// WashUp - Location Service (Modul 5: Device Access - expo-location)
// Mengelola izin GPS foreground, koordinat perangkat, reverse geocoding alamat,
// serta estimasi jarak dari outlet WashUp (Haversine).
// ============================================================================

import * as Location from 'expo-location';
import { WASHUP_LOCATION } from './weatherService';
import { calculateDistanceKm } from '../utils/deviceAccess';

export const WASHUP_OUTLET_LOCATION = {
  name: 'WashUp Outlet Tlogomas Central',
  area: WASHUP_LOCATION.area,
  latitude: WASHUP_LOCATION.latitude,
  longitude: WASHUP_LOCATION.longitude,
};

export interface PickupLocationResult {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  formattedAddress: string;
  cityOrArea: string;
  distanceKmFromOutlet: number;
  capturedAt: string;
}

export type LocationFetchOutcome =
  | { status: 'granted'; data: PickupLocationResult }
  | { status: 'denied'; canAskAgain: boolean; message: string }
  | { status: 'error'; message: string };

function formatCaptureTime(now: Date = new Date()): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} WIB`;
}

function buildReadableAddress(
  place: Location.LocationGeocodedAddress | undefined,
  latitude: number,
  longitude: number
): { formattedAddress: string; cityOrArea: string } {
  if (!place) {
    return {
      formattedAddress: `Titik GPS (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`,
      cityOrArea: 'Lokasi GPS Anda',
    };
  }

  const streetLine = [place.street, place.streetNumber]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join(' ');

  const areaParts = [
    streetLine || place.name,
    place.district,
    place.subregion,
    place.city,
    place.region,
  ].filter((v): v is string => Boolean(v && v.trim()));

  // Hapus duplikat segmen berurutan agar alamat tidak berulang
  const uniqueParts = areaParts.filter(
    (part, index) => areaParts.findIndex((p) => p.toLowerCase() === part.toLowerCase()) === index
  );

  const cityOrArea =
    [place.district || place.subregion, place.city || place.region]
      .filter((v): v is string => Boolean(v && v.trim()))
      .join(', ') || 'Lokasi GPS Anda';

  if (uniqueParts.length > 0) {
    return {
      formattedAddress: uniqueParts.join(', '),
      cityOrArea,
    };
  }

  if (place.formattedAddress && place.formattedAddress.trim()) {
    return {
      formattedAddress: place.formattedAddress.trim(),
      cityOrArea,
    };
  }

  return {
    formattedAddress: `Titik GPS (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`,
    cityOrArea,
  };
}

/**
 * Meminta izin lokasi foreground dan mengambil posisi GPS + reverse geocoding alamat.
 * Tidak pernah melempar error tak tertangani jika izin ditolak (denied).
 */
export async function requestAndFetchCurrentLocation(): Promise<LocationFetchOutcome> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();

    if (!permission.granted) {
      return {
        status: 'denied',
        canAskAgain: permission.canAskAgain,
        message: permission.canAskAgain
          ? 'Izin akses lokasi ditolak. Izinkan lokasi agar WashUp dapat mendeteksi alamat penjemputan kurir secara otomatis.'
          : 'Izin lokasi ditolak secara permanen. Aktifkan izin Lokasi untuk WashUp di Pengaturan Perangkat.',
      };
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    const { latitude, longitude, accuracy } = position.coords;
    let firstPlace: Location.LocationGeocodedAddress | undefined;

    try {
      const places = await Location.reverseGeocodeAsync({ latitude, longitude });
      firstPlace = places[0];
    } catch {
      // Reverse geocoding bisa gagal saat offline atau di web; tetap gunakan koordinat GPS
      firstPlace = undefined;
    }

    const { formattedAddress, cityOrArea } = buildReadableAddress(
      firstPlace,
      latitude,
      longitude
    );

    const distanceKmFromOutlet = calculateDistanceKm(
      latitude,
      longitude,
      WASHUP_OUTLET_LOCATION.latitude,
      WASHUP_OUTLET_LOCATION.longitude
    );

    return {
      status: 'granted',
      data: {
        latitude,
        longitude,
        accuracyMeters: typeof accuracy === 'number' && Number.isFinite(accuracy) ? Math.round(accuracy) : null,
        formattedAddress,
        cityOrArea,
        distanceKmFromOutlet,
        capturedAt: formatCaptureTime(),
      },
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Gagal mengambil titik GPS. Pastikan layanan lokasi (GPS) perangkat dalam keadaan aktif.';
    return {
      status: 'error',
      message,
    };
  }
}

/**
 * Menyusun string alamat lengkap dengan koordinat GPS agar tersimpan rapi di Supabase `address`.
 */
export function buildOrderAddressWithCoords(
  addressText: string,
  coords?: { latitude: number; longitude: number } | null
): string {
  const cleanAddress = addressText.trim();
  if (!coords) return cleanAddress;

  const coordTag = `[GPS: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}]`;
  if (cleanAddress.includes('[GPS:')) {
    return cleanAddress;
  }
  return cleanAddress ? `${cleanAddress} ${coordTag}` : coordTag;
}
