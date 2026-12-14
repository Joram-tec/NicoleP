const notice = document.querySelector("#update-notice");
const updateButton = document.querySelector("#refresh-update");
let registration = null;
let refreshAfterActivation = false;
let toastTimeout = 0;

function announce(message, isError = false) {
  const region = document.querySelector("#toast-region");
  if (!region) return;
  region.replaceChildren();
  const toast = document.createElement("div");
  toast.className = `toast${isError ? " error" : ""}`;
  toast.textContent = message;
  region.append(toast);
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.remove(), 4400);
}

function revealIfWaiting() {
  if (registration?.waiting && navigator.serviceWorker.controller && notice) notice.hidden = false;
}

function watchInstallingWorker() {
  const installing = registration?.installing;
  if (!installing) return;
  installing.addEventListener("statechange", revealIfWaiting);
}

function activateWaitingWorker() {
  const waiting = registration?.waiting;
  if (!waiting) {
    announce("The update is already ready. Refresh the page when it suits you.");
    return;
  }
  refreshAfterActivation = true;
  waiting.postMessage({ type: "SKIP_WAITING" });
}

if (updateButton) updateButton.addEventListener("click", activateWaitingWorker);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (refreshAfterActivation) window.location.reload();
  });
  navigator.serviceWorker.register("./sw.js", { scope: "./" }).then((activeRegistration) => {
    registration = activeRegistration;
    registration.addEventListener("updatefound", watchInstallingWorker);
    watchInstallingWorker();
    revealIfWaiting();
    registration.update().catch(() => announce("I couldn't check for an app update just now. Your saved information is safe.", true));
  }).catch(() => announce("Offline install isn't available right now, but you can still use the app online.", true));
}
