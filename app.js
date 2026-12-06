// Physical dimensions in millimetres. Rotation applies to the complete finished print.
const Studio = (() => {
  const el = (id) => document.getElementById(id),
    active = () => !!el("precision")?.checked;
  const num = (id) => {
    const v = el(id).valueAsNumber;
    if (!Number.isFinite(v) || v < 0) throw Error("راجع المقاسات والأسعار");
    return v;
  };
  const size = (p) =>
    (p?.format || el("format").value || "").split("x").map(Number);
  const qty = (p) => p.copies || 1;
  const total = () => state.photos.reduce((n, p) => n + qty(p), 0);
  const presets = [
    "4x6",
    "6x9",
    "7x10",
    "10x15",
    "15x21",
    "5x8",
    "4x4",
    "9x5",
    "5x15",
    "20x9",
  ];
  const opts = () => presets.map((v) => "<option>" + v + "</option>").join("");
  const field = (id, title, v, step = "any") =>
    "<label>" +
    title +
    '<input type="number" min="0" step="' +
    step +
    '" id="' +
    id +
    '" value="' +
    v +
    '"></label>';
  function mount() {
    el("fileInput")
      .closest("section")
      .insertAdjacentHTML(
        "beforebegin",
        `
 <section class="card studio"><label><input type="checkbox" id="precision"> تشغيل الرص المتقدم بالمقاس الفعلي</label>
 <div id="settings" hidden><p>المقاسات هنا تحل محل القالب السريع فوق. تقدر تختار مقاس مختلف لكل صورة. الإطار داخل مقاس القص.</p>
 <div class="fields"><label>الورق<select id="paper"><option value="29.7x45">مطبعجي 29.7 × 45</option><option value="21x29.7">A4</option><option value="29.7x42">A3</option><option value="32x48">32 × 48</option><option value="">مخصص</option></select></label>
 ${field("pw", "عرض الورق سم", 29.7)}${field("ph", "طول الورق سم", 45)}
 <label>المقاس الافتراضي سم<select id="format">${opts()}</select></label>
 ${field("cw", "عرض صورة جديدة سم", 7)}${field("ch", "طولها سم", 10)}
 <button id="addSize">استخدم المقاس الجديد</button>
 ${field("scalePct", "نسبة مقاس القطعة %، اتركها 100 للمقاس الفعلي", 100)}
 ${field("space", "المسافة بين حدود القص مم", 1)}${field("margin", "هامش الورق مم", 2)}
 ${field("bleed", "نزيف مكرر خارج القص مم", 0)}
 <label>عرض الصورة<select id="fit"><option value="cover">ملء مع قص الزائد</option><option value="contain">إظهار كاملة</option></select></label>
 <label>لون الإطار<input type="color" id="bg" value="#ffffff"></label>
 <label>لون الخط<input type="color" id="ink"></label>${field("line", "سمك الخط مم، صفر لإلغائه", 0.15)}
 <label>نص أسفل الإطار<input id="caption" maxlength="60" placeholder="اسم أو تاريخ"></label>
 <label><input type="checkbox" id="marks"> علامات قص خارجية</label>
 <label><input type="checkbox" id="turn" checked> السماح بتدوير القطعة</label>
 ${field("price", "سعر بيع الشيت بالجنيه", 0)}${field("cost", "تكلفة الشيت بالجنيه", 0)}
 </div><div class="row"><button id="pola">بولارويد 7×10</button><button id="saveStyle">حفظ قالب على الجهاز</button><select id="saved"><option value="">استرجاع قالب</option></select></div>
 <p>لو فيه نزيف زوّد المسافة لضعف النزيف على الأقل. علامات القص تحتاج ٣ مم إضافية من كل جانب.</p>
 </div><div class="fields">${field("bulk", "عدد النسخ لكل صورة", 1, 1)}<button id="applyQty">تطبيق العدد على الكل</button></div>
 <p id="estimate" aria-live="polite"></p></section>`,
      );
    el("preview").insertAdjacentHTML(
      "beforebegin",
      '<div id="exports" hidden><button data-out="pdf">PDF بالحجم الفعلي</button> <button data-out="jpg">JPG</button> <button data-out="svg">مسارات قص SVG</button> <button data-out="map">كشف الفرز وإعادة الطباعة ZIP</button></div>',
    );
    el("format").value = "6x9";
    const add = (v) => {
      if (/^[0-9.]+x[0-9.]+$/.test(v) && !presets.includes(v)) {
        presets.push(v);
        el("format").add(new Option(v, v));
      }
      el("format").value = v;
    };
    el("precision").onchange = () => {
      document.querySelector(".templates").closest("section").hidden = active();
      el("settings").hidden = !active();
      if (active() && !el("precision").dataset.started) {
        add(state.template);
        el("precision").dataset.started = "1";
      }
      refreshFrame();
    };
    el("settings").oninput = (e) => {
      if (e.target.id === "paper" && e.target.value)
        [el("pw").value, el("ph").value] = e.target.value.split("x");
      if (["pw", "ph"].includes(e.target.id)) el("paper").value = "";
      refreshFrame();
    };
    el("addSize").onclick = () => {
      const w = +el("cw").value,
        h = +el("ch").value;
      if (w < 1 || h < 1 || w > 150 || h > 150)
        return alert("المقاس من 1 إلى 150 سم");
      add(w + "x" + h);
      refreshFrame();
    };
    el("pola").onclick = () => {
      add("7x10");
      el("scalePct").value = 100;
      el("framed").checked = true;
      [0.5, 0.5, 0.5, 1].forEach((v, i) => (el("edge" + i).value = v));
      el("bg").value = "#ffffff";
      el("line").value = 0.15;
      refreshFrame();
    };
    const saved = new Map(JSON.parse(localStorage.getItem("mbStyles") || "[]"));
    const controls = () =>
      Array.from(
        document.querySelectorAll(
          "#settings input,#settings select:not(#saved),#framePanel input",
        ),
      );
    const populate = () => {
      el("saved").length = 1;
      for (const k of saved.keys()) el("saved").add(new Option(k, k));
    };
    populate();
    el("saveStyle").onclick = () => {
      const k = prompt("اسم القالب (الإعدادات والأسعار هتتحفظ على الجهاز)");
      if (!k) return;
      saved.set(
        k,
        Object.fromEntries(
          controls().map((n) => [
            n.id,
            n.type === "checkbox" ? n.checked : n.value,
          ]),
        ),
      );
      localStorage.setItem("mbStyles", JSON.stringify([...saved]));
      populate();
    };
    el("saved").onchange = () => {
      const v = saved.get(el("saved").value);
      if (!v) return;
      add(v.format);
      controls().forEach(
        (n) => (n[n.type === "checkbox" ? "checked" : "value"] = v[n.id]),
      );
      el("saved").value = "";
      refreshFrame();
    };
    el("applyQty").onclick = () => {
      const n = +el("bulk").value;
      if (!Number.isInteger(n) || n < 1 || n > 500)
        return alert("العدد من 1 إلى 500");
      state.photos.forEach((p) => (p.copies = n));
      refreshFrame();
    };
    el("exports").onclick = (e) => {
      if (e.target.dataset.out)
        exportFiles(e.target.dataset.out).catch((err) => alert(err.message));
    };
  }
  function spec(p) {
    const scale = num("scalePct") / 100;
    if (scale < 0.1 || scale > 1) throw Error("نسبة المقاس من 10 إلى 100");
    const [a, b] = size(p),
      w = a * 10 * scale,
      h = b * 10 * scale;
    const [r, l, t, d] = el("framed").checked
      ? [0, 1, 2, 3].map((i) => 10 * num("edge" + i))
      : [0, 0, 0, 0];
    if (!(w - l - r >= 1 && h - t - d >= 1))
      throw Error("الإطار أكبر من المساحة المتاحة للصورة");
    if (el("caption").value && d < 3)
      throw Error("النص يحتاج إطار سفلي ٣ مم على الأقل");
    return { w, h, r, l, t, d };
  }
  function plan(photos = state.photos) {
    const first = pack(photos, 0);
    if (!el("turn").checked || first.pages.length < 2) return first;
    const second = pack(photos, 1);
    return second.pages.length < first.pages.length ? second : first;
  }
  function pack(photos, strategy) {
    const W = num("pw") * 10,
      H = num("ph") * 10,
      g = num("space"),
      m = num("margin"),
      b = num("bleed"),
      pad = b + (el("marks").checked ? 3 : 0);
    if (W < 10 || H < 10 || W * H > 430000 || Math.max(W, H) > 1500)
      throw Error("راجع مقاس الورق، الحد الأقصى للمساحة 4300 سم²");
    if (m < pad || g < 2 * pad)
      throw Error(
        "مطلوب هامش " + pad + " مم ومسافة " + 2 * pad + " مم على الأقل",
      );
    const jobs = [];
    for (const p of photos) {
      const f = spec(p);
      for (let i = 0; i < qty(p); i++) jobs.push({ p, ...f });
    }
    if (jobs.length > 2000) throw Error("قسّم الطلب إلى دفعات أصغر");
    jobs.sort((a, b) => b.w * b.h - a.w * a.h);
    const pages = [];
    for (const j of jobs) {
      let best;
      for (let i = 0; i <= pages.length && !best; i++) {
        const page = pages[i] || {
          free: [{ x: m, y: m, w: W - 2 * m + g, h: H - 2 * m + g }],
          items: [],
        };
        for (const f of page.free)
          for (const rot of el("turn").checked ? [false, true] : [false]) {
            const w = (rot ? j.h : j.w) + g,
              h = (rot ? j.w : j.h) + g;
            if (w > f.w + 1e-7 || h > f.h + 1e-7) continue;
            const score = strategy
              ? f.y * 2000 + f.x + (rot ? 0.01 : 0)
              : Math.min(f.w - w, f.h - h);
            if (!best || score < best.score)
              best = { page, score, rot, w, h, x: f.x, y: f.y };
          }
      }
      if (!best)
        throw Error(
          "مقاس " +
            j.w / 10 +
            " × " +
            j.h / 10 +
            " لا يدخل في الورقة بالهوامش الحالية",
        );
      const { page, x, y, w, h, rot } = best;
      if (!pages.includes(page)) pages.push(page);
      page.items.push({ ...j, x, y, rot });
      const spaces = [];
      for (const f of page.free) {
        const R = f.x + f.w,
          B = f.y + f.h;
        if (x >= R || y >= B || x + w <= f.x || y + h <= f.y) {
          spaces.push(f);
          continue;
        }
        if (x > f.x) spaces.push({ ...f, w: x - f.x });
        if (y > f.y) spaces.push({ ...f, h: y - f.y });
        if (x + w < R) spaces.push({ ...f, x: x + w, w: R - x - w });
        if (y + h < B) spaces.push({ ...f, y: y + h, h: B - y - h });
      }
      page.free = spaces.filter(
        (f, i) =>
          !spaces.some(
            (q, k) =>
              i !== k &&
              q.x <= f.x &&
              q.y <= f.y &&
              q.x + q.w >= f.x + f.w &&
              q.y + q.h >= f.y + f.h &&
              (k < i || q.w * q.h > f.w * f.h),
          ),
      );
    }
    return { W, H, b, pages, area: jobs.reduce((s, j) => s + j.w * j.h, 0) };
  }
  function summary() {
    el("exports").hidden = true;
    try {
      let msg = total() + " نسخة";
      if (active()) {
        const { W, H, pages, area } = plan(),
          n = pages.length;
        const dims = [
          ...new Set(
            state.photos.map((p) => {
              const f = spec(p);
              return +(f.w / 10).toFixed(3) + "×" + +(f.h / 10).toFixed(3);
            }),
          ),
        ];
        if (dims.length) msg += " · بعد القص " + dims.join("، ") + " سم";
        msg +=
          " · " +
          n +
          " شيت · مساحة خارج القطع " +
          (n ? 100 - (100 * area) / (W * H * n) : 0).toFixed(1) +
          "%";
        if (num("price"))
          msg += " · البيع " + (n * num("price")).toFixed(2) + " ج";
        if (num("cost"))
          msg += " · التكلفة " + (n * num("cost")).toFixed(2) + " ج";
        el("frameInfo").textContent = "المقاسات حسب كل صورة في الرص المتقدم";
        el("generateBtn").disabled = false;
      }
      el("estimate").textContent = msg;
    } catch (e) {
      el("estimate").textContent = e.message;
      el("generateBtn").disabled = true;
    }
  }
  function card(c, p, i) {
    const box = document.createElement("div");
    box.className = "studio";
    box.innerHTML =
      '<label>النسخ<input type="number" min="1" max="500" value="' +
      qty(p) +
      '"></label>' +
      (active()
        ? '<label>المقاس<select><option value="">الافتراضي</option>' +
          opts() +
          '</select></label><label>رقم طلب للفرز<input type="text" maxlength="50"></label>'
        : "") +
      "<button>ملء شيت</button><button>↑</button><button>↓</button><button>حذف</button><small></small>";
    c.append(box);
    const n = box.querySelector("input");
    n.onchange = () => {
      const v = +n.value;
      if (Number.isInteger(v) && v >= 1 && v <= 500) p.copies = v;
      refreshFrame();
    };
    if (active()) {
      const s = box.querySelector("select");
      s.value = p.format || "";
      s.onchange = () => {
        p.format = s.value;
        refreshFrame();
      };
      const tag = box.querySelector("[type=text]");
      tag.value = p.tag || "";
      tag.onchange = () => {
        p.tag = tag.value;
        refreshFrame();
      };
    }
    const [fill, up, down, del] = box.querySelectorAll("button");
    fill.onclick = () => {
      try {
        let count = frameLayout()?.count || templates[state.template].count;
        if (active()) {
          const a = plan([{ ...p, copies: 500 }]);
          count = a.pages[0].items.length;
        }
        p.copies = count;
        refreshFrame();
      } catch (e) {
        alert(e.message);
      }
    };
    function move(j) {
      if (j < 0 || j >= state.photos.length) return;
      state.photos.splice(i, 1);
      state.photos.splice(j, 0, p);
      refreshFrame();
    }
    up.onclick = () => move(i - 1);
    down.onclick = () => move(i + 1);
    del.onclick = () => {
      URL.revokeObjectURL(p.url);
      state.photos.splice(i, 1);
      refreshFrame();
    };
    box.draggable = true;
    c.ondragstart = (e) => e.dataTransfer.setData("text/plain", String(i));
    c.ondragover = (e) => e.preventDefault();
    c.ondrop = (e) => {
      e.preventDefault();
      const j = Number(e.dataTransfer.getData("text/plain"));
      if (state.photos[j]) {
        state.photos.splice(i, 0, state.photos.splice(j, 1)[0]);
        refreshFrame();
      }
    };
  }
  function quality(c, p, img) {
    try {
      const t = templates[state.template],
        f = active() ? spec(p) : null,
        fr = frameLayout();
      const w = f ? f.w - f.l - f.r : t.wCm * 10 * (fr?.width || 1),
        h = f ? f.h - f.t - f.d : t.hCm * 10 * (fr?.height || 1),
        r = p.rotation % 180;
      const dpi = Math.round(
        (active() ? el("fit").value === "cover" : !!fr)
          ? Math.min(
              ((r ? img.height : img.width) * 25.4) / w,
              ((r ? img.width : img.height) * 25.4) / h,
            ) / p.zoom
          : Math.max(
              ((r ? img.height : img.width) * 25.4) / w,
              ((r ? img.width : img.height) * 25.4) / h,
            ) / p.zoom,
      );
      c.querySelector("small").textContent =
        (dpi < 200 ? "⚠ جودة منخفضة · " : "") +
        dpi +
        " DPI تقريبًا · " +
        p.name +
        (state.photos.some(
          (q) =>
            q !== p &&
            (p.hash
              ? q.hash === p.hash
              : q.name === p.name && q.file.size === p.file.size),
        )
          ? " · احتمال تكرار"
          : "");
    } catch {}
  }
  function paint(ctx, img, p, W, H) {
    const f = spec(p),
      k = W / f.w;
    ctx.save();
    ctx.fillStyle = el("bg").value;
    ctx.fillRect(0, 0, W, H);
    drawImageSmart(
      ctx,
      img,
      {
        x: f.l * k,
        y: f.t * k,
        w: (f.w - f.l - f.r) * k,
        h: (f.h - f.t - f.d) * k,
      },
      p.rotation,
      p,
      null,
    );
    if (el("caption").value) {
      ctx.fillStyle = el("ink").value;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = Math.min(5, f.d * 0.52) * k + "px Arial";
      ctx.fillText(el("caption").value, W / 2, H - (f.d * k) / 2, W * 0.9);
    }
    const d = num("line") * k;
    if (d) {
      ctx.strokeStyle = el("ink").value;
      ctx.lineWidth = d;
      ctx.strokeRect(d / 2, d / 2, W - d, H - d);
    }
    ctx.restore();
  }
  async function render() {
    const { W, H, b, pages } = plan(),
      k = 300 / 25.4,
      out = [];
    if (W * H * pages.length * k * k > 180000000)
      throw Error("حجم الشيتات كبير على الذاكرة، قسّم الطلب إلى دفعات أصغر");
    for (const page of pages) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(W * k);
      canvas.height = Math.round(H * k);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (const j of page.items) {
        const { p, x, y, w, h, rot } = j,
          img = p.img || (await loadImage(p.url));
        const tile = document.createElement("canvas");
        tile.width = Math.round(w * k);
        tile.height = Math.round(h * k);
        paint(tile.getContext("2d"), img, p, tile.width, tile.height);
        ctx.save();
        ctx.scale(k, k);
        ctx.translate(x + (rot ? h : 0), y);
        if (rot) ctx.rotate(Math.PI / 2);
        const A = tile.width,
          B = tile.height;
        if (b)
          for (const X of [
            [0, 1, -b, b],
            [0, A, 0, w],
            [A - 1, 1, w, b],
          ])
            for (const Y of [
              [0, 1, -b, b],
              [0, B, 0, h],
              [B - 1, 1, h, b],
            ])
              ctx.drawImage(
                tile,
                X[0],
                Y[0],
                X[1],
                Y[1],
                X[2],
                Y[2],
                X[3],
                Y[3],
              );
        else ctx.drawImage(tile, 0, 0, w, h);
        if (el("marks").checked) {
          ctx.lineWidth = 0.1;
          ctx.beginPath();
          for (const dx of [-1, 1])
            for (const dy of [-1, 1]) {
              const X = dx < 0 ? 0 : w,
                Y = dy < 0 ? 0 : h;
              ctx.moveTo(X + dx * (b + 0.5), Y);
              ctx.lineTo(X + dx * (b + 2.5), Y);
              ctx.moveTo(X, Y + dy * (b + 0.5));
              ctx.lineTo(X, Y + dy * (b + 2.5));
            }
          ctx.stroke();
        }
        ctx.restore();
        tile.width = 1;
      }
      const blob = await addPngDpiMetadata(
        await new Promise((r) => canvas.toBlob(r)),
        300,
      );
      out.push({
        canvas,
        blob,
        url: URL.createObjectURL(blob),
        name: "Sheet-" + (out.length + 1) + ".png",
        page,
        W,
        H,
      });
    }
    return out;
  }
  function save(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const bounds = (j) => [j.x, j.y, j.rot ? j.h : j.w, j.rot ? j.w : j.h];
  function map(o) {
    return o.page.items
      .map((j, i) =>
        [
          i + 1,
          j.p.tag || "—",
          j.p.name,
          ...bounds(j).map((v) => v.toFixed(2)),
          j.rot ? 90 : 0,
        ].join(" | "),
      )
      .join("\n");
  }
  async function exportFiles(type) {
    const list = state.outputs;
    if (!active() || !list.length) throw Error("أنشئ الشيتات أولًا");
    if (type === "pdf") {
      if (!window.jspdf) throw Error("مكتبة PDF غير متاحة، راجع الإنترنت");
      const { W, H } = list[0],
        opt = {
          unit: "mm",
          format: [W, H],
          orientation: W > H ? "landscape" : "portrait",
        },
        pdf = new jspdf.jsPDF(opt);
      list.forEach((o, i) => {
        if (i) pdf.addPage(opt.format, opt.orientation);
        pdf.addImage(o.canvas, "PNG", 0, 0, W, H, undefined, "FAST");
      });
      pdf.save("Matbagy.pdf");
      return;
    }
    const zip = window.JSZip ? new JSZip() : null;
    if (!zip && type === "map") throw Error("مكتبة ZIP غير متاحة");
    const put = (n, b) => (zip ? zip.file(n, b) : save(b, n));
    if (type === "map")
      put(
        "job.txt",
        Studio.label() +
          "\n" +
          el("estimate").textContent +
          "\nاطبع بالحجم الفعلي 100%",
      );
    for (const o of list) {
      if (type === "svg")
        put(
          o.name + ".svg",
          new Blob(
            [
              '<svg xmlns="http://www.w3.org/2000/svg" width="' +
                o.W +
                'mm" height="' +
                o.H +
                'mm" viewBox="0 0 ' +
                o.W +
                " " +
                o.H +
                '"><g fill="none" stroke="black" stroke-width="0.05">' +
                o.page.items
                  .map((j) => {
                    const [x, y, w, h] = bounds(j);
                    return (
                      '<rect x="' +
                      x +
                      '" y="' +
                      y +
                      '" width="' +
                      w +
                      '" height="' +
                      h +
                      '"/>'
                    );
                  })
                  .join("") +
                "</g></svg>",
            ],
            { type: "image/svg+xml" },
          ),
        );
      if (type === "jpg") {
        const bytes = new Uint8Array(
          await (
            await new Promise((r) => o.canvas.toBlob(r, "image/jpeg", 0.98))
          ).arrayBuffer(),
        );
        if (String.fromCharCode(...bytes.slice(6, 10)) === "JFIF")
          bytes.set([1, 1, 44, 1, 44], 13);
        put(o.name + ".jpg", new Blob([bytes], { type: "image/jpeg" }));
      }
      if (type === "map") {
        const guide = document.createElement("canvas");
        guide.width = 1000;
        guide.height = Math.round((1000 * o.H) / o.W);
        const ctx = guide.getContext("2d");
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, guide.width, guide.height);
        ctx.scale(1000 / o.W, 1000 / o.W);
        ctx.lineWidth = 0.25;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        o.page.items.forEach((j, i) => {
          const [x, y, w, h] = bounds(j);
          ctx.strokeRect(x, y, w, h);
          ctx.fillStyle = "black";
          ctx.font = Math.min(7, w / 4, h / 2) + "px Arial";
          ctx.fillText(String(i + 1), x + w / 2, y + h / 2);
        });
        put(
          "sorting-only-" + o.name,
          await new Promise((r) => guide.toBlob(r)),
        );
        put(o.name, o.blob);
        put(
          o.name + ".txt",
          "رقم القطعة | الطلب | الملف | من اليسار مم | من أعلى مم | العرض | الطول | الدوران\n" +
            map(o),
        );
      }
    }
    if (zip)
      save(
        await zip.generateAsync({ type: "blob" }),
        "Matbagy-" + type + ".zip",
      );
  }
  function label() {
    return active()
      ? "رص مختلط " +
          [...new Set(state.photos.map((p) => size(p).join("×")))].join("، ") +
          " بنسبة " +
          num("scalePct") +
          "% ورق " +
          el("pw").value +
          "×" +
          el("ph").value
      : templates[state.template].label;
  }
  return {
    mount,
    active,
    size,
    spec,
    total,
    qty,
    plan,
    summary,
    card,
    quality,
    paint,
    render,
    label,
  };
})();
const CONFIG = window.MB_CONFIG || {};
const CM_TO_IN = 1 / 2.54;
let state = { template: '6x9', photos: [], outputs: [], cleanOutputs: [], order: null, isSending:false, reviewOpen:false };

