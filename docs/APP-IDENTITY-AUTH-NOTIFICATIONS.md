# NANCYFLIX 8.10.4 — auth, standalone and notification reliability

- Removed the passwordless email-link panel from the sign-in UI. Email/password, Google sign-in (when configured), password reset and registration remain.
- The boot flow no longer shows the sign-in gate before Firebase emits its initial persisted-auth state. A valid saved Firebase session should enter the app directly.
- Historical in-app notifications are no longer deleted merely because their `srcVersion` differs from the current app version. The update-centre notice for the current update can still be dismissed after applying or snoozing that update.
- The web app manifest requests `display: standalone` only. On supported Android devices this opens as an installed PWA without normal browser navigation controls.

## Platform limitation
A PWA is still a web app running in the installed browser's web runtime. Android/Chrome may still display Chrome/WebAPK or browser-provider wording for some system notifications, install/update prompts, permission dialogs and OS surfaces. A web manifest cannot rename those operating-system surfaces. To distribute a fully branded Android package, build and sign an Android Trusted Web Activity (TWA) or native wrapper with a verified asset-links relationship and a package identity. iOS also retains its own OS-level notification and install behavior.

## Data safety
Service-worker cache versioning affects cached app files only. It does not intentionally clear localStorage, IndexedDB, Firebase Auth persistence, account data or notification history. Users can still lose local-only data if they clear site storage, uninstall in a way that removes site data, or change browser/device; cross-device history depends on successful account sync.
