/* ============================================================
   PixelVision LED — Fiyat Hesaplama Modülü
   Yöntem: Alan (m²) × pixel-pitch birim fiyatı (₺/m²)
           + opsiyonel kalemler → montaj → KDV
   ============================================================ */

// --- Fiyat tablosu: pixel pitch -> { birim ₺/m², ekran çözünürlüğü mm cinsinden pitch }
const PITCH_DATA = {
  indoor: [
    { pitch: 1.5, label: "P1.5 — Yakın izleme (1–3 m)",  price: 95000 },
    { pitch: 1.8, label: "P1.8 — İç mekan ince",          price: 78000 },
    { pitch: 2.0, label: "P2.0 — Mağaza / lobi",          price: 62000 },
    { pitch: 2.5, label: "P2.5 — Genel iç mekan",         price: 48000 },
    { pitch: 3.0, label: "P3.0 — Geniş iç mekan",         price: 38000 },
    { pitch: 4.0, label: "P4.0 — Ekonomik iç mekan",      price: 30000 },
  ],
  outdoor: [
    { pitch: 3.0,  label: "P3.0 — Cephe / yakın dış",   price: 52000 },
    { pitch: 4.0,  label: "P4.0 — Reklam panosu",       price: 42000 },
    { pitch: 5.0,  label: "P5.0 — Orta mesafe",         price: 34000 },
    { pitch: 6.0,  label: "P6.0 — Bina cephesi",        price: 28000 },
    { pitch: 8.0,  label: "P8.0 — Uzak mesafe",         price: 22000 },
    { pitch: 10.0, label: "P10 — Otoyol / billboard",  price: 18000 },
  ],
};

// Ek kalem sabitleri
const CONTROL_BASE = 18000;      // Novastar taşıyıcı + alıcı kart (sabit)
const CONTROL_PER_M2 = 1200;     // alan başına kontrol bileşeni
const FRAME_PER_M2 = 4500;       // alüminyum kasa / konstrüksiyon ₺/m²
const SPARE_RATE = 0.03;         // %3 yedek modül
const INSTALL_RATE = 0.12;       // %12 montaj
const VAT_RATE = 0.20;           // %20 KDV
const WEIGHT_PER_M2 = 28;        // ~28 kg/m² (kabin + modül tahmini)

// --- DOM
const $ = (id) => document.getElementById(id);
const widthEl = $("width");
const heightEl = $("height");
const pitchEl = $("pitch");
const envSeg = $("env-seg");

let currentEnv = "indoor";

const TL = new Intl.NumberFormat("tr-TR", {
  style: "currency", currency: "TRY", maximumFractionDigits: 0,
});
const NUM = new Intl.NumberFormat("tr-TR");

/* ---- Pitch seçeneklerini ortama göre doldur ---- */
function populatePitch(keepIndex = 2) {
  const list = PITCH_DATA[currentEnv];
  pitchEl.innerHTML = list
    .map((o, i) => `<option value="${i}">${o.label}</option>`)
    .join("");
  pitchEl.selectedIndex = Math.min(keepIndex, list.length - 1);
}