const FORCE_RELOGIN_VERSION = 'sheets-sso-v20260709-p27-diaa-wael-4x6';
const MATBAGY_SHEETS_VERSION = 'Matbagy Sheets Full SSO Ready - P27 - Diaa/Wael Only + 4x6 - 2026-07-09';

const $ = (id) => document.getElementById(id);
const qsa = (sel) => [...document.querySelectorAll(sel)];



// ===== Matbagy Sheets Employee SSO =====
function normalizeArabicName(value){
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/ة/g, 'ه')
    .replace(/أ|إ|آ/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0600-\u06ffa-z0-9]+/g, '');
}

function allowedEmployeeNames(){
  const defaults = ['ضياء','ضياء الفواخري','diaa','wael','وائل'];
  const extra = Array.isArray(CONFIG.allowedSsoEmployees) ? CONFIG.allowedSsoEmployees : [];
  return defaults.concat(extra).map(normalizeArabicName).filter(Boolean);
}

function isAllowedEmployeeName(value){
  const name = normalizeArabicName(value);
  if(!name) return false;
  return allowedEmployeeNames().includes(name);
}

function getParamAny(params, names){
  for(const n of names){
    const v = params.get(n);
    if(v) return v;
  }
  return '';
}

function readTrendSsoFromUrl(){
  const params = new URLSearchParams(window.location.search || '');
  const hashParams = new URLSearchParams(String(window.location.hash || '').replace(/^#\??/, ''));
  const get = (names) => getParamAny(params, names) || getParamAny(hashParams, names);

  const from = get(['from','source','app','origin']);
  const sso = get(['sso','ssoMode','employeeSso','sheetsSso']);
  const token = get(['token','ssoToken','session','sid']);
  const username = get(['username','user','name','employee','staff','loginName','displayName']);
  const role = get(['role','permission','section','dept']);

  const looksLikeTrendOS = ['trendos','matbagy','matbagy-trendos','1','true','yes','employee'].includes(String(from || sso).toLowerCase()) || !!token;
  if(!looksLikeTrendOS || !isAllowedEmployeeName(username)) return null;

  return {
    active: true,
    sso: true,
    employee: true,
    source: 'TrendOS',
    name: username,
    manager: role || 'employee',
    phone: 'EMPLOYEE-SSO',
    type: 'employee',
    role: role || 'employee',
    deviceId: getDeviceId(),
    token: token || '',
    activatedAt: new Date().toISOString()
  };
}

function tryEmployeeSsoLogin(){
  const client = readTrendSsoFromUrl();
  if(!client) return null;
  localStorage.setItem('mb_client', JSON.stringify(client));
  localStorage.setItem('mb_sheets_sso', '1');
  localStorage.setItem('mb_sheets_sso_user', client.name || '');
  return client;
}

function isStoredSsoEmployee(client){
  return !!(client && client.sso === true && client.employee === true && isAllowedEmployeeName(client.name));
}

function injectAdjustmentStyles(){
  if(document.getElementById('mbAdjustmentRuntimeStyles')) return;
  const style = document.createElement('style');
  style.id = 'mbAdjustmentRuntimeStyles';
  style.textContent = `
    .sso-badge{display:inline-flex;align-items:center;gap:6px;background:#ecfdf5;color:#0f766e;border:1px solid #bbf7d0;border-radius:999px;padding:6px 10px;font-size:12px;font-weight:900;margin-top:8px}
    .zoom-controls{display:flex;gap:6px;align-items:center;margin-top:8px}.zoom-controls input{min-width:90px;flex:1}.zoom-btn{padding:6px 10px}.zoom-readout{font-size:12px;color:#64748b;text-align:center;margin-top:4px;font-weight:800}
    .adjust-canvas{width:100%;height:100%;display:block;background:#fff;border-radius:10px}.fill-btn{background:#ecfdf5!important;color:#0f766e!important;border:1px solid #bbf7d0!important}
  `;
  document.head.appendChild(style);
}

function apiGet(params = {}) {
  return new Promise((resolve, reject) => {
    if (!CONFIG.activationEndpoint) {
      reject(new Error('رابط النظام غير مضبوط.'));
      return;
    }

    const callbackName = 'mbJsonp_' + Date.now() + '_' + Math.random().toString(36).slice(2);
    const script = document.createElement('script');
    let timer = null;
    let finished = false;

    function cleanup() {
      if (finished) return;
      finished = true;
      try { delete window[callbackName]; } catch(e) { window[callbackName] = undefined; }
      if (script && script.parentNode) script.parentNode.removeChild(script);
      if (timer) clearTimeout(timer);
    }

    window[callbackName] = function(data) {
      cleanup();
      resolve(data);
    };

    const query = new URLSearchParams({
      ...params,
      callback: callbackName,
      _ts: String(Date.now())
    });

    script.onerror = function() {
      cleanup();
      reject(new Error('تعذر الاتصال بالنظام. افتح التطبيق من جديد أو امسح الكاش.'));
    };

    timer = setTimeout(function() {
      cleanup();
      reject(new Error('انتهت مهلة الاتصال بالنظام. جرّب مرة أخرى.'));
    }, 20000);

    script.src = CONFIG.activationEndpoint + '?' + query.toString();
    document.body.appendChild(script);
  });
}

const templates = {
  '6x9': { label:'6×9', count:25, wCm:6, hCm:9, mode:'grid', cols:5, rows:5 },
  '10x15': { label:'10×15', count:9, wCm:10, hCm:15, mode:'grid', cols:3, rows:3 },
  // 4×6 على شيت مطبعجي القديم 29.7×45 سم: 7 أعمدة × 7 صفوف = 49 صورة.
  '4x6': { label:'4×6', count:49, wCm:4, hCm:6, mode:'grid', cols:7, rows:7 },
  '7x10': { label:'7×10', count:19, wCm:7, hCm:10, mode:'mixed' }
};

Studio.mount();
init();

function getDeviceId(){
  let id = localStorage.getItem('mb_device_id');

  if(!id || id === 'TEST-NEW' || id === 'TEST-PC' || id === 'test123'){
    if(window.crypto && crypto.randomUUID){
      id = 'DEV-' + crypto.randomUUID();
    }else{
      id = 'DEV-' + Date.now() + '-' + Math.random().toString(36).slice(2, 14);
    }

    localStorage.setItem('mb_device_id', id);
  }

  return id;
}


function forceReloginIfNeeded(){
  const savedVersion = localStorage.getItem('mb_force_relogin_version');

  if(savedVersion !== FORCE_RELOGIN_VERSION){
    const savedClient = JSON.parse(localStorage.getItem('mb_client') || '{}');
    // العملاء فقط يتم إخراجهم عند تغيير النسخة، أما موظف TrendOS SSO لا يحتاج تفعيل تليفون.
    if(!isStoredSsoEmployee(savedClient)){
      localStorage.removeItem('mb_client');
    }
    localStorage.setItem('mb_force_relogin_version', FORCE_RELOGIN_VERSION);
  }
}


async function checkSavedClientOnServer(client){
  const msg = $('activationMsg');

  if(!CONFIG.activationEndpoint || !client || !client.phone){
    localStorage.removeItem('mb_client');
    return false;
  }

  try{
    const deviceId = getDeviceId();
    const data = await apiGet({
      action: 'checkSession',
      phone: client.phone,
      deviceId: deviceId
    });

    if(!data || data.success !== true){
      localStorage.removeItem('mb_client');
      if(msg){
        msg.textContent = data?.message || 'تم إنهاء الجلسة. برجاء التفعيل من جديد.';
      }
      return false;
    }

    return true;
  }catch(e){
    // لو الإنترنت فصل، لا نطرد العميل فورًا عشان التطبيق يفضل قابل للاستخدام مؤقتًا.
    return true;
  }
}

async function init(){
  forceReloginIfNeeded();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(()=>{});
  }

  bindEvents();
  injectAdjustmentStyles();

  const ssoClient = tryEmployeeSsoLogin();
  if(ssoClient){
    showApp(ssoClient);
    return;
  }

  const saved = localStorage.getItem('mb_client');

  if(saved){
    const client = JSON.parse(saved);
    const ok = isStoredSsoEmployee(client) ? true : await checkSavedClientOnServer(client);

    if(ok){
      showApp(client);
    }else{
      $('activationView').classList.remove('hidden');
      $('appView').classList.add('hidden');
    }
  }
}

function bindEvents(){
  $('activateBtn').addEventListener('click', activate);
  $('activationCode').addEventListener('keydown', (e) => { if(e.key === 'Enter') activate(); });
  $('logoutBtn').addEventListener('click', () => { localStorage.removeItem('mb_client'); localStorage.removeItem('mb_sheets_sso'); localStorage.removeItem('mb_sheets_sso_user'); location.reload(); });
  $('notifyBtn').addEventListener('click', requestNotifications);
  qsa('.template').forEach(btn => btn.addEventListener('click', () => selectTemplate(btn.dataset.template)));
  $('fileInput').addEventListener('change', handleFiles);
  $('clearBtn').addEventListener('click', clearPhotos);
  $('rotateAllBtn').addEventListener('click', autoRotateAll);
  $('framePanel')?.addEventListener('input', refreshFrame);
  $('generateBtn').addEventListener('click', async()=>{const view=$('appView');view.inert=true;try{await generateSheets()}finally{view.inert=false}});

  const downloadBtn = $('downloadBtn');
  const shareBtn = $('shareBtn');

  downloadBtn.onclick = async (e) => {
    e.preventDefault();
    await downloadAll();
  };

  shareBtn.onclick = async (e) => {
    e.preventDefault();
    await shareWork();
  };
}

async function activate(){
  const phone = $('activationCode').value.trim();
  const msg = $('activationMsg');
  if(!phone){ msg.textContent = 'برجاء إدخال رقم الهاتف المسجل لدى مطبعجي بنها.'; return; }
  if(!CONFIG.activationEndpoint){ msg.textContent = 'رابط التفعيل غير مضبوط. تواصل مع مطبعجي بنها.'; return; }
  msg.textContent = 'جاري التحقق من الرقم والجهاز...';

  try{
    const deviceId = getDeviceId();
    const data = await apiGet({
      action: 'activate',
      phone: phone,
      deviceId: deviceId
    });
    if(!data || data.success !== true || data.found !== true) throw new Error(data?.message || 'not-active');

    const customer = data.customer || {};
    const client = { active:true, name:customer.name || 'عميل مطبعجي بنها', manager:customer.manager || '', phone:customer.phone || phone, type:customer.type || '', deviceId, activatedAt:new Date().toISOString() };
    localStorage.setItem('mb_client', JSON.stringify(client));
    msg.textContent = `أهلاً ${client.name}، تم تفعيل التطبيق بنجاح.`;
    setTimeout(() => showApp(client), 600);
  }catch(e){
    msg.textContent = e.message && e.message !== 'not-active' ? e.message : 'الرقم غير مسجل أو غير مفعل، برجاء التواصل مع مطبعجي بنها.';
  }
}

function showApp(client){
  $('activationView').classList.add('hidden');
  $('appView').classList.remove('hidden');
  $('helloTitle').textContent = `أهلاً ${client.name || 'بك'} 👋`;
  if(isStoredSsoEmployee(client)){
    const logoutBtn = $('logoutBtn');
    if(logoutBtn) logoutBtn.textContent = 'خروج الموظف';
    const welcome = document.querySelector('.welcome');
    if(welcome && !document.getElementById('ssoBadge')){
      const badge = document.createElement('div');
      badge.id = 'ssoBadge';
      badge.className = 'sso-badge';
      badge.textContent = 'دخول موظف من TrendOS بدون تفعيل هاتف';
      welcome.querySelector('div')?.appendChild(badge);
    }
  }
}

function selectTemplate(id){ state.template = id; refreshFrame(); state.order = null; qsa('.template').forEach(b=>b.classList.toggle('active', b.dataset.template === id)); }

function getTemplateAspectRatio(){
  const tpl = templates[state.template] || templates['6x9'];
  return tpl.wCm / tpl.hCm;
}

function getPreviewFrameSize(p){
  if(Studio.active()){const [w,h]=Studio.size(p),k=Math.min(165/w,170/h);return {w:Math.max(1,Math.round(w*k)),h:Math.max(1,Math.round(h*k))}}
  const ratio = getTemplateAspectRatio();
  const h = 150;
  const w = Math.max(80, Math.round(h * ratio));
  return { w, h };
}

function ensurePhotoDefaults(photo){
  if(typeof photo.offsetX !== 'number') photo.offsetX = 0;
  if(typeof photo.offsetY !== 'number') photo.offsetY = 0;
  if(typeof photo.zoom !== 'number' || !isFinite(photo.zoom)) photo.zoom = 1;
  if(typeof photo.rotation !== 'number') photo.rotation = 0;
  const size = getPreviewFrameSize(photo);
  photo.previewW = size.w;
  photo.previewH = size.h;
}


async function handleFiles(e){
  const files = [...e.target.files];
  state.order = null;
  for(const file of files){
    if(!file.type.startsWith('image/')) continue;
    const url = URL.createObjectURL(file);
    try{await loadImage(url)}catch{URL.revokeObjectURL(url);alert('تعذر فتح '+file.name);continue}
    const hash=globalThis.crypto?.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))).join('-'):null;
    const rotation = 0;
    state.photos.push({ hash, file, url, name:file.name, rotation, offsetX:0, offsetY:0 });
  }
  e.target.value=""; refreshFrame();
}

