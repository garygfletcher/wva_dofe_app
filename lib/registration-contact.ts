import type { Contact } from 'expo-contacts';

export function registrationContact(contact: Partial<Contact>) {
  const name =
    [contact.firstName, contact.middleName, contact.lastName]
      .map((part) => part?.trim())
      .filter(Boolean)
      .join(' ') ||
    contact.name?.trim() ||
    '';
  const emails = (contact.emails || [])
    .map((item) => item.email?.trim() || '')
    .filter(Boolean);
  const phones = (contact.phoneNumbers || [])
    .map((item) =>
      (item.number || '')
        .replace(/[\s\u200e\u200f.-]/g, '')
        .replace(/^\+44\(0\)/, '+44')
        .replace(/^00/, '+'),
    )
    .filter(Boolean);
  return {
    name,
    emails: Array.from(new Set(emails)),
    phones: Array.from(new Set(phones)),
  };
}
