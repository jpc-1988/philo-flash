// Chargé par le site pendant les tests : les appels à api.stripe.com vont au faux Stripe (faux-stripe.ts). Rien de tel dans le code du site.
const http = require('node:http'), https = require('node:https')
const vrai = https.request
https.request = (o, ...suite) => (o?.host === 'api.stripe.com' ? http.request({ ...o, host: 'localhost', port: 54397, protocol: 'http:', agent: undefined }, ...suite) : vrai(o, ...suite))