function clearPhotos(){
  state.photos.forEach(p=>URL.revokeObjectURL(p.url));
  [...state.outputs, ...state.cleanOutputs].forEach(o=>URL.revokeObjectURL(o.url));
  state.photos = []; state.outputs = []; state.cleanOutputs = []; state.order = null;
  $('preview').innerHTML = ''; $('fileInput').value = '';
  $('downloadBtn').classList.add('hidden'); $('shareBtn').classList.add('hidden');
  renderPhotoList();
}

function renderPhotoList(){
  Studio.summary();
  const list = $('photoList');
  list.innerHTML = '';

  state.photos.forEach((p, index)=>{
    ensurePhotoDefaults(p);

    const size = getPreviewFrameSize(p);

    const card = document.createElement('div');
    card.className = 'photo-card adjustable-card';
    card.innerHTML = `
      <div class="adjust-box" data-index="${index}" style="width:${size.w}px;height:${size.h}px;">
        <canvas class="adjust-canvas" width="${size.w}" height="${size.h}"></canvas>
      </div>

      <div class="zoom-controls">
        <button type="button" class="zoom-btn zoom-in">+</button>
        <input type="range" class="zoom-slider" min="1" max="3" step="0.01" value="${p.zoom}">
        <button type="button" class="zoom-btn zoom-out">−</button>
      </div>

      <div class="zoom-readout">التكبير: <span class="zoom-value">${Math.round(p.zoom * 100)}%</span></div>

      <div class="adjust-actions">
        <button type="button" class="rotate-btn">تدوير 90°</button>
        <button type="button" class="reset-btn">توسيط</button>
        <button type="button" class="fill-btn">ملء المقاس</button>
      </div>

      <div class="drag-hint">اسحب الصورة بالماوس أو بالإصبع، واستخدم الزوم قبل إنشاء الشيت.</div>
    `;

    Studio.card(card,p,index);
    const box = card.querySelector('.adjust-box');
    const canvas = card.querySelector('.adjust-canvas');
    const ctx = canvas.getContext('2d');
    const slider = card.querySelector('.zoom-slider');
    const zoomValue = card.querySelector('.zoom-value');
    const zoomInBtn = card.querySelector('.zoom-in');
    const zoomOutBtn = card.querySelector('.zoom-out');
    const rotateBtn = card.querySelector('.rotate-btn');
    const resetBtn = card.querySelector('.reset-btn');

    p.previewW = size.w;
    p.previewH = size.h;

    let previewImage = null;

    function drawPreview(){
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if(previewImage){
        Studio.quality(card,p,previewImage);
        if(Studio.active()){try{Studio.paint(ctx,previewImage,p,canvas.width,canvas.height)}catch{} }else drawImageSmart(
          ctx,
          previewImage,
          { x:0, y:0, w:canvas.width, h:canvas.height },
          p.rotation,
          p
        );
      }

      slider.value = String(p.zoom);
      zoomValue.textContent = `${Math.round(p.zoom * 100)}%`;

      try{
        p.adjustedDataUrl = canvas.toDataURL('image/png');
      }catch(e){}
    }

    function invalidateSheets(){
      $('exports').hidden=true;
      state.order = null;
      state.outputs = [];
      state.cleanOutputs = [];
      $('preview').innerHTML = '';
      $('downloadBtn').classList.add('hidden');
      $('shareBtn').classList.add('hidden');
      $('status').textContent = 'تم تعديل الصورة. اضغط إنشاء الشيتات مرة أخرى.';
    }

    Promise.resolve(p.img || loadImage(p.url)).then((img)=>{
      previewImage = img;
      p.img = img;
      drawPreview();
    }).catch(()=>{
      ctx.fillStyle = '#ef4444';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('تعذر تحميل الصورة', canvas.width/2, canvas.height/2);
    });

    // ===== Zoom buttons =====
    zoomInBtn.addEventListener('click', function(ev){
      ev.preventDefault();
      ev.stopPropagation();
      p.zoom = Math.min(3, +(Number(p.zoom || 1) + 0.1).toFixed(2));
      drawPreview();
      invalidateSheets();
    });

    zoomOutBtn.addEventListener('click', function(ev){
      ev.preventDefault();
      ev.stopPropagation();
      p.zoom = Math.max(1, +(Number(p.zoom || 1) - 0.1).toFixed(2));
      drawPreview();
      invalidateSheets();
    });

    slider.addEventListener('input', function(ev){
      ev.preventDefault();
      p.zoom = Math.max(1, Math.min(3, Number(slider.value || 1)));
      drawPreview();
    });

    slider.addEventListener('change', function(){
      invalidateSheets();
    });

    // ===== Rotate / reset =====
    rotateBtn.addEventListener('click', function(ev){
      ev.preventDefault();
      ev.stopPropagation();
      p.rotation = (Number(p.rotation || 0) + 90) % 360;
      p.offsetX = 0;
      p.offsetY = 0;
      drawPreview();
      invalidateSheets();
    });

    resetBtn.addEventListener('click', function(ev){
      ev.preventDefault();
      ev.stopPropagation();
      p.offsetX = 0;
      p.offsetY = 0;
      p.zoom = 1;
      drawPreview();
      invalidateSheets();
    });

    const fillBtn = card.querySelector('.fill-btn');
    if(fillBtn){
      fillBtn.addEventListener('click', function(ev){
        ev.preventDefault();
        ev.stopPropagation();
        p.offsetX = 0;
        p.offsetY = 0;
        p.zoom = getRequiredFillZoom(p);
        drawPreview();
        invalidateSheets();
      });
    }

    // ===== Drag mouse/touch =====
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let baseX = 0;
    let baseY = 0;

    function beginDrag(clientX, clientY){
      dragging = true;
      startX = clientX;
      startY = clientY;
      baseX = Number(p.offsetX || 0);
      baseY = Number(p.offsetY || 0);
      box.classList.add('dragging');
    }

    function updateDrag(clientX, clientY){
      if(!dragging) return;
      p.offsetX = baseX + (clientX - startX);
      p.offsetY = baseY + (clientY - startY);
      drawPreview();
    }

    function finishDrag(){
      if(!dragging) return;
      dragging = false;
      box.classList.remove('dragging');
      invalidateSheets();
    }

    box.addEventListener('mousedown', function(ev){
      ev.preventDefault();
      beginDrag(ev.clientX, ev.clientY);
    });

    window.addEventListener('mousemove', function(ev){
      if(!dragging) return;
      ev.preventDefault();
      updateDrag(ev.clientX, ev.clientY);
    });

    window.addEventListener('mouseup', function(){
      finishDrag();
    });

    box.addEventListener('touchstart', function(ev){
      if(!ev.touches || !ev.touches.length) return;
      ev.preventDefault();
      const t = ev.touches[0];
      beginDrag(t.clientX, t.clientY);
    }, { passive:false });

    box.addEventListener('touchmove', function(ev){
      if(!dragging || !ev.touches || !ev.touches.length) return;
      ev.preventDefault();
      const t = ev.touches[0];
      updateDrag(t.clientX, t.clientY);
    }, { passive:false });

    box.addEventListener('touchend', function(ev){
      ev.preventDefault();
      finishDrag();
    }, { passive:false });

    box.addEventListener('touchcancel', function(){
      finishDrag();
    });

    list.appendChild(card);
  });
}

