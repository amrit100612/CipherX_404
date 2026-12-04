import { classical, generate, modern } from "./crypto.mjs";

const get = id => document.getElementById(id);
const algorithm = get("algorithm");
const mode = get("mode");
const key = get("key");
const source = get("source");
const result = get("result");
const status = get("status");
const settings = {
  aes: ["Passphrase", "", "Save the passphrase separately. You need it to decrypt the message."],
  hash: ["", "", "Compute a one-way fingerprint of your UTF-8 text."],
  caesar: ["Shift (1–25)", "3", "Learning only. Shifts A–Z and preserves other characters."],
  hill: ["Four-letter key", "HILL", "Learning only. Keeps A–Z, uppercases input, and pads with X."],
  playfair: ["Keyword", "MONARCHY", "Learning only. Keeps A–Z, combines I and J, and retains X or Q fillers after decryption."],
  rail: ["Rails (2–12)", "3", "Learning only. Rearranges characters in a zigzag pattern."],
};

function report(message, error = false) {
  status.textContent = message;
  status.dataset.error = String(error);
}

function output(value = "") {
  result.value = value;
  get("copy").disabled = !value;
  get("reuse").disabled = !value;
}

function update(resetKey = false) {
  const tool = algorithm.value;
  const [label, initial, hint] = settings[tool];
  const aes = tool === "aes";
  const hash = tool === "hash";
  const decrypt = mode.value === "decrypt";
  get("modeField").hidden = hash;
  get("keyField").hidden = hash;
  get("generate").hidden = !aes || decrypt;
  get("reveal").hidden = !aes;
  get("keyLabel").textContent = label;
  get("hint").textContent = hint;
  get("inputLabel").textContent = hash ? "Text" : decrypt ? "Ciphertext" : "Plaintext";
  get("submit").textContent = hash ? "Compute SHA-256" : decrypt ? "Decrypt" : "Encrypt";
  if (resetKey) key.value = initial;
  key.type = aes ? "password" : "text";
  key.maxLength = 1024;
  get("reveal").textContent = "Show";
  get("reveal").setAttribute("aria-pressed", "false");
  output();
  report("");
}

algorithm.addEventListener("change", () => update(true));
mode.addEventListener("change", () => update());
for (const field of [source, key]) field.addEventListener("input", () => {
  output();
  report("");
});

get("generate").addEventListener("click", () => {
  key.value = generate();
  output();
  report("Passphrase generated. Save a copy before clearing this workspace.");
});

get("reveal").addEventListener("click", event => {
  const show = key.type === "password";
  key.type = show ? "text" : "password";
  event.currentTarget.textContent = show ? "Hide" : "Show";
  event.currentTarget.setAttribute("aria-pressed", String(show));
});

get("tool").addEventListener("submit", async event => {
  event.preventDefault();
  const tool = algorithm.value;
  const decrypt = mode.value === "decrypt";
  output();
  report("Processing…");
  get("controls").disabled = true;
  try {
    output(tool === "aes" || tool === "hash"
      ? await modern(tool, decrypt, source.value, key.value)
      : classical(tool, decrypt, source.value, key.value));
    report("Result ready.");
  } catch (error) {
    report(error.message, true);
  } finally {
    get("controls").disabled = false;
  }
});

get("reuse").addEventListener("click", () => {
  if (result.value.length > source.maxLength) {
    report("This result is too large to reuse as input.", true);
    return;
  }
  source.value = result.value;
  if (algorithm.value !== "hash") mode.value = mode.value === "encrypt" ? "decrypt" : "encrypt";
  update();
  source.focus();
});

get("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(result.value);
    report("Result copied.");
  } catch {
    result.select();
    report("Clipboard unavailable. Copy the selected result manually.", true);
  }
});

get("clear").addEventListener("click", () => {
  source.value = "";
  update(true);
  source.focus();
});
update(true);