/* ---- Ana hesaplama ---- */
function calculate() {
  const w = Math.max(0, parseFloat(widthEl.value) || 0);
  const h = Math.max(0, parseFloat(heightEl.value) || 0);
  const data = PITCH_DATA[currentEnv][pitchEl.selectedIndex] || PITCH_DATA[currentEnv][0];
  const pitch = data.pitch;

  const area = w * h;                                   // m²
  const moduleCost = area * data.price;                 // modül maliyeti

  // Opsiyonlar
  const wantControl = $("opt-control").checked;
  const wantFrame = $("opt-frame").checked;
  const wantSpare = $("opt-spare").checked;
  const wantInstall = $("opt-install").checked;

  const controlCost = wantControl ? CONTROL_BASE + area * CONTROL_PER_M2 : 0;
  const frameCost = wantFrame ? area * FRAME_PER_M2 : 0;
  const spareCost = wantSpare ? moduleCost * SPARE_RATE : 0;

  const subtotal = moduleCost + controlCost + frameCost + spareCost;
  const installCost = wantInstall ? subtotal * INSTALL_RATE : 0;
  const beforeVat = subtotal + installCost;
  const vat = beforeVat * VAT_RATE;
  const total = beforeVat + vat;

  // Çözünürlük: piksel = mm / pitch
  const pxW = Math.round((w * 1000) / pitch);
  const pxH = Math.round((h * 1000) / pitch);
  const totalPx = pxW * pxH;
  const weight = area * WEIGHT_PER_M2;

  // --- Sonuç panelini güncelle
  $("r-area").textContent = area > 0 ? `${NUM.format(+area.toFixed(2))} m²` : "—";
  $("r-res").textContent = area > 0 ? `${NUM.format(pxW)} × ${NUM.format(pxH)} px` : "—";
  $("r-pixels").textContent = area > 0 ? `${NUM.format(totalPx)} px` : "—";
  $("r-weight").textContent = area > 0 ? `~${NUM.format(Math.round(weight))} kg` : "—";

  // --- Fiyat dökümü
  const rows = [
    ["LED modülleri (" + NUM.format(+area.toFixed(2)) + " m² × " + TL.format(data.price) + ")", moduleCost, false],
  ];
  if (wantControl) rows.push(["Novastar kontrol sistemi", controlCost, false]);
  if (wantFrame) rows.push(["Alüminyum kasa & konstrüksiyon", frameCost, false]);
  if (wantSpare) rows.push(["%3 yedek modül paketi", spareCost, false]);
  if (wantInstall) rows.push(["Montaj & kurulum (%12)", installCost, false]);
  rows.push(["KDV (%20)", vat, true]);

  $("price-breakdown").innerHTML = rows
    .map(([label, val, muted]) =>
      `<div class="price-row${muted ? " muted-row" : ""}"><span>${label}</span><b>${TL.format(val)}</b></div>`
    )
    .join("");

  $("r-total").textContent = area > 0 ? TL.format(total) : "—";

  updatePreview(w, h, pitch);
}

/* ---- Canlı ön izleme: en-boy oranı + hücre yoğunluğu ---- */
function updatePreview(w, h, pitch) {
  const screen = $("preview-screen");
  const grid = $("preview-grid");
  const label = $("preview-label");
  const stageEl = screen.parentElement;

  // Kapsayıcıya göre güvenli en (insan figürü + boşluk için ~56px pay)
  const avail = (stageEl ? stageEl.clientWidth : 320) - 56;
  const stage = { maxW: Math.max(120, Math.min(320, avail)), maxH: 180 };

  if (w <= 0 || h <= 0) { screen.style.width = "0"; screen.style.height = "0"; return; }

  // Sahneye sığacak ölçek
  const scale = Math.min(stage.maxW / w, stage.maxH / h);
  const pxW = Math.max(40, w * scale);
  const pxH = Math.max(30, h * scale);
  screen.style.width = pxW + "px";
  screen.style.height = pxH + "px";

  // Hücre boyutu pitch ile orantılı (küçük pitch = sık grid)
  const cell = Math.max(3, Math.min(16, pitch * 2.2));
  grid.style.setProperty("--cell", cell + "px");

  label.textContent = `${(+w.toFixed(1))} × ${(+h.toFixed(1))} m`;
}

/* ---- Ortam değiştirme (segment) ---- */
envSeg.addEventListener("click", (e) => {
  const btn = e.target.closest(".seg-btn");
  if (!btn) return;
  currentEnv = btn.dataset.env;
  envSeg.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
  $("pitch-hint").textContent = currentEnv === "outdoor"
    ? "(dış mekan: yüksek parlaklık)" : "(daha küçük = daha net)";
  populatePitch(pitchEl.selectedIndex);
  calculate();
});

/* ---- Ürün kartlarından "bu seriyle hesapla" ---- */
document.querySelectorAll("[data-prefill]").forEach((b) => {
  b.addEventListener("click", () => {
    currentEnv = b.dataset.prefill;
    envSeg.querySelectorAll(".seg-btn").forEach((x) =>
      x.classList.toggle("active", x.dataset.env === currentEnv));
    $("pitch-hint").textContent = currentEnv === "outdoor"
      ? "(dış mekan: yüksek parlaklık)" : "(daha küçük = daha net)";
    populatePitch(2);
    if (currentEnv === "outdoor") { widthEl.value = 6; heightEl.value = 3; }
    else { widthEl.value = 4; heightEl.value = 2.5; }
    calculate();
    $("hesaplama").scrollIntoView({ behavior: "smooth" });
  });
});

