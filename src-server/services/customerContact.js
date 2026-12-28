export function parseContact(input) {
  if (typeof input?.phone !== 'string' || typeof input.email !== 'string') return null;
  const phone = input.phone.trim();
  const email = input.email.trim();
  if (phone && (!/^\+?[0-9() .-]{7,32}$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, '')))) return null;
  if (email && (email.length > 254 || !/^[a-z0-9._+'-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email))) return null;
  return { phone, email };
}