function getPointerPoint(ev){
  if(ev.touches && ev.touches.length){
    return { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
  }
  if(ev.changedTouches && ev.changedTouches.length){
    return { x: ev.changedTouches[0].clientX, y: ev.changedTouches[0].clientY };
  }
  return { x: ev.clientX, y: ev.clientY };
}

async function autoRotateAll(){
  const tpl = templates[state.template];
  for(const p of state.photos){ const img = await loadImage(p.url); p.rotation = shouldRotate(img, Studio.active()?{wCm:Studio.size(p)[0],hCm:Studio.size(p)[1]}:tpl) ? 90 : 0; }
  refreshFrame(); $('status').textContent = 'تم تدوير الصور حسب القالب المختار.';
}

function shouldRotate(img, tpl){ const imgPortrait = img.naturalHeight >= img.naturalWidth; const slotPortrait = tpl.hCm >= tpl.wCm; return imgPortrait !== slotPortrait; }

function frameLayout(){
  if(!$('framed')?.checked) return null;
  const t=templates[state.template], px=(CONFIG.printDpi||300)/2.54;
  const gap=Math.round((CONFIG.gapMm||1)*px/10), margin=Math.round((CONFIG.outerMarginMm||0)*px/10);
  const w=Math.round(t.wCm*px), h=Math.round(t.hCm*px);
  const cols=Math.floor((Math.round((CONFIG.sheetWidthCm||29.7)*px)-2*margin+gap)/(w+gap));
  const rows=Math.floor((Math.round((CONFIG.sheetHeightCm||45)*px)-2*margin+gap)/(h+gap));
  const [right,left,top,bottom]=[0,1,2,3].map(i=>$('edge'+i).valueAsNumber);
  const iw=t.wCm-left-right, ih=t.hCm-top-bottom;
  const valid=[right,left,top,bottom].every(v=>Number.isFinite(v)&&v>=0)&&iw*px>=1&&ih*px>=1&&cols*rows>0;
  return {valid,w,h,cols,rows,count:cols*rows,left:left/t.wCm,top:top/t.hCm,
    width:iw/t.wCm,height:ih/t.hCm,info:valid?
    'بعد القص '+t.wCm+' × '+t.hCm+' سم، مساحة الصورة '+(+iw.toFixed(3))+' × '+(+ih.toFixed(3))+' سم، '+cols*rows+' صورة في الشيت.':
    'راجع المقاسات. لازم يفضل مكان للصورة داخل الإطار.'};
}
function refreshFrame(){
  if(!$('framed')) return;
  const f=frameLayout();
  $('frameFields').hidden=!f;
  $('frameInfo').textContent=f?.info||'';
  $('generateBtn').disabled=!!f&&!f.valid;
  for(const o of [...state.outputs,...state.cleanOutputs])URL.revokeObjectURL(o.url);
  state.outputs=[]; state.cleanOutputs=[]; state.order=null;
  $('preview').innerHTML='';
  for(const id of ['downloadBtn','shareBtn']) $(id).classList.add('hidden');
  $('status').textContent='';
  renderPhotoList();
}
function framedRects(f,W,H,gap){
  const x=(W-f.cols*f.w-(f.cols-1)*gap)/2,y=(H-f.rows*f.h-(f.rows-1)*gap)/2;
  return Array.from({length:f.count},(_,i)=>({x:Math.round(x)+(i%f.cols)*(f.w+gap),
    y:Math.round(y)+Math.floor(i/f.cols)*(f.h+gap),w:f.w,h:f.h}));
}
async function generateSheets(){
  if(!Studio.active()&&frameLayout()?.valid===false)return;
  if(state.photos.length === 0){
    $('status').textContent = 'ارفع الصور أولاً.';
    return;
  }

  $('status').textContent = 'جاري إنشاء الشيتات بجودة طباعة 300DPI...';
  await new Promise(resolve => setTimeout(resolve, 200));
  $('preview').innerHTML = '';
  state.outputs = [];
  state.cleanOutputs = [];
  state.order = null;

  try{state.outputs = await buildOutputs(true)}catch(e){$('status').textContent=e.message;return}
  $('exports').hidden=!Studio.active();

  state.outputs.forEach(o=>{
    const box = document.createElement('div');
    box.className = 'sheet-preview';

    // نعرض Canvas مصغر بدل img عشان بعض المتصفحات كانت بتعرض الشيت كصورة سوداء.
    const viewCanvas = document.createElement('canvas');
    const maxW = 280;
    const ratio = o.canvas.height / o.canvas.width;
    viewCanvas.width = maxW;
    viewCanvas.height = Math.round(maxW * ratio);

    const vctx = viewCanvas.getContext('2d');
    vctx.fillStyle = '#ffffff';
    vctx.fillRect(0, 0, viewCanvas.width, viewCanvas.height);
    vctx.imageSmoothingEnabled = true;
    vctx.imageSmoothingQuality = 'high';
    vctx.drawImage(o.canvas, 0, 0, viewCanvas.width, viewCanvas.height);

    const link = document.createElement('a');
    link.download = o.name;
    link.href = o.url;
    link.textContent = `تحميل معاينة ${o.name}`;

    box.appendChild(viewCanvas);
    box.appendChild(link);
    $('preview').appendChild(box);
  });

  $('status').textContent = `تم إنشاء ${state.outputs.length} شيت معاينة. النسخة النظيفة PNG 300DPI تُجهز عند التحميل أو الإرسال.`;
  $('downloadBtn').classList.remove('hidden');
  $('shareBtn').classList.remove('hidden');
}

async function buildOutputs(withWatermark){
  if(Studio.active())return state.outputs.length?state.outputs:Studio.render();
  const tpl = templates[state.template];
  const frame=frameLayout();
  const chunks = chunk(state.photos.flatMap(p=>Array(Studio.qty(p)).fill(p)), frame?.count || tpl.count);
  const outputs = [];

  for(let i=0; i<chunks.length; i++){
    const canvas = await drawSheet(chunks[i], tpl, withWatermark, frame);

    let blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', 1.0));
    let url = '';

    if(blob){
      blob = await addPngDpiMetadata(blob, Number(CONFIG.printDpi || 300));
      url = URL.createObjectURL(blob);
    }else{
      url = canvas.toDataURL('image/png');
      blob = await dataUrlToBlob(url);
      blob = await addPngDpiMetadata(blob, Number(CONFIG.printDpi || 300));
      url = URL.createObjectURL(blob);
    }

    const suffix = withWatermark ? '_Preview_Watermark' : '_CLEAN_HD_300DPI_Print';
    const stamp = getTimestampForFile();
    const orderPart = state.order?.orderId ? cleanFilePart(state.order.orderId) + '_' : '';
    const name = `${orderPart}Matbagy_Banha_${cleanFilePart(tpl.label)}_Sheet_${String(i+1).padStart(3,'0')}${suffix}_${stamp}.png`;

    outputs.push({ blob, url, name, canvas });
  }

  return outputs;
}

function dataUrlToBlob(dataUrl){
  const parts = dataUrl.split(',');
  const mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/png';
  const bin = atob(parts[1]);
  const len = bin.length;
  const arr = new Uint8Array(len);
  for(let i=0; i<len; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type:mime });
}



