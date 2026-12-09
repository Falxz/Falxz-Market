// FALXZ MARKET - Frontend API & Authentication

const API_BASE = "https://sentences-sensitive-outdoors-dean.trycloudflare.com";

document.addEventListener("DOMContentLoaded", () => {
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");

  function showMessage(message, success = false) {
    const element = document.getElementById("form-message");
    if (!element) return;
    element.textContent = message;
    element.style.color = success ? "#b8ff65" : "#ff8585";
  }

  async function readResponse(response) {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      let message = data.detail || "Terjadi kesalahan.";
      if (Array.isArray(message)) {
        message = message.map(item => item.msg || "Input tidak valid").join(", ");
      }
      throw new Error(message);
    }
    return data;
  }

  async function submitForm(form, endpoint, successHandler) {
    const button = form.querySelector('button[type="submit"]');
    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = "Memproses...";
    showMessage("");

    try {
      const payload = Object.fromEntries(new FormData(form).entries());

      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await readResponse(response);
      await successHandler(data);
    } catch (error) {
      showMessage(error.message || "Tidak dapat terhubung ke server.");
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  }

  if (registerForm) {
    registerForm.addEventListener("submit", event => {
      event.preventDefault();

      submitForm(registerForm, "/auth/register", () => {
        registerForm.reset();
        showMessage("Pendaftaran berhasil! Silakan masuk ke akunmu.", true);
      });
    });
  }

  if (loginForm) {
    loginForm.addEventListener("submit", event => {
      event.preventDefault();

      submitForm(loginForm, "/auth/login", async data => {
        if (!data.access_token) {
          throw new Error("Server tidak memberikan token login.");
        }

        sessionStorage.setItem("falxz_access_token", data.access_token);
        window.location.href = "index.html";
      });
    });
  }

  // Periksa sesi pengguna pada halaman utama.
  const navActions = document.querySelector(".nav-actions");
  const token = sessionStorage.getItem("falxz_access_token");

  if (navActions && token) {
    fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(readResponse)
      .then(user => {
        navActions.replaceChildren();

        const account = document.createElement("span");
        account.textContent = user.email;
        account.style.cssText = "color:#b8ff65;font-size:12px";
        navActions.appendChild(account);

        const logout = document.createElement("button");
        logout.type = "button";
        logout.className = "button button-small";
        logout.textContent = "Keluar";

        logout.addEventListener("click", () => {
          sessionStorage.removeItem("falxz_access_token");
          window.location.reload();
        });

        navActions.appendChild(logout);
      })
      .catch(() => {
        sessionStorage.removeItem("falxz_access_token");
      });
  }
});
