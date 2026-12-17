export function validateEmail(raw) {
  const email = String(raw || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Please enter a valid email address.';
  }
  return null;
}

export function validatePhone(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[\s\-().]+/g, '');
  if (!cleaned) {
    return 'Phone number is required.';
  }
  const normalized = cleaned.startsWith('00') ? `+${cleaned.slice(2)}` : cleaned;
  const isPkLocal = /^03\d{9}$/.test(normalized);
  const isIntl = /^\+?[1-9]\d{7,14}$/.test(normalized);
  if (!isPkLocal && !isIntl) {
    return 'Enter a valid phone number (e.g., 0300-1234567 or +923001234567).';
  }
  return null;
}

export function validatePassword(password) {
  const val = String(password || '');
  if (val.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(val) || !/\d/.test(val)) {
    return 'Password must include both letters and numbers.';
  }
  return null;
}
