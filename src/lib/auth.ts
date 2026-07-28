// Self-contained, on-device account for FocusU.
// There is no server (the bootcamp requires localStorage), so this stores a
// single local account. The password is lightly obfuscated, not securely
// hashed — it's a demo login, not real credential storage.

const KEY = "focusu_account";

export type Avatar = { id: string; icon: string; name: string };

export type Account = {
  email: string;
  passHash: string;
  name: string;
  heroClass?: string;
  avatar?: Avatar;
};

function obfuscate(pass: string): string {
  try {
    // reversible, deliberately weak — demo only
    return btoa(encodeURIComponent(`fu:${pass}`));
  } catch {
    return `fu:${pass}`;
  }
}

export function getAccount(): Account | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Account) : null;
  } catch {
    return null;
  }
}

export function createAccount(input: {
  email: string;
  pass: string;
  name: string;
  heroClass?: string;
  avatar?: Avatar;
}): Account {
  const account: Account = {
    email: input.email.trim().toLowerCase(),
    passHash: obfuscate(input.pass),
    name: input.name,
    heroClass: input.heroClass,
    avatar: input.avatar,
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(account));
  } catch {
    // ignore
  }
  return account;
}

// Returns the account if the email + password match, else null.
export function verify(email: string, pass: string): Account | null {
  const account = getAccount();
  if (!account) return null;
  if (account.email !== email.trim().toLowerCase()) return null;
  if (account.passHash !== obfuscate(pass)) return null;
  return account;
}

export function isValidEmail(email: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());
}
