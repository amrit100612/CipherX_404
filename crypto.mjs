const enc = new TextEncoder();
const mod = (n, m) => (n % m + m) % m;
const random = n => crypto.getRandomValues(new Uint8Array(n));
function base64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
export const generate = () => base64(random(24));

const prefix = "CX1.";

export function parseEncryptedMessage(text) {
  try {
    const token = text.trim();
    if (!/^CX1\.[A-Za-z0-9+/]+={0,2}$/.test(token)) throw Error();
    const bytes = Uint8Array.from(atob(token.slice(prefix.length)), c => c.charCodeAt(0));
    if (bytes.length < 45) throw Error();
    return bytes;
  } catch {
    throw Error("Choose or paste a complete CipherX message starting with CX1.");
  }
}

export async function modern(tool, decrypt, text, passphrase) {
  if (!globalThis.crypto?.subtle) throw Error("Use HTTPS or localhost.");
  if (tool === "hash") {
    const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text)));
    return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  }
  if (!passphrase || (!decrypt && passphrase.length < 16)) throw Error("Enter the original passphrase or use at least 16 characters for encryption.");
  let salt, iv, data;
  if (decrypt) {
    const bytes = parseEncryptedMessage(text);
    salt = bytes.slice(0, 16);
    iv = bytes.slice(16, 28);
    data = bytes.slice(28);
  } else {
    salt = random(16);
    iv = random(12);
    data = enc.encode(text);
    if (data.length > 1_000_000) throw Error("Text must be under 1 MB.");
  }
  const material = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600_000 },
    material, { name: "AES-GCM", length: 256 }, false, [decrypt ? "decrypt" : "encrypt"],
  );
  const params = { name: "AES-GCM", iv, additionalData: enc.encode(prefix) };
  if (decrypt) {
    try {
      return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(await crypto.subtle.decrypt(params, key, data));
    } catch {
      throw Error("Decryption failed. Check the passphrase and ciphertext.");
    }
  }
  const cipher = new Uint8Array(await crypto.subtle.encrypt(params, key, data));
  const bytes = new Uint8Array(28 + cipher.length);
  bytes.set(salt);
  bytes.set(iv, 16);
  bytes.set(cipher, 28);
  return prefix + base64(bytes);
}

function integer(key, min, max) {
  const number = Number(key);
  if (!Number.isInteger(number) || number < min || number > max) throw Error("Enter a whole number from " + min + " to " + max + ".");
  return number;
}

export function classical(tool, decrypt, text, key) {
  const direction = decrypt ? -1 : 1;
  if (tool === "caesar") {
    const shift = integer(key, 1, 25) * direction;
    return text.replace(/[a-z]/gi, c => {
      const base = c <= "Z" ? 65 : 97;
      return String.fromCharCode(base + mod(c.charCodeAt(0) - base + shift, 26));
    });
  }
  if (tool === "rail") {
    const rails = integer(key, 2, 12);
    const chars = Array.from(text);
    const period = 2 * (rails - 1);
    const railAt = i => Math.min(i % period, period - i % period);
    const rows = Array.from({ length: rails }, () => []);
    if (!decrypt) {
      chars.forEach((char, i) => rows[railAt(i)].push(char));
      return rows.flat().join("");
    }
    const counts = Array(rails).fill(0);
    chars.forEach((_, i) => counts[railAt(i)]++);
    let offset = 0;
    const cursors = counts.map(count => {
      const start = offset;
      offset += count;
      return start;
    });
    return chars.map((_, i) => chars[cursors[railAt(i)]++]).join("");
  }
  let input = text.replace(/[^a-z]/gi, "").toUpperCase();
  if (!input || (decrypt && (input.length % 2 || /[^a-z\s]/i.test(text)))) {
    throw Error(decrypt ? "Enter an even number of A-Z ciphertext letters." : "Enter at least one A-Z letter.");
  }
  let output = "";
  if (tool === "hill") {
    if (!/^[a-z]{4}$/i.test(key)) throw Error("Enter a four-letter key, such as HILL.");
    let [a, b, c, d] = Array.from(key.toUpperCase(), char => char.charCodeAt(0) - 65);
    const inverse = Array.from({ length: 26 }, (_, i) => i).find(i => mod((a * d - b * c) * i, 26) === 1);
    if (inverse === undefined) throw Error("This Hill key has no inverse. Try HILL.");
    if (decrypt) [a, b, c, d] = [d, -b, -c, a].map(n => mod(n * inverse, 26));
    if (input.length % 2) input += "X";
    for (let i = 0; i < input.length; i += 2) {
      const x = input.charCodeAt(i) - 65;
      const y = input.charCodeAt(i + 1) - 65;
      output += String.fromCharCode(65 + mod(a * x + b * y, 26), 65 + mod(c * x + d * y, 26));
    }
    return output;
  }
  if (!/^[a-z]+$/i.test(key)) throw Error("Enter a keyword using A-Z letters.");
  if (decrypt && input.includes("J")) throw Error("Playfair ciphertext uses I in place of J.");
  input = input.replaceAll("J", "I");
  const square = [...new Set(key.toUpperCase().replaceAll("J", "I") + "ABCDEFGHIKLMNOPQRSTUVWXYZ")];
  for (let i = 0; i < input.length;) {
    const first = input[i++];
    const second = !decrypt && (!input[i] || input[i] === first)
      ? (first === "X" ? "Q" : "X") : input[i++];
    const a = square.indexOf(first);
    const b = square.indexOf(second);
    const ar = Math.floor(a / 5), ac = a % 5;
    const br = Math.floor(b / 5), bc = b % 5;
    if (ar === br) output += square[ar * 5 + mod(ac + direction, 5)] + square[br * 5 + mod(bc + direction, 5)];
    else if (ac === bc) output += square[mod(ar + direction, 5) * 5 + ac] + square[mod(br + direction, 5) * 5 + bc];
    else output += square[ar * 5 + bc] + square[br * 5 + ac];
  }
  return output;
}