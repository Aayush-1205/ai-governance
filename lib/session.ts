export const SESSION_STORAGE_KEY = "ai-governance-session";

// Runs before first paint: a first visit goes to /login without showing the app,
// and a signed-in browser never sees /login again. If storage is blocked, the
// app stays usable rather than looping.
export const SESSION_SCRIPT = `try{var s=JSON.parse(localStorage.getItem("${SESSION_STORAGE_KEY}")||"null");var ok=!!(s&&s.state&&s.state.hasSignedInOnce);var login=location.pathname==="/login";if(!ok&&!login){document.documentElement.style.visibility="hidden";location.replace("/login")}else if(ok&&login){document.documentElement.style.visibility="hidden";location.replace("/")}}catch(e){}`;
