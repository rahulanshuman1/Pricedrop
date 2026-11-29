// Delivery-location helpers. Uses the device/browser location, then OpenStreetMap
// Nominatim (free, no key) to turn coordinates into a pincode + city.

export function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Location is not supported on this device'));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => reject(new Error(e.code === 1 ? 'Location permission was denied' : 'Could not get your location')),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 }
    );
  });
}

const cityOf = (a = {}) => a.city || a.town || a.village || a.suburb || a.state_district || a.state || '';

async function reverse(lat, lng) {
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&addressdetails=1&lat=${lat}&lon=${lng}`,
      { headers: { 'Accept-Language': 'en' } }
    );
    const j = await r.json();
    return {
      pincode: String(j.address?.postcode || '').replace(/\s/g, '').slice(0, 6),
      city: cityOf(j.address),
      label: j.display_name || '',
    };
  } catch {
    return { pincode: '', city: '', label: '' };
  }
}

export async function detectLocation() {
  const pos = await getPosition();
  const geo = await reverse(pos.lat, pos.lng);
  if (!/^\d{6}$/.test(geo.pincode)) geo.pincode = '';
  return { ...pos, ...geo };
}

export async function geocodePincode(pin) {
  if (!/^\d{6}$/.test(pin)) throw new Error('Enter a 6-digit pincode');
  const r = await fetch(
    `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&countrycodes=in&postalcode=${pin}`,
    { headers: { 'Accept-Language': 'en' } }
  );
  const j = await r.json();
  if (!j[0]) throw new Error('Could not find that pincode');
  return { lat: Number(j[0].lat), lng: Number(j[0].lon), pincode: pin, city: cityOf(j[0].address), label: j[0].display_name || '' };
}
