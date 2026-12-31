#!/usr/bin/env node
/**
 * VehiQ — end-to-end API smoke test.
 *
 * Runs against a live server and a freshly seeded database (the test registers
 * one temporary vehicle and removes it again at the end):
 *
 *   npm run dev            # or: npm run build && npm run start   (terminal 1)
 *   npm run test:smoke     # (terminal 2)
 *
 * Environment:
 *   SMOKE_BASE_URL   default http://localhost:3000
 *   SMOKE_PASSWORD   default Vehiq#2026
 *
 * The script exits with code 1 if any check fails.
 */

const BASE = (process.env.SMOKE_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
const PASSWORD = process.env.SMOKE_PASSWORD || "Vehiq#2026";

let passed = 0;
const failures = [];

class Jar {
  constructor(name) {
    this.name = name;
    this.cookies = new Map();
  }
  store(res) {
    const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    for (const raw of list) {
      const pair = String(raw).split(";")[0];
      const idx = pair.indexOf("=");
      if (idx > 0) this.cookies.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
    }
  }
  get header() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

async function call(jar, method, path, { body, raw = false } = {}) {
  const headers = { Accept: raw ? "*/*" : "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (jar && jar.cookies.size > 0) headers.Cookie = jar.header;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
  if (jar) jar.store(res);
  const buf = new Uint8Array(await res.arrayBuffer());
  const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(buf);
  let data = null;
  if (!raw && text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  return { status: res.status, headers: res.headers, text, data, bytes: buf };
}

function check(name, cond, detail) {
  if (cond) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push({ name, detail });
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

function snippet(res, max = 180) {
  return `status=${res.status} body=${String(res.text).slice(0, max).replace(/\s+/g, " ")}`;
}

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

function addDaysStr(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function addMonthsStr(dateStr, months) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

async function login(email, expectedRole) {
  const jar = new Jar(expectedRole || email);
  const res = await call(jar, "POST", "/api/auth/login", { body: { email, password: PASSWORD } });
  check(
    `Login ${email} → 200 (${expectedRole})`,
    res.status === 200 && res.data?.ok === true && res.data?.user?.role === expectedRole && jar.cookies.size > 0,
    snippet(res),
  );
  return jar;
}

let createdVehicleId = null;

async function main() {
  // -------------------------------------------------------------------------
  section("1. Health & unauthenticated access");
  // -------------------------------------------------------------------------
  const health = await call(null, "GET", "/api/health");
  check(
    "GET /api/health → 200 status ok, ≥ 16 kendaraan",
    health.status === 200 && health.data?.status === "ok" && Number(health.data?.vehicles) >= 16,
    snippet(health),
  );

  const anonVehicles = await call(null, "GET", "/api/vehicles");
  check("GET /api/vehicles tanpa sesi → 401", anonVehicles.status === 401, snippet(anonVehicles));

  const anonExport = await call(null, "GET", "/api/reports/export?type=fleet");
  check("GET /api/reports/export tanpa sesi → 401", anonExport.status === 401, snippet(anonExport));

  const anonDash = await call(null, "GET", "/dashboard");
  check(
    "GET /dashboard tanpa sesi → redirect ke /login",
    [302, 303, 307, 308].includes(anonDash.status) && String(anonDash.headers.get("location") || "").includes("/login"),
    `status=${anonDash.status} location=${anonDash.headers.get("location")}`,
  );

  const loginPage = await call(null, "GET", "/login");
  check("GET /login → 200", loginPage.status === 200, `status=${loginPage.status}`);

  // -------------------------------------------------------------------------
  section("2. Authentication");
  // -------------------------------------------------------------------------
  const badJar = new Jar("bad");
  const badLogin = await call(badJar, "POST", "/api/auth/login", {
    body: { email: "admin@vehiq.id", password: "salah-total" },
  });
  check("Login dengan kata sandi salah → 401", badLogin.status === 401 && badJar.cookies.size === 0, snippet(badLogin));

  const admin = await login("admin@vehiq.id", "ADMIN");
  const gate = await login("gate@vehiq.id", "GATE");
  const branch = await login("branch@vehiq.id", "BRANCH_ADMIN");
  const mgmt = await login("mgmt@vehiq.id", "MANAGEMENT");

  const adminList = await call(admin, "GET", "/api/vehicles");
  const gateList = await call(gate, "GET", "/api/vehicles");
  const branchList = await call(branch, "GET", "/api/vehicles");
  const mgmtList = await call(mgmt, "GET", "/api/vehicles");

  const adminVehicles = adminList.data?.vehicles ?? [];
  const gateVehicles = gateList.data?.vehicles ?? [];
  const branchVehicles = branchList.data?.vehicles ?? [];
  const mgmtVehicles = mgmtList.data?.vehicles ?? [];

  check("Admin melihat seluruh 73 kendaraan seed", adminList.status === 200 && adminVehicles.length === 73, `count=${adminVehicles.length}`);

  const jktOp = adminVehicles.find((v) => v.plateNumber === "A 1693 ZU") ?? adminVehicles.find((v) => v.branchName === "BRJ" && v.ownershipType === "OPERATIONAL");
  const jktPersonal = adminVehicles.find((v) => v.branchName === "BRJ" && v.ownershipType === "PERSONAL");
  const jktPersonal2 = adminVehicles.find((v) => v.branchName === "BRJ" && v.ownershipType === "PERSONAL" && v.id !== jktPersonal?.id);
  const sbyOp = adminVehicles.find((v) => v.plateNumber === "A 1124 WH") ?? adminVehicles.find((v) => v.branchName === "BRA" && v.ownershipType === "OPERATIONAL");
  check(
    "Data seed referensi ditemukan (BRJ operasional, BRJ pribadi, BRA operasional)",
    Boolean(jktOp && jktPersonal && sbyOp),
    `jktOp=${jktOp?.id} jktPersonal=${jktPersonal?.id} sbyOp=${sbyOp?.id}`,
  );

  // -------------------------------------------------------------------------
  section("3. Role-based scope: daftar kendaraan");
  // -------------------------------------------------------------------------
  check(
    "Gate hanya melihat kendaraan operasional & logistik cabang BRJ",
    gateList.status === 200 &&
      gateVehicles.length > 0 &&
      gateVehicles.length < branchVehicles.length &&
      gateVehicles.every((v) => v.branchName === "BRJ" && (v.ownershipType === "OPERATIONAL" || v.ownershipType === "LOGISTIC")),
    `count=${gateVehicles.length} plates=${gateVehicles.map((v) => v.plateNumber).join(", ")}`,
  );
  check(
    "Branch admin melihat seluruh kendaraan (operasional + logistik + pribadi) cabang BRJ",
    branchList.status === 200 &&
      branchVehicles.length > gateVehicles.length &&
      branchVehicles.every((v) => v.branchName === "BRJ") &&
      branchVehicles.some((v) => v.ownershipType === "PERSONAL"),
    `count=${branchVehicles.length}`,
  );
  check(
    "Management melihat seluruh cabang (sama dengan admin)",
    mgmtList.status === 200 && mgmtVehicles.length === adminVehicles.length,
    `mgmt=${mgmtVehicles.length} admin=${adminVehicles.length}`,
  );
  check(
    "Branch admin tidak melihat kendaraan cabang Surabaya",
    sbyOp ? branchVehicles.every((v) => v.id !== sbyOp.id) : false,
  );

  // -------------------------------------------------------------------------
  section("4. Detail kendaraan & batas akses baca");
  // -------------------------------------------------------------------------
  const gatePersonal = await call(gate, "GET", `/api/vehicles/${jktPersonal.id}`);
  check("Gate GET kendaraan pribadi di cabangnya → 403", gatePersonal.status === 403, snippet(gatePersonal));

  const gateSby = await call(gate, "GET", `/api/vehicles/${sbyOp.id}`);
  check("Gate GET kendaraan cabang lain → 403", gateSby.status === 403, snippet(gateSby));

  const branchSby = await call(branch, "GET", `/api/vehicles/${sbyOp.id}`);
  check("Branch admin GET kendaraan cabang lain → 403", branchSby.status === 403, snippet(branchSby));

  const branchSbyPatch = await call(branch, "PATCH", `/api/vehicles/${sbyOp.id}`, { body: {} });
  check("Branch admin PATCH kendaraan cabang lain → 403", branchSbyPatch.status === 403, snippet(branchSbyPatch));

  const mgmtPatch = await call(mgmt, "PATCH", `/api/vehicles/${jktOp.id}`, { body: {} });
  check("Management PATCH kendaraan → 403 (read-only)", mgmtPatch.status === 403, snippet(mgmtPatch));

  const branchPatch = await call(branch, "PATCH", `/api/vehicles/${jktOp.id}`, { body: {} });
  check("Branch admin PATCH body kosong lolos izin lalu gagal validasi → 400", branchPatch.status === 400, snippet(branchPatch));

  const gateDeletePersonal = await call(gate, "DELETE", `/api/vehicles/${jktPersonal.id}`);
  check("Gate DELETE kendaraan pribadi di cabangnya → 403", gateDeletePersonal.status === 403, snippet(gateDeletePersonal));

  const branchDelete = await call(branch, "DELETE", `/api/vehicles/${jktOp.id}`);
  check("Branch admin DELETE kendaraan → 403", branchDelete.status === 403, snippet(branchDelete));

  const mgmtDelete = await call(mgmt, "DELETE", `/api/vehicles/${jktOp.id}`);
  check("Management DELETE kendaraan → 403", mgmtDelete.status === 403, snippet(mgmtDelete));

  // -------------------------------------------------------------------------
  section("5. Cek duplikat nomor polisi");
  // -------------------------------------------------------------------------
  const dupCheck = await call(gate, "GET", `/api/vehicles/check?plate=${encodeURIComponent("a 1693 zu")}`);
  check(
    "Check plate 'a 1693 zu' → valid, tidak tersedia, terdeteksi A 1693 ZU",
    dupCheck.status === 200 && dupCheck.data?.valid === true && dupCheck.data?.available === false && dupCheck.data?.existing?.plateNumber === "A 1693 ZU",
    snippet(dupCheck),
  );

  // -------------------------------------------------------------------------
  section("6. Registrasi kendaraan (Branch Admin) + QR generation");
  // -------------------------------------------------------------------------
  const rand = String(Date.now()).slice(-4);
  const newPlate = `B ${rand} QA`;
  const vehicleBody = {
    plateNumber: newPlate.toLowerCase(),
    brand: "Toyota",
    model: "Rush",
    variant: "1.5 G AT",
    year: 2023,
    color: "Hitam Metalik",
    vehicleType: "CAR",
    ownershipType: "OPERATIONAL",
    branchId: 1,
    assignedUserName: "Smoke Tester",
    assignedUserPhone: "0812-3456-7890",
    assignedUserEmail: "smoke.tester@vehiq.id",
    status: "ACTIVE",
    currentOdometer: 10000,
    serviceIntervalKm: 5000,
    serviceIntervalMonths: 6,
    nextServiceOdometer: 15000,
    nextServiceDate: addDaysStr(today, 20),
    notes: "Kendaraan sementara dari smoke test otomatis.",
    documents: [
      {
        type: "STNK",
        documentNumber: `STNK-SMOKE-${rand}`,
        expiryDate: addDaysStr(today, 180),
        reminderDays: 30,
        notes: "STNK sementara smoke test",
      },
    ],
  };

  const availCheck = await call(branch, "GET", `/api/vehicles/check?plate=${encodeURIComponent(newPlate)}`);
  check(
    `Check plate ${newPlate} → tersedia`,
    availCheck.status === 200 && availCheck.data?.available === true && availCheck.data?.valid === true,
    snippet(availCheck),
  );

  const createRes = await call(branch, "POST", "/api/vehicles", { body: vehicleBody });
  const vehicleId = createRes.data?.id;
  const qrToken = createRes.data?.qrToken;
  if (createRes.status === 201 && Number.isInteger(vehicleId)) createdVehicleId = vehicleId;
  check(
    "Branch admin POST /api/vehicles → 201 + id, qrToken, plateNumber terkanonikalisasi",
    createRes.status === 201 && Number.isInteger(vehicleId) && typeof qrToken === "string" && qrToken.length >= 12 && createRes.data?.plateNumber === newPlate,
    snippet(createRes),
  );

  const dupCreate = await call(branch, "POST", "/api/vehicles", { body: vehicleBody });
  check(
    "Registrasi ulang plat yang sama → 409 field plateNumber",
    dupCreate.status === 409 && dupCreate.data?.field === "plateNumber",
    snippet(dupCreate),
  );

  const gatePersonalCreate = await call(gate, "POST", "/api/vehicles", {
    body: { ...vehicleBody, plateNumber: `B ${rand} QB`, ownershipType: "PERSONAL" },
  });
  check("Gate registrasi kendaraan pribadi → 403", gatePersonalCreate.status === 403, snippet(gatePersonalCreate));

  const gateOtherBranch = await call(gate, "POST", "/api/vehicles", {
    body: { ...vehicleBody, plateNumber: `B ${rand} QC`, branchId: 2 },
  });
  check("Gate registrasi kendaraan cabang lain → 403", gateOtherBranch.status === 403, snippet(gateOtherBranch));

  const mgmtCreate = await call(mgmt, "POST", "/api/vehicles", {
    body: { ...vehicleBody, plateNumber: `B ${rand} QD` },
  });
  check("Management POST /api/vehicles → 403", mgmtCreate.status === 403, snippet(mgmtCreate));

  // -------------------------------------------------------------------------
  section("7. QR code, pemindaian & scope scan");
  // -------------------------------------------------------------------------
  const qrJson = await call(branch, "GET", `/api/vehicles/${vehicleId}/qr?format=json`);
  const expectedUrl = `${BASE}/scan/${qrToken}`;
  check(
    "GET QR JSON → url = {origin}/scan/{token}",
    qrJson.status === 200 && qrJson.data?.token === qrToken && qrJson.data?.url === expectedUrl && qrJson.data?.plateNumber === newPlate,
    snippet(qrJson),
  );

  const qrPng = await call(gate, "GET", `/api/vehicles/${vehicleId}/qr?v=${qrToken}`, { raw: true });
  check(
    "Gate GET PNG QR kendaraan operasional → 200 image/png",
    qrPng.status === 200 && String(qrPng.headers.get("content-type") || "").startsWith("image/png") && qrPng.bytes.length > 500,
    `status=${qrPng.status} type=${qrPng.headers.get("content-type")} bytes=${qrPng.bytes.length}`,
  );

  const qrJsonGate = await call(gate, "GET", `/api/vehicles/${vehicleId}/qr?format=json`);
  check("Gate GET QR JSON kendaraan operasional cabangnya → 200", qrJsonGate.status === 200, snippet(qrJsonGate));

  const scanPlate = await call(gate, "POST", "/api/scan", { body: { code: newPlate.toLowerCase().replace(/\s+/g, " "), via: "MANUAL_PLATE" } });
  check(
    "Gate scan via nomor polisi → 200, vehicleId & token cocok",
    scanPlate.status === 200 && scanPlate.data?.vehicleId === vehicleId && scanPlate.data?.token === qrToken && scanPlate.data?.method === "MANUAL_PLATE",
    snippet(scanPlate),
  );

  const scanUrl = await call(gate, "POST", "/api/scan", { body: { code: expectedUrl, via: "QR_CAMERA" } });
  check(
    "Gate scan URL QR (kamera) → 200, method QR_CAMERA",
    scanUrl.status === 200 && scanUrl.data?.vehicleId === vehicleId && scanUrl.data?.method === "QR_CAMERA",
    snippet(scanUrl),
  );

  const scanToken = await call(mgmt, "POST", "/api/scan", { body: { code: qrToken, via: "MANUAL_TOKEN", log: false, detail: true } });
  check(
    "Management resolve token dengan detail=true → 200 + data kendaraan live",
    scanToken.status === 200 &&
      scanToken.data?.vehicleId === vehicleId &&
      scanToken.data?.vehicle?.plateNumber === newPlate &&
      scanToken.data?.vehicle?.documents?.length === 1 &&
      scanToken.data?.vehicle?.perms?.canResolveIssue === true,
    snippet(scanToken),
  );

  const scanUnknown = await call(gate, "POST", "/api/scan", { body: { code: "Z 9999 ZZ", via: "MANUAL_PLATE" } });
  check("Scan nomor polisi tidak terdaftar → 404", scanUnknown.status === 404, snippet(scanUnknown));

  const scanUnknownToken = await call(gate, "POST", "/api/scan", { body: { code: "tokenpalsu1234567890", via: "MANUAL_TOKEN" } });
  check("Scan token tidak terdaftar → 404", scanUnknownToken.status === 404, snippet(scanUnknownToken));

  const scanOutScope = await call(gate, "POST", "/api/scan", { body: { code: "A 1124 WH", via: "MANUAL_PLATE" } });
  check("Gate scan kendaraan cabang lain → 403", scanOutScope.status === 403, snippet(scanOutScope));

  const scanPersonal = await call(gate, "POST", "/api/scan", { body: { code: jktPersonal.plateNumber, via: "MANUAL_PLATE" } });
  check("Gate scan kendaraan pribadi di cabangnya → 403", scanPersonal.status === 403, snippet(scanPersonal));

  // -------------------------------------------------------------------------
  section("8. Odometer & evaluasi servis");
  // -------------------------------------------------------------------------
  const odoLow = await call(gate, "POST", `/api/vehicles/${vehicleId}/odometer`, {
    body: { reading: 9500, readingDate: today, notes: "terlalu kecil" },
  });
  check(
    "Odometer lebih kecil dari pembacaan terakhir → 400 field reading",
    odoLow.status === 400 && odoLow.data?.field === "reading",
    snippet(odoLow),
  );

  const odoFuture = await call(gate, "POST", `/api/vehicles/${vehicleId}/odometer`, {
    body: { reading: 10600, readingDate: addDaysStr(today, 1) },
  });
  check(
    "Odometer dengan tanggal masa depan → 400 field readingDate",
    odoFuture.status === 400 && odoFuture.data?.field === "readingDate",
    snippet(odoFuture),
  );

  const odoOk = await call(gate, "POST", `/api/vehicles/${vehicleId}/odometer`, {
    body: { reading: 10500, readingDate: today, notes: "Pembacaan gate smoke test", source: "QR_SCAN" },
  });
  check(
    "Gate update odometer 10.500 km → 200, currentOdometer = 10500",
    odoOk.status === 200 && odoOk.data?.ok === true && odoOk.data?.currentOdometer === 10500,
    snippet(odoOk),
  );

  const odoMgmt = await call(mgmt, "POST", `/api/vehicles/${vehicleId}/odometer`, {
    body: { reading: 20000, readingDate: today },
  });
  check("Management update odometer → 403", odoMgmt.status === 403, snippet(odoMgmt));

  const expectedNextDate = addMonthsStr(today, 6);
  const serviceRes = await call(gate, "POST", `/api/vehicles/${vehicleId}/services`, {
    body: {
      serviceDate: today,
      odometer: 10600,
      serviceType: "PERIODIC",
      description: "Servis berkala 10.000 km (smoke test)",
      workshop: "Bengkel Mitra Smoke",
      cost: 450000,
    },
  });
  const serviceId = serviceRes.data?.id;
  check(
    "Gate catat servis 10.600 km → 201, jadwal berikutnya = 15.600 km & +6 bulan",
    serviceRes.status === 201 &&
      serviceRes.data?.scheduleUpdated === true &&
      serviceRes.data?.currentOdometer === 10600 &&
      serviceRes.data?.nextServiceOdometer === 15600 &&
      serviceRes.data?.nextServiceDate === expectedNextDate,
    `${snippet(serviceRes)} expectedNextDate=${expectedNextDate}`,
  );

  const mgmtService = await call(mgmt, "POST", `/api/vehicles/${vehicleId}/services`, {
    body: { serviceDate: today, odometer: 20000, serviceType: "REPAIR", description: "Tidak boleh", cost: 0 },
  });
  check("Management catat servis → 403", mgmtService.status === 403, snippet(mgmtService));

  const gateDeleteService = await call(gate, "DELETE", `/api/vehicles/${vehicleId}/services/${serviceId}`);
  check("Gate hapus catatan servis → 403", gateDeleteService.status === 403, snippet(gateDeleteService));

  const detailAfterService = await call(admin, "GET", `/api/vehicles/${vehicleId}`);
  const dv = detailAfterService.data?.vehicle;
  check(
    "Detail kendaraan setelah servis: odometer 10.600, target 15.600, jadwal +6 bln, riwayat & pembacaan tercatat",
    detailAfterService.status === 200 &&
      dv?.currentOdometer === 10600 &&
      dv?.nextServiceOdometer === 15600 &&
      dv?.nextServiceDate === expectedNextDate &&
      dv?.lastServiceDate === today &&
      dv?.lastServiceOdometer === 10600 &&
      dv?.serviceRecords?.some((s) => s.id === serviceId) === true &&
      dv?.odometerReadings?.some((r) => r.source === "SERVICE" && r.reading === 10600) === true &&
      dv?.odometerReadings?.some((r) => r.source === "QR_SCAN" && r.reading === 10500) === true,
    `status=${detailAfterService.status} odo=${dv?.currentOdometer} nextOdo=${dv?.nextServiceOdometer} nextDate=${dv?.nextServiceDate}`,
  );

  // -------------------------------------------------------------------------
  section("9. Dokumen");
  // -------------------------------------------------------------------------
  const gateAddDoc = await call(gate, "POST", `/api/vehicles/${vehicleId}/documents`, {
    body: { type: "INSURANCE", documentNumber: "POL-SMOKE-0001", expiryDate: addDaysStr(today, 100), reminderDays: 30 },
  });
  check("Gate tambah dokumen → 403", gateAddDoc.status === 403, snippet(gateAddDoc));

  const dupDoc = await call(branch, "POST", `/api/vehicles/${vehicleId}/documents`, {
    body: { type: "STNK", documentNumber: "STNK-DUP-0001", expiryDate: addDaysStr(today, 100), reminderDays: 30 },
  });
  check("Tambah STNK kedua untuk kendaraan yang sama → 409 field type", dupDoc.status === 409 && dupDoc.data?.field === "type", snippet(dupDoc));

  const addDoc = await call(branch, "POST", `/api/vehicles/${vehicleId}/documents`, {
    body: { type: "INSURANCE", documentNumber: "POL-SMOKE-0001", expiryDate: addDaysStr(today, 20), reminderDays: 30, notes: "Asuransi smoke test" },
  });
  const docId = addDoc.data?.id;
  check("Branch admin tambah dokumen asuransi → 201", addDoc.status === 201 && Number.isInteger(docId), snippet(addDoc));

  const detailAfterDoc = await call(branch, "GET", `/api/vehicles/${vehicleId}`);
  const addedDoc = detailAfterDoc.data?.vehicle?.documents?.find((d) => d.id === docId);
  check(
    "Dokumen baru berstatus DUE_SOON (sisa 20 hari, pengingat H-30)",
    addedDoc?.level === "DUE_SOON" && addedDoc?.daysRemaining === 20,
    `level=${addedDoc?.level} days=${addedDoc?.daysRemaining}`,
  );

  const gatePatchDoc = await call(gate, "PATCH", `/api/vehicles/${vehicleId}/documents/${docId}`, {
    body: { type: "INSURANCE", documentNumber: "POL-SMOKE-0001", expiryDate: addDaysStr(today, 200), reminderDays: 30 },
  });
  check("Gate ubah dokumen → 403", gatePatchDoc.status === 403, snippet(gatePatchDoc));

  const patchDoc = await call(branch, "PATCH", `/api/vehicles/${vehicleId}/documents/${docId}`, {
    body: { type: "INSURANCE", documentNumber: "POL-SMOKE-0001", expiryDate: addDaysStr(today, 200), reminderDays: 30, notes: "Diperpanjang" },
  });
  check("Branch admin perpanjang dokumen → 200", patchDoc.status === 200 && patchDoc.data?.ok === true, snippet(patchDoc));

  const detailAfterDoc2 = await call(branch, "GET", `/api/vehicles/${vehicleId}`);
  const renewedDoc = detailAfterDoc2.data?.vehicle?.documents?.find((d) => d.id === docId);
  check("Dokumen setelah diperpanjang berstatus OK (sisa 200 hari)", renewedDoc?.level === "OK" && renewedDoc?.daysRemaining === 200, `level=${renewedDoc?.level} days=${renewedDoc?.daysRemaining}`);

  const delDoc = await call(branch, "DELETE", `/api/vehicles/${vehicleId}/documents/${docId}`);
  const detailAfterDoc3 = await call(branch, "GET", `/api/vehicles/${vehicleId}`);
  check(
    "Branch admin hapus dokumen → 200 dan dokumen hilang dari detail",
    delDoc.status === 200 && detailAfterDoc3.data?.vehicle?.documents?.every((d) => d.id !== docId) === true,
    snippet(delDoc),
  );

  // -------------------------------------------------------------------------
  section("10. Masalah kendaraan & alur resolusi");
  // -------------------------------------------------------------------------
  const gateIssue = await call(gate, "POST", `/api/vehicles/${vehicleId}/issues`, {
    body: { title: "Smoke: setir bergetar", description: "Setir bergetar saat kecepatan tinggi di jalan tol.", severity: "HIGH" },
  });
  const issueId = gateIssue.data?.id;
  check("Gate laporkan masalah → 201", gateIssue.status === 201 && Number.isInteger(issueId), snippet(gateIssue));

  const mgmtIssue = await call(mgmt, "POST", `/api/vehicles/${vehicleId}/issues`, {
    body: { title: "Smoke: tidak boleh", description: "Management tidak boleh melaporkan masalah.", severity: "LOW" },
  });
  check("Management laporkan masalah → 403", mgmtIssue.status === 403, snippet(mgmtIssue));

  const branchNotif = await call(branch, "GET", "/api/notifications");
  check(
    "Branch admin menerima notifikasi masalah baru",
    branchNotif.status === 200 &&
      (branchNotif.data?.notifications ?? []).some((n) => n.type === "ISSUE" && n.vehicleId === vehicleId && String(n.title).startsWith("Masalah baru")),
    `status=${branchNotif.status}`,
  );

  const gateResolve = await call(gate, "PATCH", `/api/vehicles/${vehicleId}/issues/${issueId}`, {
    body: { status: "RESOLVED", resolutionNote: "Coba selesaikan dari gate." },
  });
  check("Gate ubah status masalah → 403", gateResolve.status === 403, snippet(gateResolve));

  const branchResolve = await call(branch, "PATCH", `/api/vehicles/${vehicleId}/issues/${issueId}`, {
    body: { status: "IN_REVIEW", resolutionNote: null },
  });
  check("Branch admin tinjau masalah → 200 status IN_REVIEW", branchResolve.status === 200 && branchResolve.data?.status === "IN_REVIEW", snippet(branchResolve));

  const mgmtResolveNoNote = await call(mgmt, "PATCH", `/api/vehicles/${vehicleId}/issues/${issueId}`, {
    body: { status: "RESOLVED", resolutionNote: "" },
  });
  check(
    "Management RESOLVED tanpa catatan penyelesaian → 400 field resolutionNote",
    mgmtResolveNoNote.status === 400 && mgmtResolveNoNote.data?.field === "resolutionNote",
    snippet(mgmtResolveNoNote),
  );

  const mgmtResolve = await call(mgmt, "PATCH", `/api/vehicles/${vehicleId}/issues/${issueId}`, {
    body: { status: "RESOLVED", resolutionNote: "Sudah balancing & spooring di bengkel mitra." },
  });
  check("Management RESOLVED dengan catatan → 200", mgmtResolve.status === 200 && mgmtResolve.data?.status === "RESOLVED", snippet(mgmtResolve));

  const detailAfterIssue = await call(branch, "GET", `/api/vehicles/${vehicleId}`);
  const resolvedIssue = detailAfterIssue.data?.vehicle?.issues?.find((i) => i.id === issueId);
  check(
    "Detail menampilkan masalah RESOLVED beserta catatan penyelesaian",
    resolvedIssue?.status === "RESOLVED" && resolvedIssue?.resolutionNote === "Sudah balancing & spooring di bengkel mitra.",
    `status=${resolvedIssue?.status}`,
  );

  const gateNotif = await call(gate, "GET", "/api/notifications");
  check(
    "Pelapor (gate) menerima notifikasi perubahan status masalah",
    gateNotif.status === 200 &&
      (gateNotif.data?.notifications ?? []).some((n) => n.type === "ISSUE" && n.vehicleId === vehicleId && String(n.title).startsWith("Status masalah diperbarui")),
    `status=${gateNotif.status}`,
  );

  // -------------------------------------------------------------------------
  section("11. Tindak lanjut & notifikasi");
  // -------------------------------------------------------------------------
  const gateFollowUp = await call(gate, "POST", "/api/follow-ups", {
    body: { vehicleId, category: "MAINTENANCE", title: "Smoke: tidak boleh", status: "OPEN" },
  });
  check("Gate buat tindak lanjut → 403", gateFollowUp.status === 403, snippet(gateFollowUp));

  const followUpBody = {
    vehicleId,
    category: "MAINTENANCE",
    title: "Smoke: verifikasi servis berkala",
    notes: "Pastikan jadwal servis berikutnya tercatat di passport.",
    picUserId: null,
    dueDate: addDaysStr(today, 7),
    status: "OPEN",
  };
  const mgmtFollowUp = await call(mgmt, "POST", "/api/follow-ups", { body: followUpBody });
  const followUpId = mgmtFollowUp.data?.id;
  check("Management buat tindak lanjut → 201", mgmtFollowUp.status === 201 && Number.isInteger(followUpId), snippet(mgmtFollowUp));

  const gatePatchFollowUp = await call(gate, "PATCH", `/api/follow-ups/${followUpId}`, {
    body: { ...followUpBody, status: "DONE" },
  });
  check("Gate perbarui tindak lanjut → 403", gatePatchFollowUp.status === 403, snippet(gatePatchFollowUp));

  const adminDoneFollowUp = await call(admin, "PATCH", `/api/follow-ups/${followUpId}`, {
    body: { ...followUpBody, notes: "Diverifikasi oleh admin.", status: "DONE" },
  });
  check("Admin tandai tindak lanjut selesai → 200 status DONE", adminDoneFollowUp.status === 200 && adminDoneFollowUp.data?.status === "DONE", snippet(adminDoneFollowUp));

  const detailAfterFollowUp = await call(admin, "GET", `/api/vehicles/${vehicleId}`);
  const doneFollowUp = detailAfterFollowUp.data?.vehicle?.followUps?.find((f) => f.id === followUpId);
  check(
    "Detail menampilkan tindak lanjut DONE yang diperbarui admin",
    doneFollowUp?.status === "DONE" && doneFollowUp?.updatedByName === "Raka Pradipta",
    `status=${doneFollowUp?.status} updatedBy=${doneFollowUp?.updatedByName}`,
  );

  const mgmtNotif = await call(mgmt, "GET", "/api/notifications");
  check(
    "Pembuat tindak lanjut (management) menerima notifikasi pembaruan",
    mgmtNotif.status === 200 && (mgmtNotif.data?.notifications ?? []).some((n) => n.type === "FOLLOWUP" && n.vehicleId === vehicleId),
    `status=${mgmtNotif.status}`,
  );

  // -------------------------------------------------------------------------
  section("12. Pengingat (notifikasi in-app)");
  // -------------------------------------------------------------------------
  const gateReminder = await call(gate, "POST", `/api/vehicles/${vehicleId}/reminders`, {
    body: { category: "MAINTENANCE", message: "Tidak boleh." },
  });
  check("Gate kirim pengingat → 403", gateReminder.status === 403, snippet(gateReminder));

  const reminder = await call(mgmt, "POST", `/api/vehicles/${vehicleId}/reminders`, {
    body: { category: "MAINTENANCE", message: "Mohon segera cek servis berkala (smoke test)." },
  });
  check(
    "Management kirim pengingat → 200 minimal 1 penerima",
    reminder.status === 200 && reminder.data?.ok === true && Number(reminder.data?.recipients) >= 1,
    snippet(reminder),
  );

  const gateNotifAfterReminder = await call(gate, "GET", "/api/notifications");
  const branchNotifAfterReminder = await call(branch, "GET", "/api/notifications");
  const hasReminder = (res) =>
    (res.data?.notifications ?? []).some(
      (n) => n.type === "REMINDER" && n.vehicleId === vehicleId && String(n.message).includes("smoke test"),
    );
  check(
    "Gate & Branch admin cabang menerima notifikasi REMINDER",
    hasReminder(gateNotifAfterReminder) && hasReminder(branchNotifAfterReminder),
    `gate=${hasReminder(gateNotifAfterReminder)} branch=${hasReminder(branchNotifAfterReminder)}`,
  );

  // -------------------------------------------------------------------------
  section("13. Rotasi QR");
  // -------------------------------------------------------------------------
  const branchRotate = await call(branch, "POST", `/api/vehicles/${vehicleId}/rotate-qr`);
  check("Branch admin rotasi QR → 403", branchRotate.status === 403, snippet(branchRotate));

  const adminRotate = await call(admin, "POST", `/api/vehicles/${vehicleId}/rotate-qr`);
  const newToken = adminRotate.data?.qrToken;
  check(
    "Admin rotasi QR → 200, token baru berbeda",
    adminRotate.status === 200 && typeof newToken === "string" && newToken.length >= 12 && newToken !== qrToken,
    snippet(adminRotate),
  );

  const scanOldToken = await call(admin, "POST", "/api/scan", { body: { code: qrToken, via: "MANUAL_TOKEN" } });
  check("Token QR lama setelah rotasi → 404", scanOldToken.status === 404, snippet(scanOldToken));

  const scanNewToken = await call(gate, "POST", "/api/scan", { body: { code: newToken, via: "MANUAL_TOKEN" } });
  check(
    "Token QR baru dapat dipindai gate → 200 & token baru",
    scanNewToken.status === 200 && scanNewToken.data?.vehicleId === vehicleId && scanNewToken.data?.token === newToken,
    snippet(scanNewToken),
  );

  const qrJsonAfter = await call(branch, "GET", `/api/vehicles/${vehicleId}/qr?format=json`);
  check(
    "QR JSON mengikuti token terbaru setelah rotasi",
    qrJsonAfter.status === 200 && qrJsonAfter.data?.url === `${BASE}/scan/${newToken}`,
    snippet(qrJsonAfter),
  );

  // -------------------------------------------------------------------------
  section("14. Ekspor CSV & laporan");
  // -------------------------------------------------------------------------
  const exportTypes = [
    { type: "fleet", marker: newPlate },
    { type: "maintenance", marker: newPlate },
    { type: "documents", marker: newPlate },
  ];
  for (const ex of exportTypes) {
    const res = await call(mgmt, "GET", `/api/reports/export?type=${ex.type}`, { raw: true });
    const hasBom = res.bytes.length >= 3 && res.bytes[0] === 0xef && res.bytes[1] === 0xbb && res.bytes[2] === 0xbf;
    check(
      `Management ekspor ${ex.type}.csv → 200, text/csv, UTF-8 BOM, memuat kendaraan uji`,
      res.status === 200 &&
        String(res.headers.get("content-type") || "").startsWith("text/csv") &&
        String(res.headers.get("content-disposition") || "").includes("attachment") &&
        hasBom &&
        res.text.includes(ex.marker),
      `status=${res.status} type=${res.headers.get("content-type")} bom=${hasBom} size=${res.bytes.length}`,
    );
  }
  const adminExport = await call(admin, "GET", "/api/reports/export?type=fleet", { raw: true });
  check("Admin ekspor fleet.csv → 200 + BOM", adminExport.status === 200 && adminExport.bytes[0] === 0xef, `status=${adminExport.status}`);
  const gateExport = await call(gate, "GET", "/api/reports/export?type=fleet", { raw: true });
  check("Gate ekspor laporan → 403", gateExport.status === 403, `status=${gateExport.status}`);
  const branchExport = await call(branch, "GET", "/api/reports/export?type=documents", { raw: true });
  check("Branch admin ekspor laporan → 403", branchExport.status === 403, `status=${branchExport.status}`);
  const badExport = await call(mgmt, "GET", "/api/reports/export?type=unknown", { raw: true });
  check("Ekspor tipe tidak dikenal → 400", badExport.status === 400, `status=${badExport.status}`);

  const usersMgmt = await call(mgmt, "GET", "/api/users");
  check("Management GET /api/users → 200 (≥ 10 pengguna)", usersMgmt.status === 200 && (usersMgmt.data?.users?.length ?? 0) >= 10, `status=${usersMgmt.status}`);
  const usersGate = await call(gate, "GET", "/api/users");
  check("Gate GET /api/users → 403", usersGate.status === 403, snippet(usersGate));

  // -------------------------------------------------------------------------
  section("15. Halaman (SSR) & guard peran");
  // -------------------------------------------------------------------------
  const pageChecks = [
    { jar: gate, path: "/dashboard", label: "Gate /dashboard", status: 200 },
    { jar: gate, path: "/vehicles", label: "Gate /vehicles", status: 200 },
    { jar: gate, path: "/vehicles/new", label: "Gate /vehicles/new", status: 200 },
    { jar: gate, path: "/scan", label: "Gate /scan", status: 200 },
    { jar: gate, path: "/maintenance", label: "Gate /maintenance", status: 200 },
    { jar: gate, path: "/documents", label: "Gate /documents", status: 200 },
    { jar: gate, path: "/follow-ups", label: "Gate /follow-ups", status: 200 },
    { jar: branch, path: "/dashboard", label: "Branch /dashboard", status: 200 },
    { jar: branch, path: "/vehicles/new", label: "Branch /vehicles/new", status: 200 },
    { jar: mgmt, path: "/dashboard", label: "Management /dashboard", status: 200 },
    { jar: mgmt, path: "/reports", label: "Management /reports", status: 200 },
    { jar: admin, path: "/activity", label: "Admin /activity", status: 200 },
    { jar: admin, path: "/reports", label: "Admin /reports", status: 200 },
    { jar: branch, path: `/vehicles/${vehicleId}`, label: "Branch detail kendaraan uji", status: 200 },
    { jar: branch, path: `/vehicles/${vehicleId}/qr`, label: "Branch kartu QR cetak", status: 200 },
    { jar: gate, path: `/scan/${newToken}`, label: "Gate passport /scan/[token]", status: 200 },
    { jar: gate, path: `/vehicles/${vehicleId}`, label: "Gate detail kendaraan operasional", status: 200 },
  ];
  for (const p of pageChecks) {
    const res = await call(p.jar, "GET", p.path);
    check(`${p.label} → ${p.status}`, res.status === p.status, `status=${res.status}`);
  }

  const qrPage = await call(branch, "GET", `/vehicles/${vehicleId}/qr`);
  check(
    "Halaman cetak QR memuat nomor polisi, QR, dan tautan passport",
    qrPage.status === 200 && qrPage.text.includes(newPlate) && qrPage.text.includes("Cetak Kartu QR") && qrPage.text.includes(`/scan/${newToken}`),
    `status=${qrPage.status}`,
  );

  const reportRedirect = await call(branch, "GET", "/reports");
  check(
    "Branch /reports → redirect ke /dashboard",
    [302, 303, 307, 308].includes(reportRedirect.status) && String(reportRedirect.headers.get("location") || "").includes("/dashboard"),
    `status=${reportRedirect.status} location=${reportRedirect.headers.get("location")}`,
  );
  const gateActivity = await call(gate, "GET", "/activity");
  check(
    "Gate /activity → redirect ke /dashboard",
    [302, 303, 307, 308].includes(gateActivity.status) && String(gateActivity.headers.get("location") || "").includes("/dashboard"),
    `status=${gateActivity.status} location=${gateActivity.headers.get("location")}`,
  );
  const mgmtActivity = await call(mgmt, "GET", "/activity");
  check(
    "Management /activity → redirect ke /dashboard",
    [302, 303, 307, 308].includes(mgmtActivity.status) && String(mgmtActivity.headers.get("location") || "").includes("/dashboard"),
    `status=${mgmtActivity.status} location=${mgmtActivity.headers.get("location")}`,
  );
  const gateSbyPage = await call(gate, "GET", `/vehicles/${sbyOp.id}`);
  check(
    "Gate buka halaman kendaraan cabang lain → redirect",
    [302, 303, 307, 308].includes(gateSbyPage.status),
    `status=${gateSbyPage.status} location=${gateSbyPage.headers.get("location")}`,
  );
  const passportSby = await call(gate, "GET", `/scan/${adminVehicles.length ? "tidak-ada-token-123456" : "x"}`);
  check("Passport token tidak dikenal tetap merender halaman (status 200, ditangani di klien)", passportSby.status === 200, `status=${passportSby.status}`);
  const notFoundPage = await call(admin, "GET", "/halaman-yang-tidak-ada");
  check("Rute tidak dikenal → 404 dengan halaman kustom", notFoundPage.status === 404 && notFoundPage.text.includes("tidak ditemukan"), `status=${notFoundPage.status}`);

  // -------------------------------------------------------------------------
  section("16. Hapus catatan servis (recompute jadwal) & bersih-bersih");
  // -------------------------------------------------------------------------
  const delService = await call(branch, "DELETE", `/api/vehicles/${vehicleId}/services/${serviceId}`);
  const detailAfterDelService = await call(branch, "GET", `/api/vehicles/${vehicleId}`);
  const dv2 = detailAfterDelService.data?.vehicle;
  check(
    "Branch admin hapus servis terakhir → 200, riwayat servis kosong, field servis terakhir dikosongkan, target jadwal tetap",
    delService.status === 200 &&
      dv2?.serviceRecords?.length === 0 &&
      dv2?.lastServiceDate === null &&
      dv2?.lastServiceOdometer === null &&
      dv2?.nextServiceOdometer === 15600 &&
      dv2?.nextServiceDate === expectedNextDate &&
      dv2?.currentOdometer === 10600,
    `${snippet(delService)} lastService=${dv2?.lastServiceDate} lastOdo=${dv2?.lastServiceOdometer} nextOdo=${dv2?.nextServiceOdometer} nextDate=${dv2?.nextServiceDate} odo=${dv2?.currentOdometer}`,
  );

  // Gate boleh menghapus kendaraan operasional di cabangnya sendiri.
  const gateCleanup = await call(gate, "DELETE", `/api/vehicles/${vehicleId}`);
  if (gateCleanup.status === 200) createdVehicleId = null;
  check(
    "Gate hapus kendaraan operasional di cabangnya (kendaraan uji) → 200",
    gateCleanup.status === 200 && gateCleanup.data?.deleted === true,
    snippet(gateCleanup),
  );
  const gone = await call(admin, "GET", `/api/vehicles/${vehicleId}`);
  check("Kendaraan uji tidak lagi ditemukan → 404", gone.status === 404, snippet(gone));

  // Admin juga boleh menghapus kendaraan (diuji dengan kendaraan uji kedua).
  const adminPlate = `B ${rand} QE`;
  const adminCreate = await call(admin, "POST", "/api/vehicles", {
    body: {
      ...vehicleBody,
      plateNumber: adminPlate,
      documents: [{ ...vehicleBody.documents[0], documentNumber: `STNK-SMOKE-${rand}-A` }],
    },
  });
  const adminVehicleId = adminCreate.data?.id;
  if (adminCreate.status === 201 && Number.isInteger(adminVehicleId)) createdVehicleId = adminVehicleId;
  check(
    "Admin registrasi kendaraan uji kedua → 201",
    adminCreate.status === 201 && Number.isInteger(adminVehicleId) && adminCreate.data?.plateNumber === adminPlate,
    snippet(adminCreate),
  );
  const cleanup = await call(admin, "DELETE", `/api/vehicles/${adminVehicleId}`);
  if (cleanup.status === 200) createdVehicleId = null;
  check("Admin hapus kendaraan uji kedua → 200", cleanup.status === 200 && cleanup.data?.deleted === true, snippet(cleanup));
  const gone2 = await call(admin, "GET", `/api/vehicles/${adminVehicleId}`);
  check("Kendaraan uji kedua tidak lagi ditemukan → 404", gone2.status === 404, snippet(gone2));

  const afterDeleteCount = await call(admin, "GET", "/api/vehicles");
  check("Jumlah kendaraan kembali ke 73", afterDeleteCount.data?.vehicles?.length === 73, `count=${afterDeleteCount.data?.vehicles?.length}`);

  // -------------------------------------------------------------------------
  section("17. Logout");
  // -------------------------------------------------------------------------
  const logout = await call(gate, "POST", "/api/auth/logout");
  check("POST /api/auth/logout → 200 & cookie sesi dihapus", logout.status === 200 && logout.data?.ok === true, snippet(logout));
  const afterLogout = await call(gate, "GET", "/api/vehicles");
  check("Akses setelah logout tanpa cookie baru → 401", afterLogout.status === 401, snippet(afterLogout));
}

try {
  await main();
} catch (error) {
  failures.push({ name: "Unhandled error", detail: error instanceof Error ? `${error.message}\n${error.stack}` : String(error) });
  console.error("\nUnhandled error during smoke test:", error);
} finally {
  if (createdVehicleId !== null) {
    try {
      const admin = new Jar("cleanup");
      await call(admin, "POST", "/api/auth/login", { body: { email: "admin@vehiq.id", password: PASSWORD } });
      const res = await call(admin, "DELETE", `/api/vehicles/${createdVehicleId}`);
      console.log(`\nCleanup: kendaraan uji #${createdVehicleId} dihapus (status ${res.status}).`);
    } catch (error) {
      console.error(`Cleanup gagal untuk kendaraan uji #${createdVehicleId}:`, error);
    }
  }
}

console.log(`\n========================================`);
console.log(`VehiQ smoke test: ${passed} passed, ${failures.length} failed`);
if (failures.length > 0) {
  console.log("\nDaftar kegagalan:");
  for (const f of failures) console.log(` - ${f.name}${f.detail ? `: ${f.detail}` : ""}`);
  process.exit(1);
}
process.exit(0);
