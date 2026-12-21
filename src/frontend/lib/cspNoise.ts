// CSP reports caused by the visitor's browser, not the site: Facebook's in-app browser injects pcm.js, extensions inject scripts.
const INJECTED = /^(https:\/\/connect\.facebook\.net\/|chrome-extension:|moz-extension:|safari-web-extension:)/;

export const isInjectedCsp = (blockedURI: string, sourceFile: string) => INJECTED.test(blockedURI) || INJECTED.test(sourceFile);
