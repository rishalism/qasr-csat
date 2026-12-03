export const THEME_KEY = "ql-admin-theme";

/**
 * Inlined by the admin layout so it runs before hydration: a saved dark preference
 * never flashes white. Light is the default; dark is opt-in only.
 */
export const themeInitScript = `try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;