/* ---- Olaylar ---- */
[widthEl, heightEl, pitchEl,
 "opt-install", "opt-control", "opt-frame", "opt-spare"]
  .map((x) => (typeof x === "string" ? $(x) : x))
  .forEach((el) => {
    el.addEventListener("input", calculate);
    el.addEventListener("change", calculate);
  });

/* ---- İlk yükleme ---- */
populatePitch(2);
calculate();

/* Ekran boyutu değişince önizlemeyi yeniden ölçekle */
let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(calculate, 150);
});

/* ============================================================
   Etkileşim & animasyonlar
   ============================================================ */

/* ---- Scroll reveal (bölümler belirir) ---- */
const revealEls = document.querySelectorAll("[data-reveal]");
const revealObs = new IntersectionObserver((entries, obs) => {
  entries.forEach((e) => {
    if (e.isIntersecting) {
      e.target.classList.add("in");
      obs.unobserve(e.target);
    }
  });
}, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
revealEls.forEach((el) => revealObs.observe(el));

/* ---- Sayaç animasyonu (rakamlarla biz) ---- */
function animateCount(el) {
  const target = parseFloat(el.dataset.count);
  const suffix = el.dataset.suffix || "";
  const dur = 1400;
  const start = performance.now();
  function tick(now) {
    const p = Math.min((now - start) / dur, 1);
    const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
    const val = Math.round(target * eased);
    el.textContent = NUM.format(val) + suffix;
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
const countObs = new IntersectionObserver((entries, obs) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { animateCount(e.target); obs.unobserve(e.target); }
  });
}, { threshold: 0.6 });
document.querySelectorAll("[data-count]").forEach((el) => countObs.observe(el));

/* ---- Mobil menü (hamburger) ---- */
const navToggle = $("nav-toggle");
const nav = $("nav");
if (navToggle && nav) {
  const closeNav = () => {
    nav.classList.remove("open");
    navToggle.setAttribute("aria-expanded", "false");
  };
  navToggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
  // Bir linke tıklayınca menüyü kapat
  nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", closeNav));
  // Dışarı tıklayınca kapat
  document.addEventListener("click", (e) => {
    if (nav.classList.contains("open") && !nav.contains(e.target) && e.target !== navToggle && !navToggle.contains(e.target)) {
      closeNav();
    }
  });
}

/* ---- Başa dön butonu ---- */
const toTop = $("to-top");
window.addEventListener("scroll", () => {
  toTop.classList.toggle("show", window.scrollY > 600);
}, { passive: true });
toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

/* ---- İletişim formu gönderimi (demo) ---- */
const contactForm = document.getElementById("contact-form");
if (contactForm) {
  contactForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const fb = $("form-feedback");
    const name = $("c-name").value.trim();
    const phone = $("c-phone").value.trim();
    const kvkk = $("c-kvkk").checked;
    if (!name || !phone) {
      fb.textContent = "Lütfen ad soyad ve telefon alanlarını doldurun.";
      fb.className = "form-feedback err";
      return;
    }
    if (!kvkk) {
      fb.textContent = "Devam etmek için KVKK onayını işaretleyin.";
      fb.className = "form-feedback err";
      return;
    }
    fb.textContent = `Teşekkürler ${name}! Talebiniz alındı, ekibimiz en kısa sürede dönüş yapacak.`;
    fb.className = "form-feedback ok";
    contactForm.reset();
  });
}

/* ---- SSS: aynı anda tek soru açık kalsın (akordeon) ---- */
const faq = document.getElementById("faq");
if (faq) {
  faq.querySelectorAll(".faq-item").forEach((item) => {
    item.addEventListener("toggle", () => {
      if (item.open) {
        faq.querySelectorAll(".faq-item").forEach((o) => { if (o !== item) o.open = false; });
      }
    });
  });
}
