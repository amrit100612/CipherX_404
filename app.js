import { classical, generate, modern, parseEncryptedMessage } from "./crypto.mjs";

const get = id => document.getElementById(id);
const algorithm = get("algorithm");
const decryptMode = get("decrypt");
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

let resultVersion = 0;
function output(value = "") {
  resultVersion++;
  result.value = value;
  result.classList.remove("has-result");
  if (value) result.classList.add("has-result");
  get("copy").textContent = "Copy result";
  get("save").disabled = !value;
  get("copy").disabled = !value;
  get("reuse").disabled = !value;
}

function update(resetKey = false) {
  const tool = algorithm.value;
  const [label, initial, hint] = settings[tool];
  const aes = tool === "aes";
  const hash = tool === "hash";
  const decrypt = decryptMode.checked;
  get("workspaceTitle").textContent = aes ? (decrypt ? "Decrypt text" : "Encrypt text") : hash ? "Fingerprint text" : "Classical cipher lab";
  get("load").hidden = !aes || !decrypt;
  get("save").hidden = !aes || decrypt;
  get("modeField").hidden = hash;
  get("keyField").hidden = hash;
  get("generate").hidden = !aes || decrypt;
  get("reveal").hidden = !aes;
  get("keyLabel").textContent = label;
  get("hint").textContent = hint;
  get("inputLabel").textContent = hash ? "Text" : decrypt ? "Ciphertext" : "Plaintext";
  get("submit").textContent = hash ? "Compute SHA-256" : decrypt ? "Decrypt" : "Encrypt";
  if (resetKey) key.value = aes ? aesPassphrase : initial;
  key.type = aes ? "password" : "text";
  key.maxLength = 1024;
  get("reveal").textContent = "Show";
  get("reveal").setAttribute("aria-pressed", "false");
  output();
  report("");
}

let activeTool = algorithm.value;
let aesPassphrase = "";
algorithm.addEventListener("change", () => {
  if (activeTool === "aes") aesPassphrase = key.value;
  activeTool = algorithm.value;
  update(true);
});
get("modeField").addEventListener("change", () => update());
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
  const decrypt = decryptMode.checked;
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
  if (algorithm.value !== "hash") get(decryptMode.checked ? "encrypt" : "decrypt").checked = true;
  update();
  source.focus();
});

get("copy").addEventListener("click", async () => {
  const version = resultVersion;
  try {
    await navigator.clipboard.writeText(result.value);
    if (version !== resultVersion) return;
    get("copy").textContent = "Copied";
    report("Result copied.");
  } catch {
    if (version !== resultVersion) return;
    result.select();
    report("Clipboard unavailable. Copy the selected result manually.", true);
  }
});

get("clear").addEventListener("click", () => {
  source.value = "";
  aesPassphrase = "";
  update(true);
  source.focus();
});
update(true);

const fileInput = get("file");
get("load").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  fileInput.value = "";
  if (!file) return;
  get("controls").disabled = true;
  let loaded = false;
  try {
    if (file.size > source.maxLength) throw new Error("This encrypted file is too large.");
    const token = (await file.text()).trim();
    parseEncryptedMessage(token);
    source.value = token;
    output();
    report("Encrypted file loaded. Enter its passphrase to decrypt.");
    loaded = true;
  } catch (error) {
    report(error.message, true);
  } finally {
    get("controls").disabled = false;
    if (loaded) key.focus();
  }
});

get("save").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([result.value], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "message.cipherx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  report("Encrypted file downloaded.");
});