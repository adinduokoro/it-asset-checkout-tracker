// -----------------------------
// Demo data + storage helpers
// -----------------------------
const STORAGE_KEYS = {
  employees: "it_tracker_employees",
  assets: "it_tracker_assets",
  checkouts: "it_tracker_checkouts",
};

const DEMO_EMPLOYEES = [
  { id: "E1001", name: "Jordan Miles" },
  { id: "E1002", name: "Sam Carter" },
  { id: "E1003", name: "Taylor Brooks" },
];

const DEMO_ASSETS = [
  { id: "A2001", name: "Zebra Scanner", serial: "SCN-8821", status: "Available" },
  { id: "A2002", name: "Dell Laptop", serial: "LTP-1190", status: "Available" },
  { id: "A2003", name: "HP Printer", serial: "PRN-7734", status: "Available" },
];

function load(key, fallback) {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : fallback;
}

function save(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function initDemoData() {
  save(STORAGE_KEYS.employees, DEMO_EMPLOYEES);
  save(STORAGE_KEYS.assets, DEMO_ASSETS);
  save(STORAGE_KEYS.checkouts, []);
}

// -----------------------------
// UI elements
// -----------------------------
const employeeSelect = document.getElementById("employeeSelect");
const assetSelect = document.getElementById("assetSelect");
const dueDateInput = document.getElementById("dueDate");
const checkoutForm = document.getElementById("checkoutForm");
const resetBtn = document.getElementById("resetBtn");

const employeeError = document.getElementById("employeeError");
const assetError = document.getElementById("assetError");
const dueDateError = document.getElementById("dueDateError");
const banner = document.getElementById("statusBanner");

const checkoutList = document.getElementById("checkoutList");
const assetList = document.getElementById("assetList");

// -----------------------------
// Business logic (CheckoutService)
// -----------------------------
function isPastDate(dateStr) {
  const today = new Date();
  today.setHours(0,0,0,0);
  const d = new Date(dateStr);
  d.setHours(0,0,0,0);
  return d < today;
}

function clearErrors() {
  employeeError.textContent = "";
  assetError.textContent = "";
  dueDateError.textContent = "";
}

function setBanner(type, msg) {
  banner.className = `banner ${type}`;
  banner.textContent = msg;
}

function validateInput(employeeId, assetId, dueDate) {
  clearErrors();
  let ok = true;

  if (!employeeId) {
    employeeError.textContent = "Employee is required.";
    ok = false;
  }
  if (!assetId) {
    assetError.textContent = "Asset is required.";
    ok = false;
  }
  if (!dueDate) {
    dueDateError.textContent = "Due date is required.";
    ok = false;
  } else if (isPastDate(dueDate)) {
    dueDateError.textContent = "Due date cannot be in the past.";
    ok = false;
  }

  return ok;
}

function checkoutAsset(employeeId, assetId, dueDate) {
  const employees = load(STORAGE_KEYS.employees, DEMO_EMPLOYEES);
  const assets = load(STORAGE_KEYS.assets, DEMO_ASSETS);
  const checkouts = load(STORAGE_KEYS.checkouts, []);

  const employee = employees.find(e => e.id === employeeId);
  const asset = assets.find(a => a.id === assetId);

  if (!employee || !asset) {
    return { ok: false, error: "Invalid employee or asset selection." };
  }

  if (asset.status !== "Available") {
    return { ok: false, error: "Asset is already checked out and cannot be issued." };
  }

  const record = {
    id: `C-${Date.now()}`,
    employeeId: employee.id,
    employeeName: employee.name,
    assetId: asset.id,
    assetName: asset.name,
    assetSerial: asset.serial,
    checkoutDate: new Date().toISOString().slice(0,10),
    dueDate,
    returnDate: "", // future feature
    conditionOnReturn: "", // future feature
  };

  // Update asset status
  asset.status = "Checked Out";

  // Persist
  save(STORAGE_KEYS.assets, assets);
  save(STORAGE_KEYS.checkouts, [record, ...checkouts]);

  return { ok: true, record };
}

// -----------------------------
// Rendering
// -----------------------------
function renderDropdowns() {
  const employees = load(STORAGE_KEYS.employees, DEMO_EMPLOYEES);
  const assets = load(STORAGE_KEYS.assets, DEMO_ASSETS);

  employeeSelect.innerHTML = `<option value="">Select employee...</option>` +
    employees.map(e => `<option value="${e.id}">${e.name} (${e.id})</option>`).join("");

  // Show all assets, but label the unavailable ones
  assetSelect.innerHTML = `<option value="">Select asset...</option>` +
    assets.map(a => {
      const suffix = a.status === "Available" ? "" : " - (Checked Out)";
      return `<option value="${a.id}">${a.name} (${a.serial})${suffix}</option>`;
    }).join("");
}

function renderAssets() {
  const assets = load(STORAGE_KEYS.assets, DEMO_ASSETS);
  assetList.innerHTML = assets.map(a => {
    const badgeClass = a.status === "Available" ? "in" : "out";
    return `
      <div class="item">
        <div>
          <strong>${a.name}</strong>
          <span class="badge ${badgeClass}">${a.status}</span>
        </div>
        <div class="meta">Asset ID: ${a.id} • Serial: ${a.serial}</div>
      </div>
    `;
  }).join("");
}

function renderCheckouts() {
  const checkouts = load(STORAGE_KEYS.checkouts, []);
  if (checkouts.length === 0) {
    checkoutList.innerHTML = `<div class="item">No active checkouts yet.</div>`;
    return;
  }

  checkoutList.innerHTML = checkouts.map(c => `
    <div class="item">
      <div><strong>${c.assetName}</strong> <span class="badge out">Checked Out</span></div>
      <div class="meta">
        To: ${c.employeeName} (${c.employeeId})<br/>
        Serial: ${c.assetSerial}<br/>
        Checkout: ${c.checkoutDate} • Due: ${c.dueDate}
      </div>
    </div>
  `).join("");
}

function refreshUI() {
  renderDropdowns();
  renderAssets();
  renderCheckouts();
}

// -----------------------------
// Events
// -----------------------------
function setDefaultDueDate() {
  const today = new Date();
  today.setDate(today.getDate() + 7); // default: 7 days out
  dueDateInput.value = today.toISOString().slice(0,10);
}

checkoutForm.addEventListener("submit", (e) => {
  e.preventDefault();
  setBanner("", "");
  banner.style.display = "none";

  const employeeId = employeeSelect.value;
  const assetId = assetSelect.value;
  const dueDate = dueDateInput.value;

  if (!validateInput(employeeId, assetId, dueDate)) {
    setBanner("bad", "Fix the highlighted fields and try again.");
    return;
  }

  const result = checkoutAsset(employeeId, assetId, dueDate);

  if (!result.ok) {
    setBanner("bad", result.error);
    return;
  }

  setBanner("ok", `Success: ${result.record.assetName} checked out to ${result.record.employeeName}.`);
  // keep employee selected for speed, reset asset selection
  assetSelect.value = "";
  refreshUI();
});

resetBtn.addEventListener("click", () => {
  initDemoData();
  setDefaultDueDate();
  clearErrors();
  setBanner("ok", "Demo data reset.");
  refreshUI();
});

// -----------------------------
// Boot
// -----------------------------
(function boot() {
  if (!localStorage.getItem(STORAGE_KEYS.employees)) {
    initDemoData();
  }
  setDefaultDueDate();
  refreshUI();
})();
