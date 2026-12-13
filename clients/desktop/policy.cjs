const ORIGIN = 'https://church-care-hub.church-care-hub.workers.dev';
function isAppUrl(value, origin = ORIGIN) {
  try {const url = new URL(value);return url.origin === origin && !url.username && !url.password;} catch {return false;}
}
function isExternalUrl(value) {
  try {const url = new URL(value);return ['https:','mailto:','tel:'].includes(url.protocol) && !url.username && !url.password;} catch {return false;}
}
module.exports = {ORIGIN,isAppUrl,isExternalUrl};