/*
  يضيف pHYs metadata داخل ملف PNG حتى برامج الطباعة تقرأه 300DPI بدل 72DPI.
  حجم البكسلات هو الأساس، لكن هذه البيانات تمنع برامج كثيرة من فتح الملف بمقاس طباعة غلط.
*/
async function addPngDpiMetadata(blob, dpi = 300){
  try{
    if(!blob || blob.type !== 'image/png') return blob;

    const bytes = new Uint8Array(await blob.arrayBuffer());
    const sig = [137,80,78,71,13,10,26,10];

    for(let i=0; i<sig.length; i++){
      if(bytes[i] !== sig[i]) return blob;
    }

    const ppm = Math.round(Number(dpi || 300) / 0.0254);
    const data = new Uint8Array(9);
    writeUint32BE(data, 0, ppm);
    writeUint32BE(data, 4, ppm);
    data[8] = 1; // meter

    const physChunk = makePngChunk('pHYs', data);

    let offset = 8;
    let insertAt = -1;
    let existingStart = -1;
    let existingEnd = -1;

    while(offset + 8 <= bytes.length){
      const len = readUint32BE(bytes, offset);
      const type = String.fromCharCode(bytes[offset+4], bytes[offset+5], bytes[offset+6], bytes[offset+7]);
      const chunkStart = offset;
      const chunkEnd = offset + 12 + len;

      if(type === 'IHDR') insertAt = chunkEnd;
      if(type === 'pHYs'){
        existingStart = chunkStart;
        existingEnd = chunkEnd;
        break;
      }
      if(type === 'IDAT' && insertAt > -1) break;

      offset = chunkEnd;
    }

    let out;
    if(existingStart >= 0){
      out = concatUint8(
        bytes.slice(0, existingStart),
        physChunk,
        bytes.slice(existingEnd)
      );
    }else if(insertAt >= 0){
      out = concatUint8(
        bytes.slice(0, insertAt),
        physChunk,
        bytes.slice(insertAt)
      );
    }else{
      return blob;
    }

    return new Blob([out], { type:'image/png' });
  }catch(e){
    console.warn('تعذر إضافة بيانات DPI للـ PNG:', e);
    return blob;
  }
}

