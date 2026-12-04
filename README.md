# CipherX

Browser-based cryptography workspace. AES-256-GCM uses a random 16-byte salt, 12-byte IV, and PBKDF2-HMAC-SHA-256 with 600,000 iterations. The CX1. token contains Base64 of salt, IV, and ciphertext with its authentication tag. Keep the passphrase separately.

SHA-256 computes a fingerprint of the entered text. Classical ciphers are for learning. Hill and Playfair normalize text and retain padding after decryption. Earlier CipherX results may behave differently because the cipher implementations were corrected.

## Local preview

Run `python -m http.server 8000` from this directory and open `http://localhost:8000`. Web Crypto requires HTTPS or localhost.

## Vercel

Import your Git repository. Set Root Directory to `CipherX` if the folder is part of a larger repo. If CipherX has its own repo, use the default root. The included Vercel config serves the static files and sets response headers. No environment variables are required.
