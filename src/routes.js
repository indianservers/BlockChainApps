const base = import.meta.env.BASE_URL;
export const appUrl = path => base + path.replace(/^\//, '');
export const appPath = '/' + location.pathname.slice(base.length).replace(/\/$/, '');
export const currentUrl = appUrl(appPath);