function makePngChunk(type, data){
  const typeBytes = new TextEncoder().encode(type);
  const out = new Uint8Array(12 + data.length);
  writeUint32BE(out, 0, data.length);
  out.set(typeBytes, 4);
  out.set(data, 8);
  const crcInput = new Uint8Array(typeBytes.length + data.length);
  crcInput.set(typeBytes, 0);
  crcInput.set(data, typeBytes.length);
  writeUint32BE(out, 8 + data.length, pngCrc32(crcInput));
  return out;
}

function readUint32BE(arr, offset){
  return ((arr[offset] << 24) | (arr[offset+1] << 16) | (arr[offset+2] << 8) | arr[offset+3]) >>> 0;
}

function writeUint32BE(arr, offset, value){
  value = Number(value) >>> 0;
  arr[offset] = (value >>> 24) & 255;
  arr[offset+1] = (value >>> 16) & 255;
  arr[offset+2] = (value >>> 8) & 255;
  arr[offset+3] = value & 255;
}

function concatUint8(){
  const arrays = Array.from(arguments);
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  arrays.forEach(a => { out.set(a, pos); pos += a.length; });
  return out;
}

let __pngCrcTable = null;
function pngCrc32(bytes){
  if(!__pngCrcTable){
    __pngCrcTable = [];
    for(let n=0; n<256; n++){
      let c = n;
      for(let k=0; k<8; k++){
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      __pngCrcTable[n] = c >>> 0;
    }
  }

  let c = 0xffffffff;
  for(let i=0; i<bytes.length; i++){
    c = __pngCrcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}



async function drawSheet(photos, tpl, withWatermark=true, frame=null){
  // v105: جودة طباعة حقيقية. الشيت النهائي يرسم من الصورة الأصلية، وليس من معاينة صغيرة.
  const dpi = Number(CONFIG.printDpi || 300);
  const W = Math.round((CONFIG.sheetWidthCm || 29.7) * CM_TO_IN * dpi);
  const H = Math.round((CONFIG.sheetHeightCm || 45) * CM_TO_IN * dpi);
  const gap = Math.round(((CONFIG.gapMm || 1) / 10) * CM_TO_IN * dpi);
  const margin = Math.round(((CONFIG.outerMarginMm || 0) / 10) * CM_TO_IN * dpi);

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;

  const ctx = c.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const rects = frame ? framedRects(frame,W,H,gap) : getRects(tpl, W, H, gap, margin);

  for(let i=0; i<Math.min(photos.length, rects.length); i++){
    const rect = rects[i];
    const photo = photos[i];

    try{
      const img = photo.img || await loadImage(photo.url);
      photo.img = img;

      // لو القالب نفسه محتاج 3 صور مقلوبة في 7×10، نحافظ على ذلك فقط.
      const rotation = rect.forceRotate ? 90 : Number(photo.rotation || 0);

      drawImageSmart(ctx, img, rect, rotation, photo, frame);
      if(frame) continue;

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, Math.round(dpi/180));
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    }catch(err){
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = Math.max(1, Math.round(dpi/180));
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
      ctx.fillStyle = '#64748b';
      ctx.font = `${Math.round(dpi*0.08)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('تعذر تحميل الصورة', rect.x + rect.w/2, rect.y + rect.h/2);
    }
  }

  // Watermark disabled in v109
  // // Watermark disabled in v110

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `${Math.round(dpi*0.065)}px sans-serif`;
  ctx.textAlign='left';
  ctx.fillText('Powered by Matbagy Banha', Math.max(8, margin), H - Math.max(8, margin/2));

  return c;
}

function drawWatermark(ctx, W, H){
  ctx.save();
  ctx.globalAlpha = 0.20;
  ctx.fillStyle = '#0f766e';
  ctx.textAlign = 'center';
  ctx.font = `${Math.round(W/12)}px sans-serif`;
  ctx.translate(W/2, H/2);
  ctx.rotate(-0.45);
  ctx.fillText('مطبعجي بنها', 0, -40);
  ctx.font = `${Math.round(W/24)}px sans-serif`;
  ctx.fillText('معاينة', 0, 70);
  ctx.restore();
}

function getRects(tpl, W, H, gap, margin){
  if(tpl.mode === 'grid'){
    const cols = tpl.cols, rows = tpl.rows;
    const availW = W - margin*2 - gap*(cols-1); const availH = H - margin*2 - gap*(rows-1); const ratio = tpl.wCm / tpl.hCm;
    let cellW = availW / cols; let cellH = cellW / ratio;
    if(cellH * rows > availH){ cellH = availH / rows; cellW = cellH * ratio; }
    const gridW = cellW*cols + gap*(cols-1); const gridH = cellH*rows + gap*(rows-1);
    const startX = (W - gridW) / 2; const startY = (H - gridH) / 2; const rects=[];
    for(let r=0;r<rows;r++) for(let col=0;col<cols;col++) rects.push({x:Math.round(startX+col*(cellW+gap)), y:Math.round(startY+r*(cellH+gap)), w:Math.round(cellW), h:Math.round(cellH)});
    return rects;
  }
  const ratioP = tpl.wCm / tpl.hCm, ratioL = tpl.hCm / tpl.wCm; const availW = W - margin*2, availH = H - margin*2;
  let pW = (availW - gap*3) / 4, pH = pW / ratioP, lW = (availW - gap*2) / 3, lH = lW / ratioL;
  const totalH = pH*4 + gap*4 + lH; if(totalH > availH){ const scale = availH / totalH; pW*=scale; pH*=scale; lW*=scale; lH*=scale; }
  const rects=[]; const portraitW = pW*4 + gap*3; const fullH = pH*4 + gap*4 + lH; const startX = (W - portraitW)/2; const startY = (H - fullH)/2;
  for(let r=0;r<4;r++) for(let col=0;col<4;col++) rects.push({x:Math.round(startX+col*(pW+gap)), y:Math.round(startY+r*(pH+gap)), w:Math.round(pW), h:Math.round(pH)});
  const landW = lW*3 + gap*2; const lStartX = (W - landW)/2; const lY = startY + pH*4 + gap*4;
  for(let col=0;col<3;col++) rects.push({x:Math.round(lStartX+col*(lW+gap)), y:Math.round(lY), w:Math.round(lW), h:Math.round(lH), forceRotate:true});
  return rects;
}

function drawImageSmart(ctx, img, rect, rotation, photo = {}, frame=frameLayout()){
  const outer=rect;
  if(frame?.valid){
    // Fit inside the white border.
    rect={x:rect.x+rect.w*frame.left,y:rect.y+rect.h*frame.top,w:rect.w*frame.width,h:rect.h*frame.height};
  }
  ctx.save();

  ctx.fillStyle = Studio.active()?$('bg').value:'#ffffff';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();

  const r = ((Number(rotation || 0) % 360) + 360) % 360;
  const rotated90 = r === 90 || r === 270;

  const originalW = Number(img.naturalWidth || img.videoWidth || img.width || 0);
  const originalH = Number(img.naturalHeight || img.videoHeight || img.height || 0);

  if(!originalW || !originalH){
    ctx.restore();
    return;
  }

  const fittedW = rotated90 ? originalH : originalW;
  const fittedH = rotated90 ? originalW : originalH;

  // Contain: الصورة كاملة بدون قص تلقائي.
  const containScale = ((Studio.active()?$("fit").value==="cover":frame?.valid) ? Math.max : Math.min)(rect.w / fittedW, rect.h / fittedH);

  // الزوم موحد للطول والعرض، فيحافظ على النسبة الأصلية.
  const zoom = Math.max(1, Number(photo.zoom || 1));
  const scale = containScale * zoom;

  const drawW = originalW * scale;
  const drawH = originalH * scale;

  const previewW = Math.max(1, Number(photo.previewW || rect.w || 100));
  const previewH = Math.max(1, Number(photo.previewH || rect.h || 150));

  // نحول تحريك المعاينة الصغيرة إلى تحريك نسبي داخل خانة الطباعة الكبيرة.
  const offsetX = (Number(photo.offsetX || 0) / previewW) * rect.w;
  const offsetY = (Number(photo.offsetY || 0) / previewH) * rect.h;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.translate(rect.x + rect.w / 2 + offsetX, rect.y + rect.h / 2 + offsetY);
  ctx.rotate(r * Math.PI / 180);
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);

  ctx.restore();
  if(frame?.valid){
    ctx.save(); ctx.strokeStyle="#000"; ctx.lineWidth=Math.max(1,outer.w/frame.w*(CONFIG.printDpi||300)/150);
    const d=ctx.lineWidth/2;
    ctx.strokeRect(outer.x+d,outer.y+d,outer.w-2*d,outer.h-2*d);
    ctx.restore();
  }
}

function loadImage(src){
  return new Promise((resolve, reject)=>{
    const img = new Image();

    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر تحميل الصورة'));

    img.src = src;

    if(img.complete && (img.naturalWidth || img.width)){
      resolve(img);
    }
  });
}

function chunk(arr, n){ const out=[]; for(let i=0;i<arr.length;i+=n) out.push(arr.slice(i,i+n)); return out; }
async function downloadAll(){
  if(state.photos.length === 0){
    $('status').textContent = 'ارفع الصور أولاً.';
    return;
  }

  try{
    $('status').textContent = 'جاري تجهيز ملفات الطباعة النظيفة PNG 300DPI...';
    state.cleanOutputs = await buildOutputs(false);

    state.cleanOutputs.forEach(o=>{
      const a = document.createElement('a');
      a.href = o.url;
      a.download = o.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
    });

    $('status').textContent = `تم تحميل ${state.cleanOutputs.length} ملف طباعة نظيف HD 300DPI بدون علامة مائية. أرسلها كـ Document / ملف فقط.`;
  }catch(e){
    $('status').textContent = e.message || 'حدث خطأ أثناء تجهيز ملفات الطباعة النظيفة.';
  }
}

async function ensureOrderCreated(){
  if(state.order?.orderId) return state.order;

  const client = JSON.parse(localStorage.getItem('mb_client') || '{}');
  if(!CONFIG.activationEndpoint) throw new Error('رابط النظام غير مضبوط.');

  const data = await apiGet({
    action: 'createOrder',
    phone: client.phone || '',
    customerName: client.name || '',
    customerType: client.type || '',
    template: Studio.label(),
    photoCount: String(Studio.total()),
    sheetCount: String(state.outputs.length)
  });

  if(!data || data.success !== true) throw new Error(data?.message || 'تعذر إنشاء الطلب.');

  state.order = data;
  return data;
}


function getRequiredFillZoom(photo){
  const tpl = templates[state.template] || templates['6x9'];
  if(Studio.active()&&$('fit').value==='cover')return 1;
  const f=Studio.active()?Studio.spec(photo):null;
  const frameRatio = f?(f.w-f.l-f.r)/(f.h-f.t-f.d):tpl.wCm / tpl.hCm;
  const img = photo.img;
  if(!img) return 1.01;

  const r = ((Number(photo.rotation || 0) % 360) + 360) % 360;
  const rotated90 = r === 90 || r === 270;
  const iw = rotated90 ? (img.naturalHeight || img.height) : (img.naturalWidth || img.width);
  const ih = rotated90 ? (img.naturalWidth || img.width) : (img.naturalHeight || img.height);
  if(!iw || !ih) return 1.01;

  const imageRatio = iw / ih;

  // zoom المطلوب لتحويل contain إلى cover بدون تمديد.
  let zoom = 1;
  if(imageRatio > frameRatio){
    // الصورة أعرض من الخانة: تحتاج تكبير حسب الارتفاع.
    zoom = imageRatio / frameRatio;
  }else{
    // الصورة أطول من الخانة: تحتاج تكبير حسب العرض.
    zoom = frameRatio / imageRatio;
  }

  return Math.max(1, Math.min(3, +(zoom + 0.01).toFixed(2)));
}

function getTimestampForFile(){
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${y}${m}${day}_${h}${min}`;
}

function cleanFilePart(value){
  return String(value || '')
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, '_')
    .replace(/[^\u0600-\u06FFa-zA-Z0-9_.-]/g, '')
    .slice(0, 80);
}

function getReviewSummaryText(){
  const tpl = templates[state.template];
  const sheetCount = state.outputs.length;
  const client = JSON.parse(localStorage.getItem('mb_client') || '{}');

  return {
    clientName: client.name || 'عميل',
    clientPhone: client.phone || '',
    templateLabel: Studio.label(),
    photoCount: Studio.total(),
    sheetCount,
    quality: 'HD 300DPI',
    output: 'نسخة نظيفة بدون Watermark',
    source: 'تطبيق مطبعجي بنها'
  };
}

function showSendReviewModal(){
  if(state.reviewOpen) return Promise.resolve(false);
  state.reviewOpen = true;

  return new Promise((resolve)=>{
    const s = getReviewSummaryText();

    const backdrop = document.createElement('div');
    backdrop.className = 'review-backdrop';

    backdrop.innerHTML = `
      <div class="review-modal">
        <h3>مراجعة الطلب قبل الإرسال</h3>

        <div class="review-summary">
          <div><b>العميل:</b> ${s.clientName}</div>
          <div><b>رقم العميل:</b> ${s.clientPhone}</div>
          <div><b>القالب:</b> ${s.templateLabel}</div>
          <div><b>عدد الصور:</b> ${s.photoCount}</div>
          <div><b>عدد الشيتات:</b> ${s.sheetCount}</div>
          <div><b>الجودة:</b> ${s.quality}</div>
          <div><b>الإخراج:</b> ${s.output}</div>
        </div>

        <div class="review-warning">
          مهم: لو ظهرت حواف بيضاء في المعاينة، استخدم الزوم والتحريك أو زر "ملء المقاس".
          زر ملء المقاس قد يسبب قص جزء بسيط من الصورة، لكنه يمنع الحواف البيضاء.
        </div>

        <label class="review-confirm">
          <input id="reviewOk" type="checkbox">
          <span>راجعت الصور والشيتات، وأوافق على إرسال نسخة الطباعة النظيفة HD 300DPI.</span>
        </label>

        <div class="review-actions">
          <button type="button" class="cancel">رجوع للتعديل</button>
          <button type="button" class="send">إرسال النسخة النظيفة</button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);

    const close = (value) => {
      state.reviewOpen = false;
      backdrop.remove();
      resolve(value);
    };

    backdrop.querySelector('.cancel').onclick = () => close(false);

    backdrop.querySelector('.send').onclick = () => {
      const ok = backdrop.querySelector('#reviewOk').checked;
      if(!ok){
        alert('برجاء تأكيد أنك راجعت الصور قبل الإرسال.');
        return;
      }
      close(true);
    };
  });
}

async function tryUploadCleanOutputsToBrowserEndpoint(order, outputs){
  // حل اختياري مستقبلي:
  // لو أضفت في config.js:
  // uploadEndpoint: 'رابط Apps Script أو سيرفر'
  // البرنامج هيحاول يرفع ملفات الطباعة من المتصفح.
  if(!CONFIG.uploadEndpoint) return null;

  const filesPayload = [];

  for(const o of outputs){
    const base64 = await blobToBase64(o.blob);
    filesPayload.push({
      name: o.name,
      type: o.blob.type || 'image/png',
      base64
    });
  }

  const payload = {
    action: 'uploadPrintFiles',
    orderId: order.orderId || '',
    template: Studio.label(),
    quality: 'HD 300DPI',
    clean: true,
    files: filesPayload
  };

  const res = await fetch(CONFIG.uploadEndpoint, {
    method:'POST',
    headers:{ 'Content-Type':'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });

  const data = await res.json().catch(()=>null);
  if(!data || data.success !== true){
    throw new Error(data?.message || 'فشل رفع الملفات من المتصفح.');
  }

  return data;
}

function blobToBase64(blob){
  return new Promise((resolve, reject)=>{
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}



async function buildCleanZipFile(outputs, order){
  if(!window.JSZip){
    return null;
  }

  const zip = new JSZip();

  outputs.forEach((o)=>{
    zip.file(o.name, o.blob);
  });

  const tpl = templates[state.template];
  const orderId = order?.orderId ? cleanFilePart(order.orderId) : 'NO_ORDER';
  const name = `${orderId}_Matbagy_Banha_${cleanFilePart(tpl.label)}_${outputs.length}Sheets_CLEAN_HD_300DPI_${getTimestampForFile()}.zip`;

  const blob = await zip.generateAsync({
    type:'blob',
    compression:'DEFLATE',
    compressionOptions:{ level:6 }
  });

  return new File([blob], name, { type:'application/zip' });
}

function downloadBlobFile(file){
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(()=>URL.revokeObjectURL(url), 2000);
}


async function shareWork(){
  if(state.isSending){
    $('status').textContent = 'جاري تجهيز الإرسال بالفعل، انتظر لحظات...';
    return;
  }

  if(state.photos.length === 0){
    $('status').textContent = 'ارفع الصور أولاً.';
    return;
  }

  if(state.outputs.length === 0){
    $('status').textContent = 'اضغط إنشاء الشيتات أولًا قبل تجهيز ملف الإرسال.';
    return;
  }

  if(!confirm(Studio.label()+'\n'+Studio.total()+' نسخة على '+state.outputs.length+' شيت\nراجعت الصور والمقاسات وأوافق على تجهيز الطلب؟'))return;
  state.isSending = true;
  const shareBtn = $('shareBtn');
  const oldText = shareBtn.textContent;
  shareBtn.disabled = true;
  shareBtn.textContent = 'جاري التجهيز...';

  try{
    $('status').textContent = 'جاري تجهيز ملف الطباعة ZIP HD 300DPI...';

    const order = await ensureOrderCreated();

    // نسخة نظيفة بدون Watermark وبجودة 300DPI.
    state.cleanOutputs = await buildOutputs(false);

    const client = JSON.parse(localStorage.getItem('mb_client') || '{}');

    const text = [
      'طلب جديد من تطبيق مطبعجي بنها ✅',
      '',
      `رقم الطلب: ${order.orderId}`,
      `العميل: ${client.name || 'عميل'}`,
      `رقم العميل: ${client.phone || ''}`,
      `نوع العميل: ${client.type || ''}`,
      `القالب: ${Studio.label()}`,
      `عدد الصور: ${Studio.total()}`,
      `عدد الشيتات: ${state.cleanOutputs.length}`,
      'الجودة: HD 300DPI',
      'الحالة: جاهز للطباعة',
      'الأولوية: عاجل',
      'المصدر: تطبيق مطبعجي شيتات',
      '',
      'تم تجهيز ملف ZIP يحتوي على شيتات الطباعة النظيفة بدون علامة مائية.',
      'مهم: الملف يجب إرساله كـ Document / ملف وليس كصور مضغوطة.'
    ].join('\n');

    let zipFile = null;

    if(window.JSZip){
      zipFile = await buildCleanZipFile(state.cleanOutputs, order);
    }

    if(zipFile){
      downloadBlobFile(zipFile);
      $('status').textContent = 'تم تحميل ملف ZIP. افتح واتساب وأرفق الملف كـ Document.';
    }else{
      // fallback لو JSZip لم يتم تحميله: نزّل الشيتات منفردة.
      state.cleanOutputs.forEach(o=>{
        const file = new File([o.blob], o.name, { type:'image/png' });
        downloadBlobFile(file);
      });
      $('status').textContent = 'تم تحميل ملفات الطباعة. افتح واتساب وأرفقها كـ Document.';
    }

    await new Promise(resolve => setTimeout(resolve, 700));

    alert(
      'تم تجهيز وتحميل ملف الطباعة ✅\n\n' +
      'سيتم فتح واتساب الآن.\n\n' +
      'مهم جدًا:\n' +
      'من واتساب اختر المرفقات ثم Document / مستند، وارسل ملف ZIP الذي تم تحميله.\n\n' +
      'لا ترسل الملف كصورة حتى لا تقل الجودة.'
    );

    const phone = (CONFIG.whatsappNumber || '').replace(/[^\\d]/g, '');
    const waUrl = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;

    window.location.href = waUrl;
  }catch(e){
    console.error(e);
    $('status').textContent = e.message || 'حدث خطأ أثناء تجهيز ملف الإرسال.';
    alert('حدث خطأ أثناء تجهيز ملف الإرسال. جرّب تقليل عدد الصور أو أعد فتح التطبيق.');
  }finally{
    state.isSending = false;
    shareBtn.disabled = false;
    shareBtn.textContent = oldText;
  }
}

async function requestNotifications(){
  if(!('Notification' in window)){ alert('الإشعارات غير مدعومة على هذا الجهاز.'); return; }
  const p = await Notification.requestPermission();
  if(p === 'granted') new Notification('مطبعجي بنها', { body:'تم تفعيل الإشعارات. ستصلك العروض الجديدة هنا.' });
}

