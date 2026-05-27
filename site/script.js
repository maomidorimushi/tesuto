// ---------- モバイルナビの開閉 ----------
const toggle = document.querySelector(".nav-toggle");
const nav    = document.querySelector(".site-nav");

toggle.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
});

nav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    nav.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  });
});

// フッターの年号を自動更新
document.getElementById("year").textContent = new Date().getFullYear();

// ---------- お問い合わせフォーム（Supabase） ----------
(function () {
  const form      = document.getElementById("contactForm");
  const statusEl  = document.getElementById("formStatus");
  const submitBtn = document.getElementById("submitBtn");

  if (!form) return;

  // 設定値チェック
  if (
    typeof SUPABASE_URL === "undefined" ||
    SUPABASE_URL === "YOUR_SUPABASE_URL" ||
    typeof SUPABASE_ANON_KEY === "undefined" ||
    SUPABASE_ANON_KEY === "YOUR_SUPABASE_ANON_KEY"
  ) {
    statusEl.textContent = "⚠️ supabase-config.js に接続情報を設定してください。";
    statusEl.className   = "form-status error";
    return;
  }

  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name    = form.name.value.trim();
    const company = form.company.value.trim();
    const email   = form.email.value.trim();
    const message = form.message.value.trim();

    // 簡易バリデーション
    if (!name || !email || !message) {
      showStatus("必須項目をすべて入力してください。", "error");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showStatus("メールアドレスの形式が正しくありません。", "error");
      return;
    }

    submitBtn.disabled    = true;
    submitBtn.textContent = "送信中…";
    showStatus("", "");

    const { error } = await client
      .from("contact_submissions")
      .insert([{ name, company: company || null, email, message }]);

    submitBtn.disabled    = false;
    submitBtn.textContent = "送信する";

    if (error) {
      console.error("Supabase insert error:", error);
      showStatus("送信に失敗しました。しばらくしてから再度お試しください。", "error");
    } else {
      showStatus("お問い合わせを受け付けました。担当者よりご連絡いたします。", "success");
      form.reset();
    }
  });

  function showStatus(msg, type) {
    statusEl.textContent = msg;
    statusEl.className   = "form-status" + (type ? " " + type : "");
  }
})();
