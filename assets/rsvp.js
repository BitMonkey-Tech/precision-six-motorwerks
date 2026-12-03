// Grand Opening RSVP form in the home page Events section.
//
// Works like the "Join the P6 Community" popup (subscribe.js), but sends to its
// own Google Apps Script web app, which writes each RSVP to the
// "Grand opening RSVP" Google Sheet and emails the guest a welcome letter
// (see /google-apps-script/grand-opening-rsvp.gs).

(function () {
  // Paste the "Grand opening RSVP" Apps Script "Web app URL" (ends in /exec)
  // here. Until it is set, the form shows a message instead of sending.
  const RSVP_URL =
    "https://script.google.com/macros/s/AKfycbwxNnAmFyw5UhXHO64hU-vrpy-EuoRT9nRqWLBRIU6wc0eASL1C-R4TjulIHIPudh6V/exec";

  document.querySelectorAll(".js-rsvp").forEach((form) => {
    const box = form.closest(".ev-rsvp");
    const status = form.querySelector(".form-status");
    const submitBtn = form.querySelector('button[type="submit"]');

    form.addEventListener("submit", async (event) => {
      // Stop the browser's normal submit (which would leave the page) and
      // send the data in the background with fetch instead.
      event.preventDefault();
      if (!RSVP_URL) {
        status.textContent = "RSVPs are not connected yet.";
        status.classList.add("error");
        return;
      }

      submitBtn.disabled = true;
      status.textContent = "Saving your spot…";
      status.classList.remove("error");

      const data = new URLSearchParams(new FormData(form));
      data.set("page", location.pathname);

      try {
        // URL encoded body = a "simple" request, so no CORS preflight to Google.
        const res = await fetch(RSVP_URL, { method: "POST", body: data });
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
