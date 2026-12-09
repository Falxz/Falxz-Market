// FALXZ MARKET - frontend bootstrap
// Integrasi API katalog dan autentikasi akan ditambahkan pada tahap berikutnya.
document.addEventListener("DOMContentLoaded", () => {
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
});
