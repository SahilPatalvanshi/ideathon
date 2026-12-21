export const PALETTE_KEY = "aaspass-palette";

/** Runs in <head> before the first paint, so a saved Violet theme never flashes Orange. */
export const PALETTE_SCRIPT = `try{if(localStorage.getItem("${PALETTE_KEY}")==="violet")document.documentElement.dataset.palette="violet"}catch(e){}`;
