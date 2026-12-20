# Firebase Google sign-in on GitHub Pages

The iOS Home Screen app uses the same-origin Firebase sign-in helpers. The other browsers still use the existing Firebase Hosting auth domain.

Before releasing this flow, open **Firebase Console → pokemon-dex-40e92 → Authentication → Settings → Authorized domains** and confirm that `digital-card-binder.github.io` is listed. Then open **Google Cloud Console → pokemon-dex-40e92 → Google Auth Platform → Clients**, select the existing Web application client used by **Firebase Authentication → Sign-in method → Google**, and add `https://digital-card-binder.github.io/__/auth/handler` under **Authorized redirect URIs**. Keep the existing Firebase Hosting callback in the list.

The helper files are the [Firebase-documented self-hosted copies](https://firebase.google.com/docs/auth/web/redirect-best-practices#self-host-the-sign-in-helper-code-in-your-domain). Periodically refresh `handler`, `iframe`, `links` and their companion scripts from the existing project's `pokemon-dex-40e92.firebaseapp.com` site. Save the three HTML responses as `handler.html`, `iframe.html`, and `links.html` so GitHub Pages serves the extensionless URLs with an HTML content type. The source project's Hosting `/__/firebase/init.json` returned 404, so the local file uses the existing public Web app configuration with the Pages auth domain.
