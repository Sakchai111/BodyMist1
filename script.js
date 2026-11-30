/* ==========================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   - product.html : แสดงสินค้า + กรองตาม mood
   - order.html   : เติมข้อมูลจาก URL + ส่งออเดอร์ไป Apps Script
   - admin.html   : ดึง CSV จาก Google Sheets มาแสดงเป็นตาราง
   ========================================================== */

(function () {
  "use strict";

  /* ---------- Config ---------- */
  var APPS_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbw5vJzp2X6UcBs5JfNaa_pcEARcQWWLI0oRMPDTsuG87UKttMpYxfx6MxYeqXX4y6rN/exec";

  var SHEET_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vS9YrDVtpoRSo27WWDsUa5hPbCjCWIv3LmtdXF4G_rNkocf_6AwbnpOQr7bIOMxvRhb4vWHFLDidAoh/pub?gid=0&single=true&output=csv";

  var MOODS = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  /* ---------- Helpers ---------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function moodLabel(key) {
    for (var i = 0; i < MOODS.length; i++) {
      if (MOODS[i].key === key) return MOODS[i].label;
    }
    return key;
  }

  /* ==========================================================
     1) หน้า product.html
     ========================================================== */
  function initProductPage() {
    var listEl = document.getElementById("product-list");
    var filterBar = document.getElementById("filter-bar");
    if (!listEl || !filterBar) return;

    var products = [];
    var activeMood = "all";

    // อ่าน ?mood=xxx (ถ้าไม่ตรงกับ mood ที่มี ให้ใช้ "all")
    var moodParam = new URLSearchParams(window.location.search).get("mood");
    if (moodParam) {
      moodParam = moodParam.toLowerCase();
      var valid = MOODS.some(function (m) {
        return m.key === moodParam;
      });
      if (valid) activeMood = moodParam;
    }

    function buildFilterBar() {
      filterBar.innerHTML = "";
      MOODS.forEach(function (m) {
        var btn = el("button", "filter-btn", m.label);
        btn.type = "button";
        btn.dataset.mood = m.key;
        if (m.key === activeMood) btn.classList.add("is-active");
        btn.addEventListener("click", function () {
          setMood(m.key);
        });
        filterBar.appendChild(btn);
      });
    }

    function setMood(key) {
      activeMood = key;

      var buttons = filterBar.querySelectorAll(".filter-btn");
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle("is-active", buttons[i].dataset.mood === key);
      }

      // อัปเดต URL ให้แชร์ลิงก์ที่กรองแล้วได้ โดยไม่โหลดหน้าใหม่
      try {
        var url = new URL(window.location.href);
        if (key === "all") url.searchParams.delete("mood");
        else url.searchParams.set("mood", key);
        window.history.replaceState(null, "", url.toString());
      } catch (e) {
        /* ไม่เป็นไร ถ้าอัปเดต URL ไม่ได้ */
      }

      render();
    }

    function buildCard(p) {
      var card = el("article", "product-card mood-" + p.mood);

      // รูป
      var imgWrap = el("div", "product-card__image");
      var img = document.createElement("img");
      img.src = p.image;
      img.alt = p.name;
      img.loading = "lazy";
      img.addEventListener("error", function () {
        img.style.display = "none";
      });
      imgWrap.appendChild(img);
      card.appendChild(imgWrap);

      // เนื้อหา
      var body = el("div", "product-card__body");

      var label = el("span", "mood-label");
      label.appendChild(el("span", "mood-dot"));
      label.appendChild(document.createTextNode(moodLabel(p.mood)));
      body.appendChild(label);

      body.appendChild(el("h3", "product-card__name", p.name));
      if (p.size) body.appendChild(el("p", "product-card__meta", p.size));

      // ส่วนท้าย: ราคา + ปุ่มสั่งซื้อ
      var footer = el("div", "product-card__footer");
      var price = el("span", "price", Number(p.price).toLocaleString("th-TH"));
      price.appendChild(el("small", null, "บาท"));
      footer.appendChild(price);

      var itemName = p.name + (p.size ? " " + p.size : "");
      var buy = el("a", "btn btn--gold btn--small", "สั่งซื้อ");
      buy.href =
        "order.html?item=" +
        encodeURIComponent(itemName) +
        "&price=" +
        encodeURIComponent(p.price);
      footer.appendChild(buy);

      body.appendChild(footer);
      card.appendChild(body);
      return card;
    }

    function render() {
      listEl.innerHTML = "";
      var shown = products.filter(function (p) {
        return activeMood === "all" || p.mood === activeMood;
      });

      if (shown.length === 0) {
        listEl.appendChild(el("p", "text-center", "ไม่พบสินค้า"));
        return;
      }

      shown.forEach(function (p) {
        listEl.appendChild(buildCard(p));
      });
    }

    buildFilterBar();

    fetch("products.json")
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        products = data;
        render();
      })
      .catch(function (err) {
        console.error(err);
        listEl.innerHTML = "";
        listEl.appendChild(
          el(
            "p",
            "text-center",
            "โหลดข้อมูลสินค้าไม่สำเร็จ กรุณาลองใหม่อีกครั้ง"
          )
        );
      });
  }

  /* ==========================================================
     2) หน้า order.html
     ========================================================== */
  function initOrderPage() {
    var form = document.getElementById("orderForm");
    if (!form) return;

    var itemsEl = document.getElementById("items");
    var totalEl = document.getElementById("total");

    // เติม item และ price จาก URL ลงช่อง #items และ #total ทันที
    var params = new URLSearchParams(window.location.search);
    var item = params.get("item");
    var price = params.get("price");

    if (itemsEl && item) itemsEl.value = item;
    if (totalEl && price) totalEl.value = price;

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      function val(id) {
        var node = document.getElementById(id);
        return node ? node.value.trim() : "";
      }

      var payload = {
        customerName: val("customerName"),
        contact: val("contact"),
        items: val("items"),
        total: val("total"),
        note: val("note")
      };

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      fetch(APPS_SCRIPT_URL, {
        method: "POST",
        body: JSON.stringify(payload)
      })
        .then(() => {
          window.location.href = "thankyou.html";
        })
        .catch((error) => {
          console.error(error);
          if (submitBtn) submitBtn.disabled = false;
          alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
        });
    });
  }

  /* ==========================================================
     3) หน้า admin.html
     ========================================================== */

  // Parser CSV (รองรับ "..." , "" แทนเครื่องหมายคำพูด, และขึ้นบรรทัดใหม่ในช่อง)
  function parseCSV(text) {
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    // ตัด BOM ออกถ้ามี
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

    for (var i = 0; i < text.length; i++) {
      var ch = text[i];

      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }

    // แถวสุดท้าย (ถ้าไฟล์ไม่ได้ลงท้ายด้วยขึ้นบรรทัดใหม่)
    if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    return rows;
  }

  function initAdminPage() {
    var tbody = document.querySelector("#ordersTable tbody");
    if (!tbody) return;

    var COLS = 6;

    function showMessage(msg) {
      tbody.innerHTML = "";
      var tr = document.createElement("tr");
      var td = el("td", "text-center", msg);
      td.colSpan = COLS;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    showMessage("กำลังโหลดข้อมูล...");

    fetch(SHEET_CSV_URL, { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);

        // ตัดแถวหัวตาราง และแถวว่าง
        var data = rows.slice(1).filter(function (r) {
          return r.some(function (c) {
            return c.trim() !== "";
          });
        });

        if (data.length === 0) {
          showMessage("ยังไม่มีรายการสั่งซื้อ");
          return;
        }

        // ชีตเพิ่มแถวใหม่ต่อท้ายเสมอ → กลับลำดับให้ล่าสุดขึ้นก่อน
        data.reverse();

        tbody.innerHTML = "";
        data.forEach(function (r) {
          var tr = document.createElement("tr");
          // วันเวลา, ชื่อลูกค้า, เบอร์โทร/Line, รายการสินค้า, จำนวนเงินรวม, หมายเหตุ
          for (var i = 0; i < COLS; i++) {
            tr.appendChild(el("td", null, r[i] !== undefined ? r[i] : ""));
          }
          tbody.appendChild(tr);
        });
      })
      .catch(function (err) {
        console.error(err);
        showMessage("โหลดข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
      });
  }

  /* ---------- Init ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    initProductPage();
    initOrderPage();
    initAdminPage();
  });
})();
