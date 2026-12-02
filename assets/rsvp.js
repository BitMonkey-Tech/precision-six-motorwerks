// Event RSVP form in the home page Events section.
//
// Sends RSVPs to the same Google Apps Script web app as the "Join the P6
// Community" popup (subscribe.js). The extra form=rsvp field tells the script
// to write the row to the "RSVPs" tab instead of "Subscribers"
// (see /google-apps-script/p6-subscribers.gs).

(function () {
  // Same /exec URL as SHEET_URL in subscribe.js. Keep the two in step if the
  // script is ever redeployed under a new URL.
  const SHEET_URL =
    "https://script.google.com/macros/s/AKfycbwvNaYHF3QHWHj-iwsjxVPB8JNp3ex3_ilvKI3b2laVKfSvyCRK0HMtnMtkiWwimWjE/exec";

  document.querySelectorAll(".js-rsvp").forEach((form) => {
    const box = form.closest(".ev-rsvp");
    const status = form.querySelector(".form-status");
    const submitBtn = form.querySelector('button[type="submit"]');

    form.addEventListener("submit", async (event) => {
      // Stop the browser's normal submit (which would leave the page) and
      // send the data in the background with fetch instead.
      event.preventDefault();
      submitBtn.disabled = true;
      status.textContent = "Saving your spot…";
      status.classList.remove("error");

      const data = new URLSearchParams(new FormData(form));
      data.set("form", "rsvp");
      data.set("page", location.pathname);

      try {
        // URL encoded body = a "simple" request, so no CORS preflight to Google.
        const res = await fetch(SHEET_URL, { method: "POST", body: data });
        const result = await res.json().catch(() => ({}));
        if (!res.ok || !result.ok) throw new Error(result.error || `HTTP ${res.status}`);

        // Swap the form for the thank you message.
        form.hidden = true;
        box.querySelector(".ev-thanks").hidden = false;
      } catch (err) {
        status.textContent = "Something went wrong. Please try again.";
        status.classList.add("error");
        submitBtn.disabled = false;
      }
    });
  });
})();
