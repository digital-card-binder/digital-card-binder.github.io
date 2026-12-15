"use strict";

(function () {
  function cardContainer(image) {
    return image.closest(".catalog-card") || image.closest(".dialog-card-image");
  }

  function clearImageError(image) {
    cardContainer(image)?.classList.remove("has-image-error");
  }

  // card-image-cdn owns retries. A second delayed src assignment here
  // could restore a previous detail card after the user moved on.
  document.addEventListener("load", (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    if (!image.matches(".card-image, #catalog-dialog-image")) return;
    clearImageError(image);
  }, true);

})();
