export const THEME_STORAGE_KEY = "theme";

/**
 * Runs in <head> before first paint (see app/layout.tsx): resolves the saved
 * preference ("light" | "dark" | "system", default "system") and sets
 * data-theme on <html>, so dark mode never flashes light on load.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.setAttribute("data-theme",d?"dark":"light")}catch(e){}})()`;
